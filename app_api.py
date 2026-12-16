"""メンダコアドベンチャー Androidアプリ用API(server.py から使われる)
  GET  /app/ping            サーバーが動いているか(ログイン不要)
  POST /app/home            {id,key} → ★・FGID・フレンドのオンライン・お知らせ・今日のじゃんけん
  POST /app/janken          {id,key,hand} → 今日のメンダコじゃんけん(1日1回、★がもらえる)
  POST /app/logout          {id,key} → この端末のキーをむこうにする
  POST /app/sync            {id,key,rec?,bv,bh} → ユーザー連携(スマホの中のデータと、このサーバーのデータを まぜる)
  POST /app/bundle          {id,key} → アップデート用の、ファイル一覧(名前・大きさ・sha256)
  POST /app/file            {id,key,n} → その ファイルの中身(スマホのアップデート用)
キー(key)は、ゲームの中の「appkey」で、ログイン後に1回だけ作られ、スマホに保存される。
サーバーにはキーの「ハッシュ」だけを保存する(パスワードはアプリに保存しない)。"""
VERSION = 'update35'
import hashlib, hmac, json, secrets, time, random, datetime, os, re
try:
    import sync_merge
except ImportError:
    sync_merge = None

G = {}            # server.py の globals() が入る(U, S, save, where, news_site …)
MAXKEYS = 5       # 1人が持てる端末キーの数
_TRY = {}         # IPごとの失敗回数(総当たり対策)


def _hk(k):
    return hashlib.sha256(('appkey' + str(k)).encode()).hexdigest()


def new_key(uid, dev='android'):
    """ログイン済みの人に、端末キーを作る(server.py の appkey から呼ばれる)"""
    U = G['U']
    u = U[uid]
    k = secrets.token_urlsafe(24)
    lst = u.setdefault('appk', [])
    lst.append({'h': _hk(k), 'ts': int(time.time()), 'dev': str(dev)[:20]})
    del lst[:-MAXKEYS]
    G['save']()
    return k


def check(uid, key):
    """id+キーが正しければ True(BANされた人は False)"""
    U = G['U']
    u = U.get(str(uid))
    if not u or u.get('ban') or not key:
        return False
    h = _hk(key)
    return any(hmac.compare_digest(h, e.get('h', '')) for e in u.get('appk', []))


def _ip(h):
    try:
        return h.headers.get('CF-Connecting-IP') or h.headers.get('X-Forwarded-For', '').split(',')[0].strip() or h.client_address[0]
    except Exception:
        return '?'


def _too_many(ip):
    now = time.time()
    r = [t for t in _TRY.get(ip, []) if now - t < 600]
    _TRY[ip] = r
    return len(r) >= 20


def _out(h, code, obj, cors=False):
    b = json.dumps(obj, ensure_ascii=False).encode('utf-8')
    h.send_response(code)
    h.send_header('Content-Type', 'application/json; charset=utf-8')
    h.send_header('Content-Length', str(len(b)))
    h.send_header('Cache-Control', 'no-store')
    if cors:
        h.send_header('Access-Control-Allow-Origin', '*')     # ほかのサーバーの画面からの「通信の速さ」計測用(読むだけ)
    h.end_headers()
    h.wfile.write(b)


def _news(n=5):
    try:
        out = []
        for p in (G['news_site'].public_list() or [])[:n]:
            if isinstance(p, dict):
                out.append({'id': p.get('id', 0), 'title': str(p.get('title') or p.get('t') or '')[:60], 'ts': p.get('ts', 0)})
        return out
    except Exception:
        return []


def _today():
    return datetime.date.today().isoformat()


def _jk(u):
    j = u.get('jk') or {}
    return {'day': j.get('d', ''), 'played': j.get('d') == _today(), 'me': j.get('me', -1), 'cp': j.get('cp', -1),
            'r': j.get('r', ''), 'win': j.get('w', 0), 'draw': j.get('dr', 0), 'lose': j.get('l', 0), 'got': j.get('got', 0)}


def home(uid):
    U, S = G['U'], G['S']
    u = U[uid]
    on = {x['id']: x for x in list(S.values()) if x.get('id')}
    fr = []
    for f in u.get('fr', {}).get('f', []):
        if f in U:
            x = on.get(f)
            fr.append({'id': f, 'icon': U[f].get('icon', '🐙'), 'online': bool(x), 'where': G['where'](x) if x else ''})
    fr.sort(key=lambda r: (not r['online'], r['id']))
    fg = u.get('fg') or {}
    return {'ok': 1, 'id': uid, 'icon': u.get('icon', '🐙'), 'stars': u.get('stars', 0), 'play': u.get('play', 0),
            'fg': fg.get('id', ''), 'fgname': fg.get('name', ''),
            'online': len(on), 'friends': fr, 'friends_online': sum(1 for r in fr if r['online']),
            'news': _news(), 'janken': _jk(u), 'now': int(time.time())}


def janken(uid, hand):
    """今日のメンダコじゃんけん: 1日1回。勝ち5★・あいこ2★・負け1★(サーバーが決める)"""
    U = G['U']
    u = U[uid]
    j = u.setdefault('jk', {})
    if j.get('d') == _today():
        return {'ok': 0, 'm': 'きょうの じゃんけんは もう おわったよ。また あした!', 'janken': _jk(u), 'stars': u.get('stars', 0)}
    try:
        me = int(hand)
    except Exception:
        me = -1
    if me not in (0, 1, 2):
        return {'ok': 0, 'm': 'てが わかりません'}
    cp = random.randrange(3)
    d = (me - cp) % 3
    r, got = ('d', 2) if d == 0 else (('w', 5) if d == 2 else ('l', 1))     # 0=グー 1=チョキ 2=パー(グーはチョキに勝つ)
    j.update(d=_today(), me=me, cp=cp, r=r, got=got)
    key = {'w': 'w', 'd': 'dr', 'l': 'l'}[r]
    j[key] = j.get(key, 0) + 1
    u['stars'] = u.get('stars', 0) + got
    G['save']()
    return {'ok': 1, 'janken': _jk(u), 'stars': u['stars']}


