#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""mendako - メンダコアドベンチャーのサーバー操作コマンド

  mendako server     サーバーの起動/停止 (動いていれば止め、止まっていれば起動)
  mendako log        サーバーのログを見る (Ctrl+Cで終了)
  mendako admin      ADMIN TOOL(管理画面)を開く
  mendako open       スマホ用のQRコードをCMDに表示
  mendako color      サーバー状況バーを表示 (-w で自動更新)
  mendako tray       タスクトレイに状況アイコンを出す (クリックでADMIN TOOL)

標準ライブラリのみ。トレイ表示だけ pystray と pillow を使います(初回に自動で案内)。
"""
import sys, os, re, json, time, math, socket, subprocess, urllib.request, urllib.error, webbrowser, threading, colorsys, signal
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HERE, '.mendako')
CFG_PATH = os.path.join(HERE, 'mendako.json')
LOG = os.path.join(STATE, 'server.log')
PIDF = os.path.join(STATE, 'server.pid')
TRAYF = os.path.join(STATE, 'tray.pid')
NT = os.name == 'nt'
NO_WINDOW, NEW_GROUP, NEW_CONSOLE = 0x08000000, 0x00000200, 0x00000010

DEFAULT = {
    'project': '',                       # 空ならこのファイルがあるフォルダ
    'server_cmd': ['server.py'],         # サーバー起動コマンド(Python)
    'admin_cmd': ['admin_tool.py'],      # ADMIN TOOL
    'host': '127.0.0.1',
    'game_port': 8000,                   # ゲーム配信
    'ws_port': 8765,                     # 通信(WebSocket)
    'status_url': '/api/status',                    # 状況JSONのパス 例 /api/status (空なら自動で探す)
    'admin_api': '',                     # 管理APIのURL (空なら状況JSONの応答時間)
    'url_ts': 'https://itsukipc.taild83f68.ts.net/',
    'url_github': 'https://menmeeee.github.io/mendako-advercher/',
}


def cfg():
    os.makedirs(STATE, exist_ok=True)
    c = dict(DEFAULT)
    if os.path.exists(CFG_PATH):
        try:
            with open(CFG_PATH, encoding='utf-8') as f:
                c.update(json.load(f))
        except Exception as e:
            print('mendako.json を読めません:', e)
    else:
        with open(CFG_PATH, 'w', encoding='utf-8') as f:
            json.dump(DEFAULT, f, ensure_ascii=False, indent=2)
    c['project'] = c['project'] or HERE
    return c


def init_console():
    if NT:
        os.system('')  # ANSIカラーを有効化 (Windows 10以降)
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding='utf-8', errors='replace')
        except Exception:
            pass


def pyexe(gui=False):
    d, n = os.path.split(sys.executable)
    if NT:
        w = os.path.join(d, 'pythonw.exe' if gui else 'python.exe')
        return w if os.path.exists(w) else sys.executable
    return sys.executable


# ---------------------------------------------------------------- 状態チェック
_op = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def http_json(url, timeout=1.5):
    """(JSON or None, 応答ms or None)。HTTPエラーでも応答があれば ms を返す"""
    t = time.perf_counter()
    try:
        with _op.open(url, timeout=timeout) as r:
            body = r.read(300000)
    except urllib.error.HTTPError:
        return None, round((time.perf_counter() - t) * 1000)
    except Exception:
        return None, None
    ms = round((time.perf_counter() - t) * 1000)
    try:
        return json.loads(body.decode('utf-8', 'replace')), ms
    except Exception:
        return None, ms


def port_ms(host, port, timeout=1.0):
    t = time.perf_counter()
    try:
        socket.create_connection((host, port), timeout=timeout).close()
    except OSError:
        return None
    return round((time.perf_counter() - t) * 1000)


def lan_ip():
    try:
        k = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        k.connect(('10.255.255.255', 1))
        ip = k.getsockname()[0]
        k.close()
        return ip
    except Exception:
        return '127.0.0.1'


CANDIDATES = ['/api/status', '/api/stats', '/status', '/api/server/status', '/api/admin/status', '/api/health']
_found = {'url': None, 'tried': 0.0}


def fetch_status(c):
    base = f"http://{c['host']}:{c['game_port']}"
    if c['status_url']:
        urls = [c['status_url']]
    elif _found['url']:
        urls = [_found['url']]
    elif time.time() - _found['tried'] > 30:  # 見つからないときは30秒に1回だけ探す
        _found['tried'] = time.time()
        urls = CANDIDATES
    else:
        return None, None
    for u in urls:
        u = u if u.startswith('http') else base + u
        j, ms = http_json(u)
        if isinstance(j, dict):
            _found['url'] = u
            return j, ms
    _found['url'] = None
    return None, None


K = {
    'conn': ['connected', 'connections', 'clients', 'online', 'sockets', 'ws_clients', 'connected_clients'],
    'logged': ['logged_in', 'loggedin', 'logins', 'login', 'users_online', 'players_online', 'players', 'users'],
    'playing': ['playing', 'in_game', 'ingame', 'players_playing', 'stage_players', 'plays', 'playing_now'],
    'rooms': ['rooms', 'room_count', 'num_rooms'],
    'discord': ['discord', 'discord_auth', 'discord_enabled', 'discord_oauth'],
}


def dig(j, names):
    if isinstance(j, dict):
        low = {str(k).lower(): v for k, v in j.items()}
        for n in names:
            if n in low:
                return low[n]
        for v in j.values():
            r = dig(v, names)
            if r is not None:
                return r
    return None


def num(v):
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return int(v)
    if isinstance(v, (list, dict, tuple)):
        return len(v)
    return None


def uptime_min(j):
    if not j:
        return None
    for k in ('uptime', 'uptime_sec', 'uptime_seconds', 'uptime_s'):
        v = dig(j, [k])
        if isinstance(v, (int, float)):
            return int(v // 60)
    for k in ('started', 'start_time', 'started_at'):
        v = dig(j, [k])
        if isinstance(v, (int, float)):
            v = v / 1000 if v > 1e11 else v
            return int((time.time() - v) // 60)
    return None


def established(port):
    """APIが無いときの代わりに、通信ポートの接続数を netstat(無ければ ss)で数える"""
    out = None
    kw = {'creationflags': NO_WINDOW} if NT else {}
    for cmd in (['netstat', '-an'], ['ss', '-tn']):
        try:
            out = subprocess.run(cmd, capture_output=True, text=True, timeout=4, **kw).stdout
            break
        except Exception:
            continue
    if out is None:
        return None
    n = 0
    for ln in out.splitlines():
        if 'ESTAB' not in ln.upper():
            continue
        for tok in ln.split()[:5]:
            m = re.fullmatch(r'\[?[0-9a-fA-F:.*]+\]?[:.](\d+)', tok)
            if m:
                if int(m.group(1)) == port:
                    n += 1
                break
    return n


def onoff(v):
    if v is None:
        return None
    if isinstance(v, str):
        return v.strip().lower() in ('1', 'true', 'on', 'yes', 'enabled')
    return bool(v)


def get_status():
    c = cfg()
    h, gp, wp = c['host'], c['game_port'], c['ws_port']
    _, gms = http_json(f'http://{h}:{gp}/')
    if gms is None:
        gms = port_ms(h, gp)
    wms = port_ms(h, wp)
    j = ams = None
    if gms is not None:
        j, ams = fetch_status(c)
        if c['admin_api']:
            ams = http_json(c['admin_api'] if c['admin_api'].startswith('http') else f'http://{h}:{gp}{c["admin_api"]}')[1]
    conn = num(dig(j, K['conn'])) if j else None
    if conn is None and wms is not None:
        conn = established(wp)
    logged = num(dig(j, K['logged'])) if j else None
    playing = num(dig(j, K['playing'])) if j else None
    rooms = num(dig(j, K['rooms'])) if j else None
    disc = onoff(dig(j, K['discord'])) if j else None
    up = uptime_min(j)
    if up is None:
        p = read_pid()
        if p and p.get('started'):
            up = int((time.time() - p['started']) // 60)
    people = logged if logged is not None else (conn or 0)
    if gms is None or wms is None:
        state = 'red'
        miss = [n for n, v in (('ゲーム配信', gms), ('通信', wms)) if v is None]
        msg = f"サーバーに接続できません({'・'.join(miss)})"
    elif people == 0:
        state, msg = 'yellow', '誰もいませんが、入れます'
    elif playing:
        state = 'rainbow'
        msg = f'{people}人がいて、通信は安定しています({playing}人がゲーム(ステージ)をプレイ中)'
    else:
        state, msg = 'green', f'{people}人がいて、通信は安定しています(3Dルーム/タウン/メニュー)'
    return dict(state=state, msg=msg, game=gms, ws=wms, admin=ams, conn=conn, logged=logged, playing=playing,
                rooms=rooms, up=up, discord=disc, gp=gp, wp=wp, api=bool(j))


# ---------------------------------------------------------------- プロセス管理
def read_pid():
    try:
        with open(PIDF, encoding='utf-8') as f:
            d = json.load(f)
    except Exception:
        return None
    if pid_alive(d.get('pid')):
        return d
    try:
        os.remove(PIDF)
    except OSError:
        pass
    return None


def pid_alive(pid):
    if not pid:
        return False
    if NT:
        out = subprocess.run(['tasklist', '/FI', f'PID eq {pid}', '/NH'], capture_output=True, text=True,
                             creationflags=NO_WINDOW).stdout
        return re.search(r'\b%d\b' % pid, out) is not None
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def kill_tree(pid):
    if NT:
        subprocess.run(['taskkill', '/PID', str(pid), '/T', '/F'], capture_output=True, creationflags=NO_WINDOW)
        return
    try:
        os.killpg(os.getpgid(pid), signal.SIGTERM)
    except OSError:
        try:
            os.kill(pid, signal.SIGTERM)
        except OSError:
            pass
    for _ in range(30):
        if not pid_alive(pid):
            return
        time.sleep(0.1)
    try:
        os.killpg(os.getpgid(pid), signal.SIGKILL)
    except OSError:
        pass


def start_server(quiet=False):
    c = cfg()
    if read_pid():
        return print('すでに起動しています。') if not quiet else None
    if port_ms(c['host'], c['game_port'], 0.5) is not None:
        return print(f"ポート{c['game_port']}がすでに使われています(mendako以外で起動中の可能性)。そちらを止めてから実行してください。")
    script = os.path.join(c['project'], c['server_cmd'][0])
    if not os.path.exists(script):
        return print(f'サーバーが見つかりません: {script}\nmendako.json の project / server_cmd を確認してください。')
    if os.path.exists(LOG) and os.path.getsize(LOG) > 5_000_000:
        os.replace(LOG, LOG + '.old')
    logf = open(LOG, 'ab')
    logf.write(f'\n=== {datetime.now():%Y-%m-%d %H:%M:%S} 起動 ===\n'.encode('utf-8'))
    logf.flush()
    kw = {'creationflags': NO_WINDOW | NEW_GROUP} if NT else {'start_new_session': True}
    env = dict(os.environ, PYTHONIOENCODING='utf-8', PYTHONUTF8='1')
    p = subprocess.Popen([pyexe()] + ['-u'] + c['server_cmd'], cwd=c['project'], stdout=logf, stderr=subprocess.STDOUT,
                         stdin=subprocess.DEVNULL, env=env, **kw)
    with open(PIDF, 'w', encoding='utf-8') as f:
        json.dump({'pid': p.pid, 'started': time.time()}, f)
    print('サーバーを起動しています...')
    for _ in range(40):
        if p.poll() is not None:
            print(f'サーバーがすぐに終了しました(コード {p.returncode})。ログの最後:')
            for ln in tail_lines(15):
                print('  ' + ln)
            return
        if port_ms(c['host'], c['game_port'], 0.3) is not None:
            return print(f"起動しました → http://localhost:{c['game_port']}/   (ログ: mendako log)")
        time.sleep(0.25)
    print('起動中です(まだ応答がありません)。mendako log で様子を見てください。')


def stop_server(quiet=False):
    d = read_pid()
    c = cfg()
    if not d:
        if port_ms(c['host'], c['game_port'], 0.5) is not None:
            print('mendako以外で起動したサーバーのようです。起動したウィンドウで止めてください。')
        elif not quiet:
            print('サーバーは動いていません。')
        return
    kill_tree(d['pid'])
    try:
        os.remove(PIDF)
    except OSError:
        pass
    print('サーバーを停止しました。')


def cmd_server(a):
    sub = a[0].lower() if a else 'toggle'
    running = read_pid() is not None
    if sub == 'toggle':
        sub = 'stop' if running else 'start'
    if sub == 'start':
        start_server()
    elif sub == 'stop':
        stop_server()
    elif sub == 'restart':
        stop_server(True)
        time.sleep(0.8)
        start_server()
    elif sub == 'status':
        cmd_color([])
    else:
        print('使い方: mendako server [start|stop|restart|status]  (指定なしは 起動⇔停止)')


# ---------------------------------------------------------------- ログ
def tail_lines(n=50):
    try:
        with open(LOG, 'rb') as f:
            f.seek(0, 2)
            size = f.tell()
            f.seek(max(0, size - 60000))
            data = f.read()
    except OSError:
        return []
    return data.decode('utf-8', 'replace').splitlines()[-n:]


def cmd_log(a):
    follow = not ({'--once', '-n', '--no-follow'} & set(a))
    if not os.path.exists(LOG):
        return print('まだログがありません。mendako server で起動すると、ここに記録されます。')
    for ln in tail_lines(100):
        print(ln)
    if not follow:
        return
    print('--- 続きを表示中 (Ctrl+C で終了) ---')
    try:
        pos = os.path.getsize(LOG)
        while True:
            time.sleep(0.3)
            if not os.path.exists(LOG):
                continue
            size = os.path.getsize(LOG)
            if size < pos:
                pos = 0
            if size > pos:
                with open(LOG, 'rb') as f:
                    f.seek(pos)
                    chunk = f.read()
                    pos = f.tell()
                sys.stdout.write(chunk.decode('utf-8', 'replace'))
                sys.stdout.flush()
    except KeyboardInterrupt:
        pass


# ---------------------------------------------------------------- 管理画面
def cmd_admin(a=None):
    c = cfg()
    script = os.path.join(c['project'], c['admin_cmd'][0])
    if not os.path.exists(script):
        return print(f'ADMIN TOOLが見つかりません: {script}\nmendako.json の admin_cmd を確認してください。')
    if port_ms(c['host'], c['game_port'], 0.4) is None:
        print('(サーバーが動いていないようです。mendako server で起動できます)')
    kw = {'creationflags': NEW_GROUP} if NT else {'start_new_session': True}
    subprocess.Popen([pyexe(gui=True)] + c['admin_cmd'], cwd=c['project'], stdin=subprocess.DEVNULL, **kw)
    print('ADMIN TOOLを開きました。')


# ---------------------------------------------------------------- QRコード (標準ライブラリだけで生成)
_EXP, _LOG = [0] * 512, [0] * 256


def _init_gf():
    x = 1
    for i in range(255):
        _EXP[i], _LOG[x] = x, i
        x <<= 1
        if x & 0x100:
            x ^= 0x11D
    for i in range(255, 512):
        _EXP[i] = _EXP[i - 255]


_init_gf()


def _mul(a, b):
    return 0 if a == 0 or b == 0 else _EXP[_LOG[a] + _LOG[b]]


def _rs(data, n):
    g = [1]
    for i in range(n):
        ng = [0] * (len(g) + 1)
        for j, c in enumerate(g):
            ng[j] ^= c
            ng[j + 1] ^= _mul(c, _EXP[i])
        g = ng
    rem = [0] * n
    for b in data:
        f = b ^ rem[0]
        rem = rem[1:] + [0]
        for i in range(n):
            rem[i] ^= _mul(g[i + 1], f)
    return rem


_QCAP = {1: (16, 10, 1), 2: (28, 16, 1), 3: (44, 26, 1), 4: (64, 18, 2), 5: (86, 24, 2), 6: (108, 16, 4)}  # 誤り訂正M
_ALIGN = {1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34]}


def _mask_hit(k, x, y):
    return [(x + y) % 2 == 0, y % 2 == 0, x % 3 == 0, (x + y) % 3 == 0, (x // 3 + y // 2) % 2 == 0,
            (x * y) % 2 + (x * y) % 3 == 0, ((x * y) % 2 + (x * y) % 3) % 2 == 0,
            ((x + y) % 2 + (x * y) % 3) % 2 == 0][k]


def _penalty(m):
    n = len(m)
    p = 0
    for g in (m, [list(r) for r in zip(*m)]):
        for row in g:
            run = 1
            for i in range(1, n):
                if row[i] == row[i - 1]:
                    run += 1
                    p += 3 if run == 5 else (1 if run > 5 else 0)
                else:
                    run = 1
            s = ''.join('1' if v else '0' for v in row)
            p += 40 * (s.count('10111010000') + s.count('00001011101'))
    for y in range(n - 1):
        for x in range(n - 1):
            if m[y][x] == m[y][x + 1] == m[y + 1][x] == m[y + 1][x + 1]:
                p += 3
    dark = sum(map(sum, m))
    total = n * n
    p += 10 * ((abs(dark * 20 - total * 10) + total - 1) // total - 1)
    return p


def qr_matrix(text):
    data = text.encode('utf-8')
    for ver in range(1, 7):
        dcw, ecc, nb = _QCAP[ver]
        if len(data) <= dcw - 2:
            break
    else:
        raise ValueError('URLが長すぎます')
    bits = []

    def put(v, k):
        bits.extend((v >> i) & 1 for i in range(k - 1, -1, -1))
    put(4, 4)
    put(len(data), 8)
    for b in data:
        put(b, 8)
    put(0, min(4, dcw * 8 - len(bits)))
    while len(bits) % 8:
        bits.append(0)
    cw = [int(''.join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]
    k = 0
    while len(cw) < dcw:
        cw.append((0xEC, 0x11)[k % 2])
        k += 1
    per = dcw // nb
    blocks = [cw[i * per:(i + 1) * per] for i in range(nb)]
    eccs = [_rs(b, ecc) for b in blocks]
    final = [b[i] for i in range(per) for b in blocks] + [e[i] for i in range(ecc) for e in eccs]
    out = [(v >> i) & 1 for v in final for i in range(7, -1, -1)] + [0] * (7 if ver >= 2 else 0)

    n = 17 + 4 * ver
    m = [[0] * n for _ in range(n)]
    fn = [[False] * n for _ in range(n)]

    def setf(x, y, v):
        m[y][x] = 1 if v else 0
        fn[y][x] = True
    for i in range(n):
        setf(6, i, i % 2 == 0)
        setf(i, 6, i % 2 == 0)
    for cx, cy in ((3, 3), (n - 4, 3), (3, n - 4)):
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                x, y = cx + dx, cy + dy
                if 0 <= x < n and 0 <= y < n:
                    setf(x, y, max(abs(dx), abs(dy)) not in (2, 4))
    pos = _ALIGN[ver]
    for cy in pos:
        for cx in pos:
            if (cx == 6 and cy == 6) or (cx == 6 and cy == pos[-1]) or (cx == pos[-1] and cy == 6):
                continue
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    setf(cx + dx, cy + dy, max(abs(dx), abs(dy)) != 1)

    def fmt(mat, mask, mark=False):
        d = mask  # 誤り訂正M = 00
        r = d
        for _ in range(10):
            r = (r << 1) ^ ((r >> 9) * 0x537)
        bs = ((d << 10) | r) ^ 0x5412

        def s(x, y, v):
            mat[y][x] = 1 if v else 0
            if mark:
                fn[y][x] = True
        bit = lambda i: (bs >> i) & 1
        for i in range(6):
            s(8, i, bit(i))
        s(8, 7, bit(6))
        s(8, 8, bit(7))
        s(7, 8, bit(8))
        for i in range(9, 15):
            s(14 - i, 8, bit(i))
        for i in range(8):
            s(n - 1 - i, 8, bit(i))
        for i in range(8, 15):
            s(8, n - 15 + i, bit(i))
        s(8, n - 8, True)
    fmt(m, 0, True)

    i = 0
    for right in range(n - 1, 0, -2):
        if right == 6:
            right = 5
        for vert in range(n):
            for j in range(2):
                x = right - j
                y = n - 1 - vert if ((right + 1) & 2) == 0 else vert
                if not fn[y][x] and i < len(out):
                    m[y][x] = out[i]
                    i += 1
    best = None
    for mask in range(8):
        t = [r[:] for r in m]
        for y in range(n):
            for x in range(n):
                if not fn[y][x] and _mask_hit(mask, x, y):
                    t[y][x] ^= 1
        fmt(t, mask)
        sc = _penalty(t)
        if best is None or sc < best[0]:
            best = (sc, t)
    return best[1]


def qr_lines(text, border=3):
    m = qr_matrix(text)
    n = len(m)
    W, B = '\x1b[47m  \x1b[0m', '\x1b[40m  \x1b[0m'
    return [''.join(B if (0 <= x < n and 0 <= y < n and m[y][x]) else W for x in range(-border, n + border))
            for y in range(-border, n + border)]


def cmd_open(a):
    c = cfg()
    lan = f"http://{lan_ip()}:{c['game_port']}/"
    urls = {'lan': lan, 'ts': c['url_ts'], 'github': c['url_github'], 'local': f"http://localhost:{c['game_port']}/"}
    which = (a[0].lower() if a else 'lan')
    if which not in urls:
        return print('使い方: mendako open [lan|ts|github]   lan=同じWi-Fi(既定) ts=Tailscale github=GitHub版')
    names = {'lan': '同じWi-Fi', 'ts': 'Tailscale(PCサーバー)', 'github': 'GitHub版', 'local': 'このPC'}
    print(f'\n  {names[which]}: {urls[which]}\n')
    try:
        for ln in qr_lines(urls[which]):
            print('  ' + ln)
    except ValueError as e:
        print(e)
    print('\n  スマホのカメラで読み取ってください。')
    others = [f'mendako open {k}  → {urls[k]}' for k in ('lan', 'ts', 'github') if k != which and urls[k]]
    print('  ほかのQR: ' + ' / '.join(o.split('  → ')[0] for o in others) + '\n')


# ---------------------------------------------------------------- サーバー状況バー
RGB = {'red': (229, 57, 53), 'yellow': (253, 216, 53), 'green': (46, 158, 79)}
CIRCLE = ['..xxx..', '.xxxxx.', 'xxxxxxx', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..']


def hue(h):
    r, g, b = colorsys.hsv_to_rgb(h % 1, 0.85, 1.0)
    return int(r * 255), int(g * 255), int(b * 255)


def fg(rgb, s):
    return f'\x1b[38;2;{rgb[0]};{rgb[1]};{rgb[2]}m{s}\x1b[0m'


def bg(rgb, s='  '):
    return f'\x1b[48;2;{rgb[0]};{rgb[1]};{rgb[2]}m{s}\x1b[0m'


def rainbow_text(s, t):
    return ''.join(fg(hue(i * 0.12 + t * 0.4), ch) for i, ch in enumerate(s))


def bar_lines(st, t=0.0):
    S = st['state']
    L = ['']
    for r, row in enumerate(CIRCLE):
        s = '  '
        for ci, ch in enumerate(row):
            if ch == 'x':
                col = hue(math.atan2(r - 3, ci - 3) / (2 * math.pi) + t * 0.4) if S == 'rainbow' else RGB[S]
                s += bg(col)
            else:
                s += '  '
        if r == 3:
            s += '   \x1b[1m' + st['msg'] + '\x1b[0m'
        L.append(s)
    L.append('')

    def chk(name, ms):
        return fg((46, 158, 79), f'✔ {name} {ms}ms') if ms is not None else fg((229, 57, 53), f'✘ {name}')
    adm = chk('管理API', st['admin']) if st['admin'] is not None else fg((150, 150, 150), '－ 管理API(状況APIなし)')
    L.append('  ' + adm + '  ' + chk(f"ゲーム配信:{st['gp']}", st['game']) + '  ' + chk(f"通信:{st['wp']}", st['ws']))
    q = lambda v: '?' if v is None else v
    d = '?' if st['discord'] is None else ('ON' if st['discord'] else 'OFF')
    L.append(f"  接続 {q(st['conn'])} / ログイン中 {q(st['logged'])} / プレイ中 {q(st['playing'])} / 部屋 {q(st['rooms'])}"
             f" / 稼働 {q(st['up'])}分 / Discord認証 {d}")
    L.append('  ' + fg(RGB['red'], '●') + ' 赤=接続できない  ' + fg(RGB['yellow'], '●') + ' 黄=誰もいないが入れる  '
             + fg(RGB['green'], '●') + ' 緑=人がいて通信が安定')
    L.append('  ' + rainbow_text('●虹', t) + '=通信が安定していて、誰かがゲーム(ステージ)をプレイ中')
    if not st['api'] and st['state'] != 'red':
        L.append('  ' + fg((150, 150, 150), '(状況APIが見つからないため、ログイン/プレイ人数は不明。mendako.json の status_url で指定できます)'))
    L.append('')
    return L


def cmd_color(a):
    if not ({'-w', '--watch', 'watch'} & set(a)):
        for ln in bar_lines(get_status(), time.time()):
            print(ln)
        return
    sys.stdout.write('\x1b[?25l\x1b[2J')
    st, last = None, 0
    try:
        while True:
            if st is None or time.time() - last > 2:
                st, last = get_status(), time.time()
            sys.stdout.write('\x1b[H' + ''.join(ln + '\x1b[K\n' for ln in bar_lines(st, time.time())) + '\x1b[J')
            sys.stdout.write('  (Ctrl+C で終了)')
            sys.stdout.flush()
            time.sleep(0.15 if st['state'] == 'rainbow' else 0.5)
    except KeyboardInterrupt:
        pass
    finally:
        sys.stdout.write('\x1b[?25h\n')


# ---------------------------------------------------------------- タスクトレイ
def icon_frames(size=64, n=12):
    """(色の名前 → 画像) と 虹のアニメ画像リスト。Pillowが必要"""
    from PIL import Image, ImageDraw
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).ellipse((3, 3, size - 4, size - 4), fill=255)

    def finish(img):
        out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        out.paste(img, mask=mask)
        ImageDraw.Draw(out).ellipse((3, 3, size - 4, size - 4), outline=(40, 40, 40, 255), width=3)
        return out
    solid = {k: finish(Image.new('RGBA', (size, size), v + (255,))) for k, v in RGB.items()}
    frames = []
    for f in range(n):
        img = Image.new('RGBA', (size, size))
        px = img.load()
        for y in range(size):
            for x in range(size):
                col = hue(math.atan2(y - size / 2, x - size / 2) / (2 * math.pi) + f / n)
                px[x, y] = col + (255,)
        frames.append(finish(img))
    return solid, frames


def need_tray_libs():
    try:
        import pystray, PIL  # noqa
        return True
    except ImportError:
        pass
    print('トレイ表示には pystray と pillow が必要です(無料のPythonライブラリ)。')
    try:
        yes = input('今インストールしますか? [Y/n] ').strip().lower() in ('', 'y', 'yes')
    except EOFError:
        yes = False
    if yes:
        subprocess.call([sys.executable, '-m', 'pip', 'install', 'pystray', 'pillow'])
        try:
            import pystray, PIL  # noqa
            return True
        except ImportError:
            print('インストールに失敗しました。手動で:  pip install pystray pillow')
    else:
        print('手動で入れる場合:  pip install pystray pillow')
    return False


TRAYLOG = os.path.join(STATE, 'tray.log')
READY = os.path.join(STATE, 'tray.ready')


def tlog(msg):
    try:
        with open(TRAYLOG, 'a', encoding='utf-8') as f:
            f.write(f'{datetime.now():%H:%M:%S} {msg}\n')
    except OSError:
        pass
    if sys.stdout:
        print(msg)


def run_tray():
    import pystray
    try:
        os.remove(READY)
    except OSError:
        pass
    solid, frames = icon_frames()
    state = {'stop': False}
    me = os.path.abspath(__file__)
    with open(TRAYF, 'w') as f:
        f.write(str(os.getpid()))

    def console(*args):
        if NT:
            subprocess.Popen([pyexe(), me, *args], creationflags=NEW_CONSOLE)

    def toggle(icon, item):
        threading.Thread(target=lambda: (stop_server(True) if read_pid() else start_server(True)), daemon=True).start()

    items = [pystray.MenuItem('ADMIN TOOLを開く', lambda i, it: cmd_admin(), default=True),
             pystray.MenuItem(lambda it: 'サーバーを停止' if read_pid() else 'サーバーを開始', toggle),
             pystray.MenuItem('ゲームをブラウザで開く', lambda i, it: webbrowser.open(f"http://localhost:{cfg()['game_port']}/")),
             pystray.Menu.SEPARATOR,
             pystray.MenuItem('サーバー状況(CMD)', lambda i, it: console('color', '-w')),
             pystray.MenuItem('ログ(CMD)', lambda i, it: console('log')),
             pystray.MenuItem('スマホ用QR(CMD)', lambda i, it: console('open')),
             pystray.Menu.SEPARATOR,
             pystray.MenuItem('トレイを終了', lambda i, it: (state.update(stop=True), i.stop()))]
    icon = pystray.Icon('mendako', solid['red'], 'メンダコ: 確認中...', pystray.Menu(*items))

    def loop():
        try:
            icon.visible = True
            with open(READY, 'w') as f:
                f.write(str(os.getpid()))
            tlog('アイコンを表示しました')
            try:
                icon.notify('サーバー状況をここに表示します。クリックで ADMIN TOOL が開きます。', 'メンダコ')
            except Exception as e:
                tlog(f'(通知は出せませんでした: {e})')
            phase, last, st, shown = 0, 0, None, None
            while not state['stop']:
                if st is None or time.time() - last > 2:
                    try:
                        st = get_status()
                    except Exception as e:
                        st = dict(state='red', msg=f'状況を取得できません: {e}')
                    last = time.time()
                    icon.title = ('メンダコ: ' + st['msg'])[:120]
                if st['state'] == 'rainbow':
                    phase = (phase + 1) % len(frames)
                    icon.icon = frames[phase]
                    shown = 'rainbow'
                    time.sleep(0.25)
                else:
                    if shown != st['state']:
                        icon.icon = solid[st['state']]
                        shown = st['state']
                    time.sleep(0.5)
        except Exception:
            import traceback
            tlog('トレイの処理でエラー:\n' + traceback.format_exc())
    tlog(f"トレイ起動 python={sys.version.split()[0]} pystray={getattr(pystray, '__version__', '?')}")
    try:
        icon.run(lambda i: threading.Thread(target=loop, daemon=True).start())
    finally:
        for p in (TRAYF, READY):
            try:
                os.remove(p)
            except OSError:
                pass


def run_tray_logged():
    try:
        run_tray()
    except BaseException:
        import traceback
        tlog('トレイが異常終了しました:\n' + traceback.format_exc())


def startup_vbs():
    return os.path.join(os.environ.get('APPDATA', ''), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'mendako_tray.vbs')


def tail_file(path, n=15):
    try:
        with open(path, 'rb') as f:
            return f.read()[-6000:].decode('utf-8', 'replace').splitlines()[-n:]
    except OSError:
        return []


def spawn_tray(exe, flags):
    logf = open(TRAYLOG, 'a', encoding='utf-8')
    logf.write(f'\n=== {datetime.now():%Y-%m-%d %H:%M:%S} 起動 ({os.path.basename(exe)}) ===\n')
    logf.flush()
    kw = {'creationflags': flags} if NT else {'start_new_session': True}
    p = subprocess.Popen([exe, os.path.abspath(__file__), 'tray', 'run'], stdin=subprocess.DEVNULL, stdout=logf,
                         stderr=subprocess.STDOUT, **kw)
    logf.close()
    return p


def cmd_tray(a):
    sub = a[0].lower() if a else 'start'
    try:
        tp = int(open(TRAYF).read())
        alive = pid_alive(tp)
    except Exception:
        tp, alive = None, False
    if sub == 'run':
        return run_tray_logged()
    if sub == 'debug':
        if not need_tray_libs():
            return
        print('トレイをこのウィンドウで起動します(エラーがあればここに出ます)。閉じるとアイコンも消えます。Ctrl+C で終了。')
        try:
            run_tray()
        except KeyboardInterrupt:
            pass
        return
    if sub == 'stop':
        if alive:
            kill_tree(tp)
            print('トレイを終了しました。')
        else:
            print('トレイは動いていません。')
        for p in (TRAYF, READY):
            try:
                os.remove(p)
            except OSError:
                pass
        return
    if sub == 'autostart':
        if not NT:
            return print('自動起動はWindowsのみ対応です。')
        on = (a[1].lower() if len(a) > 1 else 'on') != 'off'
        v = startup_vbs()
        if on:
            with open(v, 'w', encoding='cp932', errors='replace', newline='') as f:
                f.write('CreateObject("WScript.Shell").Run """%s"" ""%s"" tray run", 0, False\r\n' % (pyexe(gui=True), os.path.abspath(__file__)))
            print('Windows起動時にトレイを自動で出すようにしました。')
        else:
            try:
                os.remove(v)
                print('自動起動をやめました。')
            except OSError:
                print('自動起動は設定されていません。')
        return
    if alive and os.path.exists(READY):
        return print('トレイはすでに動いています(右下の「隠れているインジケーター」 ^ の中も見てください)。')
    if alive:
        kill_tree(tp)  # 起動途中で止まった古いものを片付ける
    if not need_tray_libs():
        return
    attempts = [(pyexe(gui=True), 0x00000008 | NEW_GROUP)]
    if NT and pyexe() != pyexe(gui=True):
        attempts.append((pyexe(), NO_WINDOW | NEW_GROUP))
    for exe, flags in attempts:
        try:
            os.remove(READY)
        except OSError:
            pass
        print(f'トレイを起動しています... ({os.path.basename(exe)})')
        p = spawn_tray(exe, flags)
        for _ in range(48):
            if os.path.exists(READY):
                print('トレイにアイコンを出しました(色: 赤=接続できない / 黄=誰もいない / 緑=人がいる / 虹=プレイ中)。')
                print('クリックで ADMIN TOOL が開きます。')
                print('見えないときは、タスクバー右下の ^ 「隠れているインジケーター」の中を見て、ドラッグで外に出してください。')
                return
            if p.poll() is not None:
                break
            time.sleep(0.25)
        else:
            kill_tree(p.pid)
        print('→ アイコンが出ませんでした。ログの最後:')
        for ln in tail_file(TRAYLOG):
            print('   ' + ln)
    print('\n原因を詳しく見るには:  mendako tray debug   (エラーがこの画面に出ます。内容を教えてください)')