# ---------- スマホのアップデート用: 配るファイルの一覧(決まった名前だけ。ユーザーデータや鍵は入らない) ----------
BUNDLE_PY = ('server.py', 'ext_server.py', 'town_plus.py', 'fg_auth.py', 'webadmin.py', 'app_api.py', 'sync_merge.py',
             'news_site.py', 'discord_link.py', 'cp_api.py')
BUNDLE_FIX = ('index.html', 'pad.html', 'addon.js', 'town_plus.js', 'gh-mode.js', 'playlist.json', 'three.min.js', 'qrcode.min.js')
_BRX = re.compile(r'^(mendako_[a-z0-9_]+\.mp3|mt_theme\.mp3|town_[0-9]_[0-9]\.mp3|cover_[a-z0-9_]+\.jpg)$')
_HC = {}


def _sha(p):
    st = os.stat(p)
    k = (p, st.st_mtime_ns, st.st_size)
    if _HC.get('k:' + p) != k:
        h = hashlib.sha256()
        with open(p, 'rb') as fh:
            for b in iter(lambda: fh.read(1 << 16), b''):
                h.update(b)
        _HC['k:' + p] = k
        _HC['h:' + p] = h.hexdigest()
    return _HC['h:' + p], st.st_size


def bundle():
    D = G['D']
    out = []
    for n in sorted(os.listdir(D)):
        p = os.path.join(D, n)
        if os.path.isfile(p) and (n in BUNDLE_PY or n in BUNDLE_FIX or _BRX.match(n)):
            h, sz = _sha(p)
            out.append({'n': n, 's': sz, 'h': h})
    return out


def _send_file(h, name):
    ok = {e['n'] for e in bundle()}
    if name not in ok:
        return _out(h, 404, {'ok': 0, 'm': 'そのファイルは ありません'})
    p = os.path.join(G['D'], name)
    sz = os.path.getsize(p)
    h.send_response(200)
    h.send_header('Content-Type', 'application/octet-stream')
    h.send_header('Content-Length', str(sz))
    h.send_header('Cache-Control', 'no-store')
    h.end_headers()
    with open(p, 'rb') as fh:
        for b in iter(lambda: fh.read(1 << 16), b''):
            h.wfile.write(b)


def sync(uid, key, rec, bv, bh):
    """rec が無ければ「受けとり」、あれば「まぜて、まざった結果を返す」"""
    if sync_merge is None:
        return {'ok': 0, 'm': 'サーバーに sync_merge.py が ありません'}
    U = G['U']
    u = U[uid]
    hk = _hk(key)
    if not isinstance(rec, dict):
        mode = 'pull'
    else:
        mode = sync_merge.push(u, rec, bv, bh)[1]
        G['save']()
    out = sync_merge.for_phone(u, hk)
    return {'ok': 1, 'mode': mode, 'rec': out, 'v': int(u.get('_v', 0) or 0), 'h': sync_merge.rec_hash(out), 'now': int(time.time())}


def handle(h, method):
    """server.py の do_GET / do_POST から呼ばれる"""
    p = h.path.split('?')[0].rstrip('/')
    try:
        if p == '/app/ping':
            pr = G['_ports']()
            return _out(h, 200, {'ok': 1, 'name': 'mendako', 'online': sum(1 for x in list(G['S'].values()) if x.get('id')),
                                 'ver': G.get('VERSION', ''), 'now': int(time.time()), 'sid': G['servers_conf']().get('self', ''),
                                 'ports': {'game': pr[0], 'ws': pr[2]}}, cors=True)
        if method != 'POST':
            return _out(h, 405, {'ok': 0, 'm': 'POSTで呼んでください'})
        n = int(h.headers.get('Content-Length', 0))
        if n > (1 << 20):                      # 連携(sync)の記録は大きいことがある。それ以外は 小さい
            return _out(h, 413, {'ok': 0})
        if n > 4096 and p != '/app/sync':
            return _out(h, 413, {'ok': 0})
        d = json.loads(h.rfile.read(n) or b'{}')
        ip = _ip(h)
        if _too_many(ip):
            return _out(h, 429, {'ok': 0, 'm': 'しばらくしてから、もういちど'})
        uid, key = str(d.get('id', '')), str(d.get('key', ''))
        if not check(uid, key):
            _TRY.setdefault(ip, []).append(time.time())
            return _out(h, 401, {'ok': 0, 'm': 'ログインしなおしてください', 'relogin': 1})
        if p == '/app/home':
            return _out(h, 200, home(uid))
        if p == '/app/sync':
            return _out(h, 200, sync(uid, key, d.get('rec'), d.get('bv'), d.get('bh')))
        if p == '/app/bundle':
            return _out(h, 200, {'ok': 1, 'ver': G.get('VERSION', ''), 'files': bundle()})
        if p == '/app/file':
            return _send_file(h, str(d.get('n', '')))
        if p == '/app/janken':
            return _out(h, 200, janken(uid, d.get('hand')))
        if p == '/app/logout':
            u = G['U'][uid]
            hk = _hk(key)
            u['appk'] = [e for e in u.get('appk', []) if e.get('h') != hk]
            G['save']()
            return _out(h, 200, {'ok': 1})
        return _out(h, 404, {'ok': 0})
    except Exception as e:
        print('app_api error', e)
        return _out(h, 500, {'ok': 0, 'm': 'サーバーのエラー'})