HELP = """mendako - メンダコアドベンチャー サーバー操作

  mendako server          サーバーの起動 ⇔ 停止   (server start / stop / restart / status)
  mendako log             サーバーのログを見る     (--once で最新だけ)
  mendako admin           ADMIN TOOL(管理画面)を開く
  mendako open            スマホ用のQRコードをCMDに表示 (open ts / open github)
  mendako color           サーバー状況バー        (color -w で自動更新)
  mendako tray            タスクトレイに状況アイコン (tray stop / tray debug / tray autostart on|off)
"""


def main():
    init_console()
    cfg()  # 保存フォルダ(.mendako)と mendako.json を必ず作る
    a = sys.argv[1:]
    cmd, rest = (a[0].lower() if a else 'help'), a[1:]
    table = {'server': cmd_server, 'start': lambda r: cmd_server(['start']), 'stop': lambda r: cmd_server(['stop']),
             'restart': lambda r: cmd_server(['restart']), 'log': cmd_log, 'logs': cmd_log, 'admin': cmd_admin,
             'open': cmd_open, 'qr': cmd_open, 'color': cmd_color, 'status': lambda r: cmd_color([]), 'tray': cmd_tray}
    if cmd in table:
        table[cmd](rest)
    else:
        print(HELP)


if __name__ == '__main__':
    main()
