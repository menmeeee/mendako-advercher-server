"""メンダコアドベンチャー サーバー
使い方: 全ファイルを同じフォルダに置いて  python server.py
ゲーム画面: http://<このPCのIP>:24680   (ポート番号は ports.json で変えられます。ほかのアプリと かさなる ときは mode を "auto" に)
"""
VERSION = 'update35'
import asyncio, hmac, json, re, time, hashlib, os, random, sys, subprocess, threading, http.server, functools
try:
    import websockets
except ImportError:
    def _pip_ws(extra):
        return subprocess.call([sys.executable, '-m', 'pip', 'install'] + extra + ['websockets']) == 0
    # Linux(Debian 12以降など)は、そのまま pip で入れると「externally-managed-environment」で断られることがあるので、2回目は --user --break-system-packages で入れる
    if not (_pip_ws([]) or _pip_ws(['--user', '--break-system-packages'])):
        print('websockets を入れられませんでした。\nLinux なら:  python3 ANTILIB.py   または   sudo apt install python3-websockets')
        sys.exit(1)
    import importlib, site
    importlib.invalidate_caches()
    try:
        if site.getusersitepackages() not in sys.path:
            sys.path.append(site.getusersitepackages())
    except Exception:
        pass
    import websockets

if os.name != 'nt':      # Linux: 同時接続が増えても「Too many open files」にならないよう、開けるファイル数の上限を上げる
    try:
        import resource
        _s, _h = resource.getrlimit(resource.RLIMIT_NOFILE)
        if _s < 4096:
            resource.setrlimit(resource.RLIMIT_NOFILE, (4096 if _h == resource.RLIM_INFINITY else min(4096, _h), _h))
    except Exception:
        pass

D = os.path.dirname(os.path.abspath(__file__))
UF = os.path.join(D, 'users.json')
U = json.load(open(UF, encoding='utf-8')) if os.path.exists(UF) else {}
SF = os.path.join(D, 'scores.json')
B = json.load(open(SF, encoding='utf-8')) if os.path.exists(SF) else {}
STF = os.path.join(D, 'stages.json')
ST = json.load(open(STF, encoding='utf-8')) if os.path.exists(STF) else {}
AF, MF, SMF = (os.path.join(D, n) for n in ('assets.json', 'market.json', 'streams.json'))


def jl(p, d):
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else d


def jd(p, o):
    json.dump(o, open(p, 'w', encoding='utf-8'), ensure_ascii=False)


AST, MK, STM = jl(AF, {}), jl(MF, {}), jl(SMF, {})
for _v in STM.values():
    _v['live'] = False


def CL(t, n):
    return re.sub(r'[<>&"\'`]', '', str(t)).strip()[:n]


def smeta(v):
    return {k: v[k] for k in ('id', 'by', 'title', 't0', 't1', 'live', 'th', 'tips', 'cm')}


async def endst(s):
    x = STM.get(s.get('sid') or '')
    if x and x['live']:
        x['live'], x['t1'], s['sid'] = False, int(time.time()), None
        for k in sorted(STM)[:max(0, len(STM) - 100)]:
            del STM[k]
        jd(SMF, STM)


CNT = {'fx': 19, 'bg': 16, 'sk': 30, 'dc': 150}
NF = os.path.join(D, 'news.json')
import news_site, discord_link, cp_api, portmux, tunnel, cluster, webadmin, fg_auth, town_plus, collections, secrets
try:
    import app_api
    app_api.G = globals()      # Androidアプリ用API(app_api.py)に、サーバーの中身(ユーザー・接続中の人など)を渡す
except ImportError:            # app_api.py が同じフォルダに無いときも、サーバーは動く(アプリ機能だけ使えない)
    print('※ app_api.py が見つかりません(Androidアプリ用の機能だけ使えません)。zipの中身を、server.py と同じフォルダに全部入れてください')

    class app_api:             # から(何もしない)の代わり
        VERSION = '-'

        @staticmethod
        def check(*a):
            return False

        @staticmethod
        def new_key(*a):
            return ''

        @staticmethod
        def handle(h, method):
            h.send_error(404)
T0 = time.time()
PYFILES = ('server.py', 'ext_server.py', 'news_site.py', 'discord_link.py', 'cp_api.py', 'portmux.py', 'tunnel.py', 'cluster.py', 'webadmin.py', 'fg_auth.py', 'town_plus.py', 'app_api.py', 'sync_merge.py', 'gamepack.py')
LOADED_MT = {f: os.path.getmtime(os.path.join(os.path.dirname(os.path.abspath(__file__)), f)) for f in PYFILES if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), f))}   # 起動時点のファイル更新時刻
print('📂 読み込み元フォルダ:', D)        # どこのファイルを読み込んでいるか(管理ツールの「📂 読み込み場所」でも見られる)
print('   Python:', sys.executable, sys.version.split()[0], '/ 作業フォルダ:', os.getcwd())
for _nm in ('ext_server', 'webadmin', 'fg_auth', 'town_plus', 'app_api', 'news_site', 'tunnel'):
    _fl = getattr(sys.modules.get(_nm), '__file__', None)
    if _fl and os.path.normcase(os.path.dirname(os.path.abspath(_fl))) != os.path.normcase(D):
        print('   ⚠ %s は ほかのフォルダから 読み込まれています: %s' % (_nm, os.path.abspath(_fl)))
XF, XW = {}, {}        # Xデバッグ: 最新のプレイ映像 {ユーザー: {img,ts,info}} / 見ている間の有効期限
LOGB = collections.deque(maxlen=400)
EV, EVN = collections.deque(maxlen=300), [0]    # Cardputerなどへ転送するイベント(番号つき)       # 管理ツールの「ゲーム確認」で見られるログ


class Tee:
    def __init__(self, o):
        self.o, self.b = o, ''

    def write(self, t):
        try:
            self.o.write(t)
        except Exception:
            pass
        self.b += t
        while '\n' in self.b:
            l, self.b = self.b.split('\n', 1)
            if l.strip():
                LOGB.append(time.strftime('%H:%M:%S ') + l)
                EVN[0] += 1
                EV.append((EVN[0], time.strftime('%H:%M ') + l))

    def flush(self):
        try:
            self.o.flush()
        except Exception:
            pass

    def __getattr__(self, k):      # encoding / isatty など元の出力の機能もそのまま使えるように
        return getattr(self.o, k)


def where(x):
    """その人がいまどこにいるか: menu / hub(3Dルーム) / lobby / play / town"""
    if x.get('tv'):
        return 'town'
    r = rooms.get(x.get('room'))
    if r:
        return {'hub': 'hub', 'lobby': 'lobby', 'play': 'play'}.get(r['state'], 'menu')
    return 'play' if x.get('playing') else 'menu'


async def push_user(i):
    w = wsof(i)
    if w:
        await tx(w, {'t': 'user', 'u': full(i), 'up': 1})


def dc_login_ok(uid):
    return uid in U and not U[uid].get('ban')


def fg_bind(i, fgid, name):
    """ゲームのアカウント i を FGID と連携する。うまくいけば '' 、だめならその理由を返す"""
    if i not in U:
        return 'アカウントが見つかりません'
    other = next((k for k, v in U.items() if k != i and v.get('fg', {}).get('id') == fgid), None)
    if other:
        return 'このFGID(%s)は、別のアカウント(%s)にすでに連携されています' % (fgid, other)
    U[i]['fg'] = {'id': fgid, 'name': name}
    save()
    print('FGID link', i, fgid)
    return ''


news_site.migrate_legacy(NF)
try:
    news_site.build_all()
except Exception as _e:
    print('news build error', _e)


async def send_news(ws):
    l = news_site.public_list()
    if l:
        await tx(ws, {'t': 'news', 'l': l})


KF = os.path.join(D, 'admin.key')
if not os.path.exists(KF):
    open(KF, 'w').write(os.urandom(12).hex())
AK = open(KF).read().strip()
LOOP = None
CIF = os.path.join(D, 'items.json')
CI = json.load(open(CIF, encoding='utf-8')) if os.path.exists(CIF) else {}
SRF = os.path.join(D, 'live_archive.json')
SR = json.load(open(SRF, encoding='utf-8')) if os.path.exists(SRF) else []
SXF = os.path.join(D, 'shop_extra.json')
LIVE = {}


def loadx():
    try:
        n = min(len(json.load(open(SXF, encoding='utf-8')).get('dc', [])), 850)
    except Exception:
        n = 0
    CNT['dc'] = 150 + n


def savec():
    json.dump(CI, open(CIF, 'w', encoding='utf-8'), ensure_ascii=False)


loadx()
rooms, S = {}, {}


def price(k, n):
    if k == 'fx':
        return 15 if n == 18 else 10
    return 5 if k == 'dc' else 15 if k == 'bg' else 15 + round(n * 135 / 29 / 5) * 5


def okdata(d):
    try:
        c = int(d['cols'])
        assert 40 <= c <= 150 and 0 <= int(d['w']) < 9 and len(d['g']) <= 150
        assert all(isinstance(v, int) and 6 <= v <= c - 6 for v in d['g'])
        for k, lim in (('b', 600), ('c', 600), ('t', 400)):
            assert isinstance(d[k], list) and len(d[k]) <= lim
            for e in d[k]:
                assert len(e) == (3 if k == 't' else 2) and all(isinstance(v, int) for v in e)
                assert 0 <= e[0] < c and 0 <= e[1] <= 8
                assert k != 't' or 0 <= e[2] <= 24
        return True
    except Exception:
        return False


def sbdata():
    tot = {}
    for v in B.values():
        for i, t in v.items():
            a = tot.setdefault(i, [0, 0.0])
            a[0] += 1
            a[1] += t
    rk = sorted(tot.items(), key=lambda x: (-x[1][0], x[1][1]))[:20]
    return {'t': 'sb',
            'top': {k: [[i, round(t, 2)] for i, t in sorted(v.items(), key=lambda x: x[1])[:10]] for k, v in B.items()},
            'rank': [[i, a[0], round(a[1], 1), U[i]['icon'] if i in U else ''] for i, a in rk],
            'online': sum(1 for x in S.values() if x['id'])}


def wsof(i):
    return next((w for w, x in S.items() if x['id'] == i), None)


def slive_msg():
    return {'t': 'slive', 'l': [{'id': i, 'title': v['title'], 'start': v['start'], 'thumb': v['thumb'], 'viewers': len(v['v'])} for i, v in LIVE.items()]}


async def send_end(i):
    v = LIVE.pop(i, None)
    if not v:
        return
    fr = v['frames']
    SR.append({'id': str(int(time.time() * 1000)), 'streamer': i, 'title': v['title'], 'start': v['start'], 'end': int(time.time()),
               'thumb': v['thumb'] or (fr[0] if fr else ''), 'frames': fr, 'log': v['log'][-100:], 'n': len(v['log'])})
    del SR[:-30]
    json.dump(SR, open(SRF, 'w', encoding='utf-8'), ensure_ascii=False)
    for j in list(v['v']):
        w = wsof(j)
        if w:
            await tx(w, {'t': 'sended', 'id': i})
    await bcast(slive_msg())


async def sdrop(i):
    await send_end(i)
    ch = False
    for sid, v in list(LIVE.items()):
        if i in v['v']:
            v['v'].discard(i)
            ch = True
            w = wsof(sid)
            if w:
                await tx(w, {'t': 'sgone', 'id': i})
    if ch:
        await bcast(slive_msg())


async def bcast(o):
    await asyncio.gather(*[tx(w, o) for w, x in list(S.items()) if x['id']])


async def rec(i, stg, t):
    try:
        stg, t = int(stg), float(t)
    except Exception:
        return
    if not (0 <= stg <= 119 and 1 <= t <= 36000):
        return
    d = B.setdefault(str(stg), {})
    new = i not in d or t < d[i]
    if new:
        d[i] = t
        json.dump(B, open(SF, 'w', encoding='utf-8'))
    print('record', i, 'stage', stg + 1, '%.2fs' % t, 'PB' if new else '')
    await bcast({'t': 'ev', 'id': i, 'stage': stg, 'time': round(t, 2), 'pb': new})
    await bcast(sbdata())


_SV = {'dirty': 0, 'timer': None, 'bak': 0}


def save_now():
    """users.json を こわれにくく書く(いったん別ファイルに書いてから入れかえる。10分に1回 .bak も残す)"""
    _SV['dirty'] = 0
    txt = json.dumps(U, ensure_ascii=False)
    tmp = UF + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(txt)
    if os.path.exists(UF) and time.time() - _SV['bak'] > 600:
        try:
            os.replace(UF, UF + '.bak')
            _SV['bak'] = time.time()
        except OSError:
            pass
    os.replace(tmp, UF)


def _save_tick():
    _SV['timer'] = None
    if _SV['dirty']:
        save_now()


def save():
    """保存の おねがい。ゲーム本体(イベントループ)からは 2秒まとめて1回だけ書く(古いPCの HDD でも ひっかからないように)。
    ほかのスレッド(管理画面)からは すぐ書く"""
    _SV['dirty'] = 1
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return save_now()
    if _SV['timer'] is None:
        _SV['timer'] = loop.call_later(2.0, _save_tick)


def _flush_exit(*a):
    try:
        if _SV['dirty']:
            save_now()
    except Exception as e:
        print('保存に失敗:', e)
    if a:
        os._exit(0)


import atexit, signal
atexit.register(_flush_exit)
for _sg in (signal.SIGTERM, signal.SIGINT, getattr(signal, 'SIGHUP', None)):
    try:
        if _sg:
            signal.signal(_sg, _flush_exit)
    except (ValueError, OSError):
        pass


def H(p):
    return hashlib.sha256(('mendako' + p).encode()).hexdigest()


def pub(i):
    u = U[i]
    return {'id': i, 'type': u['type'], 'icon': u['icon'], 'col': u.get('col', ''), 'deco': u.get('deco', []), 'ct': u.get('ctext', ''), 'pimg': u['img'] if u.get('useimg') and str(u.get('img', '')).startswith('data:') else '', 'img': ('a' + u['img']) if u.get('useimg') and u.get('img') else '', 'skin': u.get('skin', -1), 'fx': u.get('fx', -1)}


def full(i):
    u = U[i]
    d = pub(i)
    d.update(stars=u.get('stars', 0), own=u.get('own', []), bg=u.get('bg', -1), log=u.get('log', [])[-60:], town=u.get('town'), mbgm=u.get('mbgm', 0), mbo=u.get('mbo', []), dc=u.get('dc', {}).get('name', ''), gg=u.get('gg', {}).get('name', ''), tester=bool(u.get('tester')))
    return d


async def tx(ws, o):
    try:
        await ws.send(json.dumps(o, ensure_ascii=False))
    except Exception:
        pass


async def bc(r, o, skip=None):
    await asyncio.gather(*[tx(w, o) for i, w in list(r['m'].items()) if i != skip])


def rinfo(c):
    r = rooms[c]
    return {'t': 'room', 'code': c, 'host': r['host'], 'stage': r['stage'],
            'members': [pub(i) for i in r['m']], 'state': r['state']}


async def chk(c):
    r = rooms.get(c)
    if r and r['state'] == 'play' and r['m'] and all(i in r['fin'] for i in r['m']):
        r['state'] = 'lobby'
        l = sorted(r['fin'].items(), key=lambda x: x[1])
        await bc(r, {'t': 'rank', 'list': [{'id': i, 'time': t} for i, t in l]})


async def leave(ws):
    s = S.get(ws)
    if s:
        await endst(s)
    if not s or not s.get('room'):
        return
    c = s['room']
    s['room'] = None
    r = rooms.get(c)
    if not r:
        return
    r['m'].pop(s['id'], None)
    r['fin'].pop(s['id'], None)
    if not r['m']:
        rooms.pop(c, None)
        return
    if r['host'] == s['id']:
        r['host'] = next(iter(r['m']))
    await bc(r, {'t': 'left', 'id': s['id']})
    await bc(r, rinfo(c))
    await chk(c)


def _ws_ua(ws):
    """WebSocket接続の User-Agent(websockets の版がちがっても読めるように)"""
    try:
        hd = ws.request.headers
    except Exception:
        hd = getattr(ws, 'request_headers', None) or {}
    try:
        return hd.get('User-Agent', '') or ''
    except Exception:
        return ''


async def h(ws, path=None):
    S[ws] = {'id': None, 'room': None, 'app': 'MendakoApp' in _ws_ua(ws)}     # app: Androidアプリからの接続(管理機能は使えない)
    try:
        async for raw in ws:
            try:
                m = json.loads(raw)
            except Exception:
                continue
            t, s = m.get('t'), S[ws]
            try:
                import ext_server
                if await ext_server.ext(ws, s, m, t):
                    continue
            except Exception as e:
                print('ext error', e)
            if t in ('login', 'reg', 'dlogin', 'fglogin') and cluster.is_sub() and not cluster.conf()['standby_login']:
                mu = cluster.conf()['main_url']
                await tx(ws, {'t': 'err', 'm': 'このサーバーは待機中です(メインサーバーに入ってください)' + (': ' + mu if mu else '')})
                continue
            if t == 'reg':
                i, p = str(m.get('id', '')).strip()[:16], str(m.get('pw', ''))
                if not i or not p:
                    await tx(ws, {'t': 'err', 'm': 'IDとパスワードを入力してください'})
                elif re.search(r'[<>&"\'`]', i):
                    await tx(ws, {'t': 'err', 'm': 'IDに使えない文字があります'})
                elif i in U:
                    await tx(ws, {'t': 'err', 'm': 'そのIDはすでに使われています'})
                else:
                    U[i] = {'pw': H(p), 'type': int(m.get('type', 0)) % 5, 'icon': str(m.get('icon', '🐙'))[:4]}
                    save()
                    print('register', i)
                    s['id'] = i
                    await tx(ws, {'t': 'user', 'u': full(i)})
                    await bcast(sbdata())
                    await send_news(ws)
                    if CI:
                        await tx(ws, {'t': 'cp', 'l': list(CI.values())})
            elif t == 'login':
                i = str(m.get('id', '')).strip()
                if i in U and U[i].get('ban'):
                    await tx(ws, {'t': 'err', 'm': 'このアカウントは利用停止中です'})
                elif i in U and U[i]['pw'] == H(str(m.get('pw', ''))):
                    s['id'] = i
                    print('login', i)
                    await tx(ws, {'t': 'user', 'u': full(i)})
                    await bcast(sbdata())
                    await send_news(ws)
                    if CI:
                        await tx(ws, {'t': 'cp', 'l': list(CI.values())})
                else:
                    await tx(ws, {'t': 'err', 'm': 'IDかパスワードが違います'})
            elif t == 'applogin':     # Androidアプリ: 端末キーでログイン(パスワード・ログイン画面なし)
                i = str(m.get('id', '')).strip()
                if app_api.check(i, m.get('key')):
                    s['id'] = i
                    print('login(app)', i)
                    await tx(ws, {'t': 'user', 'u': full(i)})
                    await bcast(sbdata())
                    await send_news(ws)
                    if CI:
                        await tx(ws, {'t': 'cp', 'l': list(CI.values())})
                else:
                    await tx(ws, {'t': 'err', 'm': 'アプリのログインが切れました。もういちどログインしてください', 'relogin': 1})
            elif t == 'dinfo':
                c, dc = discord_link.cfg(), (U.get(s['id'], {}).get('dc') if s['id'] else None)
                gg = U.get(s['id'], {}).get('gg') if s['id'] else None
                await tx(ws, {'t': 'dinfo', 'invite': c['invite'], 'ok': discord_link.oauth_ready(), 'linked': (dc or {}).get('name', ''),
                              'gok': discord_link.google_ready(), 'glinked': (gg or {}).get('name', ''),
                              'fgok': bool(fg_auth.conf()['enabled'] and fg_auth.conf()['game_login']), 'fg': U.get(s['id'], {}).get('fg', {}).get('id', '') if s['id'] else ''})
            elif t in ('dstart', 'gstart'):
                org, prov = str(m.get('origin', '')), ('google' if t == 'gstart' else 'discord')
                if not (discord_link.google_ready() if prov == 'google' else discord_link.oauth_ready()):
                    await tx(ws, {'t': 'err', 'm': '%s連携はまだ設定されていません(管理者に伝えてください)' % ('Google' if prov == 'google' else 'Discord')})
                elif not re.fullmatch(r'https?://[A-Za-z0-9.\-:]+', org) and not discord_link.base_url():
                    await tx(ws, {'t': 'err', 'm': 'アドレスを確認できません'})
                else:
                    x = {'intent': str(m.get('intent', ''))[:5], 'type': m.get('type', 0), 'icon': str(m.get('icon', '🐙'))[:4]}
                    st = discord_link.new_state('link' if s['id'] else 'login', s['id'], org, prov, x)
                    await tx(ws, {'t': 'durl', 'url': discord_link.auth_url(st)})
            elif t == 'dlogin':
                i, meta = discord_link.use_login_token(m.get('tok'))
                if i and dc_login_ok(i):
                    s['id'] = i
                    print('login(oauth)', i)
                    await tx(ws, {'t': 'user', 'u': full(i)})
                    await tx(ws, {'t': 'dres', 'r': meta.get('r', 'login'), 'p': meta.get('p', 'dc'), 'id': i})
                    await bcast(sbdata())
                    await send_news(ws)
                    if CI:
                        await tx(ws, {'t': 'cp', 'l': list(CI.values())})
                else:
                    await tx(ws, {'t': 'err', 'm': 'Discordログインの有効期限が切れました。もう一度お試しください'})
            elif t == 'fglogin':      # FGIDでログイン(FGLOGINのボタン、または管理者が作ったログインURL)。はじめての人はアカウントを自動で作る
                fc = fg_auth.conf()
                if not (fc['enabled'] and fc['game_login']):
                    await tx(ws, {'t': 'err', 'm': 'FGIDでのログインは、いま使えません(管理者が止めています)'})
                    continue
                fu = fg_auth.use_link(m.get('tok')) if m.get('kind') == 'link' else fg_auth.use_access(m.get('tok'))
                if not fu:
                    await tx(ws, {'t': 'err', 'm': 'FGIDログインの有効期限が切れました。もう一度お試しください'})
                    continue
                i = next((k for k, v in U.items() if v.get('fg', {}).get('id') == fu['fgid']), None)
                if not i:
                    base = re.sub(r'[<>&"\'`\s]', '', fu['fgid'])[:12] or 'fg'
                    i, n = base, 1
                    while i in U:
                        n += 1
                        i = base[:12 - len(str(n))] + str(n)
                    try:
                        ty = int(m.get('type', 0)) % 5
                    except (TypeError, ValueError):
                        ty = 0
                    U[i] = {'pw': H(secrets.token_hex(8)), 'type': ty, 'icon': (str(m.get('icon', '🐙')) or '🐙')[:4], 'fg': {'id': fu['fgid'], 'name': fu['name']}}
                    save()
                    print('register(fgid)', i)
                U[i]['fg'] = {'id': fu['fgid'], 'name': fu['name']}
                if not dc_login_ok(i):
                    await tx(ws, {'t': 'err', 'm': 'このアカウントは利用停止中です'})
                    continue
                s['id'] = i
                print('login(fgid)', i)
                await tx(ws, {'t': 'user', 'u': full(i)})
                await bcast(sbdata())
                await send_news(ws)
                if CI:
                    await tx(ws, {'t': 'cp', 'l': list(CI.values())})
            elif not s['id']:
                continue
            elif t == 'appkey':       # Androidアプリ: ログイン済みの人に、この端末用のキーを渡す(アプリが保存する)
                await tx(ws, {'t': 'appkey', 'id': s['id'], 'key': app_api.new_key(s['id'], str(m.get('dev', 'android')))})
            elif t == 'fglink':       # いまのアカウントに、FGIDを連携する(もう登録しているアカウントとFGIDをむすぶ)
                fc = fg_auth.conf()
                fu = fg_auth.use_access(m.get('tok')) if fc['enabled'] and fc['game_login'] else None
                if not fu:
                    await tx(ws, {'t': 'fgres', 'ok': 0, 'm': 'FGIDの連携に失敗しました(期限切れ、またはFGIDが使えません)。もう一度お試しください'})
                else:
                    e = fg_bind(s['id'], fu['fgid'], fu['name'])
                    await tx(ws, {'t': 'fgres', 'ok': 0 if e else 1, 'm': e or '🔗 FGID(%s)と連携しました。つぎからFGIDでログインできます' % fu['fgid']})
                    if not e:
                        await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
            elif t == 'fgunlink':
                U[s['id']].pop('fg', None)
                save()
                await tx(ws, {'t': 'fgres', 'ok': 1, 'm': 'FGIDとの連携を解除しました'})
            elif t == 'webadmin':     # テストユーザーが、ゲームの せってい から WEB管理画面を開く
                if s.get('app'):          # Androidアプリは プレイヤー用。管理画面は ひらけない
                    await tx(ws, {'t': 'err', 'm': 'アプリからは、管理画面を ひらけません(パソコンのブラウザから ひらいてください)'})
                elif U.get(s['id'], {}).get('tester'):
                    await tx(ws, {'t': 'wadmin', 'url': '/admin/?t=' + webadmin.new_token(s['id'])})
                else:
                    await tx(ws, {'t': 'err', 'm': 'テストユーザーだけが使えます'})
            elif t == 'cpcode':     # Cardputerでログインするための6けたコード
                await tx(ws, {'t': 'cpcode', 'code': cp_api.make_code(s['id'])})
            elif t == 'sb':
                await tx(ws, sbdata())
            elif t == 'score':
                await rec(s['id'], m.get('stage'), m.get('time'))
            elif t == 'upd':
                i = s['id']
                if m.get('icon'):
                    U[i]['icon'] = str(m['icon'])[:4]
                if m.get('pw'):
                    U[i]['pw'] = H(str(m['pw']))
                if re.fullmatch(r'#[0-9a-fA-F]{6}', str(m.get('col', ''))):
                    U[i]['col'] = m['col']
                save()
                await tx(ws, {'t': 'user', 'u': full(i), 'saved': 1})
            elif t == 'create':
                await leave(ws)
                c = str(random.randint(10000, 99999))
                while c in rooms:
                    c = str(random.randint(10000, 99999))
                rooms[c] = {'host': s['id'], 'm': {s['id']: ws}, 'fin': {}, 'stage': 0, 'state': 'lobby'}
                s['room'] = c
                await tx(ws, rinfo(c))
            elif t == 'join':
                c = str(m.get('room', '')).strip()
                r = rooms.get(c)
                if not r:
                    await tx(ws, {'t': 'err', 'm': 'ルームが見つかりません'})
                elif len(r['m']) >= 16:
                    await tx(ws, {'t': 'err', 'm': 'ルームが満員です(最大16人)'})
                elif r['state'] == 'play':
                    await tx(ws, {'t': 'err', 'm': 'プレイ中のため入れません'})
                else:
                    await leave(ws)
                    r['m'][s['id']] = ws
                    s['room'] = c
                    await bc(r, rinfo(c))
            elif t == 'start':
                r = rooms.get(s['room'])
                if r and r['host'] == s['id'] and r['state'] == 'lobby' and len(r['m']) >= 1:
                    r['stage'] = max(0, min(119, int(m.get('stage', 0))))
                    r['state'], r['fin'] = 'play', {}
                    await bc(r, {'t': 'start', 'stage': r['stage']})
            elif t == 'pos':
                r = rooms.get(s['room'])
                if r:
                    await bc(r, {'t': 'pos', 'id': s['id'], 'x': m.get('x'), 'y': m.get('y'), 'f': m.get('f')}, skip=s['id'])
            elif t == 'fin':
                r = rooms.get(s['room'])
                if r and r['state'] == 'play' and s['id'] not in r['fin']:
                    r['fin'][s['id']] = float(m.get('time', 0))
                    await bc(r, {'t': 'fin', 'id': s['id'], 'time': r['fin'][s['id']]})
                    await rec(s['id'], r['stage'], r['fin'][s['id']])
                    await chk(s['room'])
            elif t == 'buy':
                u, it = U[s['id']], str(m.get('item', ''))
                u.setdefault('own', [])
                u.setdefault('stars', 0)
                p = 15 if it == 'shot' else 150 if it == 'pe' else None
                if it != 'shot' and it[:2] in CNT and it[2:].isdigit() and int(it[2:]) < CNT[it[:2]]:
                    p = price(it[:2], int(it[2:]))
                elif it == 'dd':
                    p = 150
                elif it[:2] == 'dc' and it[2:].isdigit() and it[2:] in CI and CI[it[2:]].get('listed'):
                    p = CI[it[2:]]['price']
                if p is None:
                    await tx(ws, {'t': 'err', 'm': '商品がありません'})
                elif it in u['own']:
                    await tx(ws, {'t': 'err', 'm': 'もう持っています'})
                elif u['stars'] < p:
                    await tx(ws, {'t': 'err', 'm': 'ほしが足りません'})
                else:
                    if it[:2] == 'dc' and it[2:].isdigit() and it[2:] in CI:
                        a = CI[it[2:]]['author']
                        CI[it[2:]]['sales'] = CI[it[2:]].get('sales', 0) + 1
                        if a in U and a != s['id']:
                            U[a]['stars'] = U[a].get('stars', 0) + p
                        savec()
                    u['stars'] -= p
                    u['log'] = (u.get('log', []) + [[int(time.time()), it, p]])[-100:]
                    if it != 'shot':
                        u['own'].append(it)
                    save()
                    await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1, 'bought': it})
            elif t == 'eq':
                u, k, n = U[s['id']], str(m.get('k')), m.get('n')
                f = {'fx': 'fx', 'sk': 'skin', 'bg': 'bg'}.get(k)
                if f and isinstance(n, int) and (n == -1 or (k + str(n)) in u.get('own', [])):
                    u[f] = n
                    save()
                    await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                    if s['room'] in rooms:
                        await bc(rooms[s['room']], rinfo(s['room']))
            elif t == 'pxsave':
                u, px, me_ = U[s['id']], str(m.get('px', '')), s['id']
                if 'pe' not in u.get('own', []) or not re.fullmatch(r'[0-9a-f]{256}', px) or sum(1 for v in AST.values() if v['by'] == me_ and v['k'] == 'px') >= 20:
                    await tx(ws, {'t': 'err', 'm': '保存できません(購入済みか、20個までか確認してください)'})
                else:
                    aid = str(int(time.time() * 1000))
                    AST[aid] = {'k': 'px', 'd': px, 'by': me_, 'name': CL(m.get('name', ''), 10) or 'パーツ'}
                    u.setdefault('own', []).append('a' + aid)
                    jd(AF, AST)
                    save()
                    await tx(ws, {'t': 'user', 'u': full(me_), 'up': 1})
                    await tx(ws, {'t': 'pxok', 'aid': aid})
            elif t == 'imgset':
                d = str(m.get('d', ''))
                if not re.fullmatch(r'data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+', d) or len(d) > 40000:
                    await tx(ws, {'t': 'err', 'm': '画像が大きすぎるか、形式が違います'})
                else:
                    u, aid = U[s['id']], str(int(time.time() * 1000))
                    AST.pop(u.get('img', ''), None)
                    AST[aid] = {'k': 'img', 'd': d, 'by': s['id']}
                    u['img'], u['useimg'] = aid, True
                    jd(AF, AST)
                    save()
                    await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                    if s['room'] in rooms:
                        await bc(rooms[s['room']], rinfo(s['room']))
            elif t == 'imgon':
                U[s['id']]['useimg'] = bool(m.get('v'))
                save()
                await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                if s['room'] in rooms:
                    await bc(rooms[s['room']], rinfo(s['room']))
            elif t == 'aget':
                ids = [str(x) for x in list(m.get('ids', []))[:30]]
                await tx(ws, {'t': 'asset', 'items': {i: {'k': AST[i]['k'], 'd': AST[i]['d']} for i in ids if i in AST}})
            elif t == 'mlist':
                try:
                    aid, p = str(m.get('aid')), int(m.get('price', 0))
                except Exception:
                    aid, p = '', 0
                if aid in AST and AST[aid]['by'] == s['id'] and AST[aid]['k'] == 'px' and 1 <= p <= 500 and not any(v['aid'] == aid for v in MK.values()):
                    lid = str(int(time.time() * 1000))
                    MK[lid] = {'lid': lid, 'aid': aid, 'seller': s['id'], 'price': p, 'name': AST[aid]['name']}
                    jd(MF, MK)
                    await tx(ws, {'t': 'msg', 'm': '出品しました!'})
                else:
                    await tx(ws, {'t': 'err', 'm': '出品できません(自作パーツのみ・重複不可・★1〜500)'})
            elif t == 'mget':
                await tx(ws, {'t': 'mk', 'l': list(MK.values())[-60:][::-1]})
            elif t == 'munlist':
                x = MK.get(str(m.get('lid')))
                if x and x['seller'] == s['id']:
                    del MK[x['lid']]
                    jd(MF, MK)
                    await tx(ws, {'t': 'msg', 'm': '取り下げました'})
            elif t == 'mbuy':
                x, u = MK.get(str(m.get('lid'))), U[s['id']]
                if not x or x['seller'] == s['id']:
                    await tx(ws, {'t': 'err', 'm': '購入できません'})
                elif ('a' + x['aid']) in u.get('own', []):
                    await tx(ws, {'t': 'err', 'm': 'もう持っています'})
                elif u.get('stars', 0) < x['price']:
                    await tx(ws, {'t': 'err', 'm': 'ほしが足りません'})
                else:
                    u['stars'] -= x['price']
                    u.setdefault('own', []).append('a' + x['aid'])
                    u['log'] = (u.get('log', []) + [[int(time.time()), 'a' + x['aid'], x['price']]])[-100:]
                    if x['seller'] in U:
                        U[x['seller']]['stars'] = U[x['seller']].get('stars', 0) + x['price']
                    save()
                    await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                    await tx(ws, {'t': 'msg', 'm': '購入しました!「デコ配置」で使えます'})
                    for w2, x2 in list(S.items()):
                        if x2['id'] == x['seller']:
                            await tx(w2, {'t': 'user', 'u': full(x['seller']), 'up': 1})
                            await tx(w2, {'t': 'msg', 'm': '💰 %s が売れました ★+%d' % (x['name'], x['price'])})
            elif t == 'sstart':
                r = rooms.get(s['room'])
                if not r:
                    await tx(ws, {'t': 'err', 'm': '3Dルームに入ってから配信してください'})
                else:
                    await endst(s)
                    sid = str(int(time.time() * 1000))
                    STM[sid] = {'id': sid, 'by': s['id'], 'title': CL(m.get('title', ''), 30) or '配信', 't0': int(time.time()), 't1': 0, 'th': [], 'tips': 0, 'cm': 0, 'live': True, 'room': s['room']}
                    s['sid'] = sid
                    await tx(ws, {'t': 'sid', 'id': sid})
                    await bc(r, {'t': 'slive', 'by': s['id'], 'title': STM[sid]['title']}, skip=s['id'])
            elif t == 'sthumb':
                x, im = STM.get(str(m.get('id'))), str(m.get('img', ''))
                if x and x['by'] == s['id'] and re.fullmatch(r'data:image/jpeg;base64,[A-Za-z0-9+/=]+', im) and len(im) < 14000:
                    x['th'].append(im)
                    if len(x['th']) > 4:
                        del x['th'][1]
            elif t == 'sstop':
                await endst(s)
            elif t == 'sl':
                live = [v for v in STM.values() if v['live'] and v['room'] == s['room']]
                past = [v for v in STM.values() if not v['live']][-30:][::-1]
                await tx(ws, {'t': 'sl', 'l': [smeta(v) for v in live + past]})
            elif t == 'scm':
                x, r, k, v = STM.get(str(m.get('sid'))), rooms.get(s['room']), m.get('k'), m.get('v')
                if x and x['live'] and r and x['room'] == s['room']:
                    ok = False
                    if k in ('c', 'e'):
                        v = CL(v, 60 if k == 'c' else 4)
                        ok = bool(v)
                        x['cm'] += 1 if ok and k == 'c' else 0
                    elif k == 't':
                        try:
                            v = int(v)
                        except Exception:
                            v = 0
                        if x['by'] != s['id'] and v in (1, 5, 10, 50) and U[s['id']].get('stars', 0) >= v:
                            U[s['id']]['stars'] -= v
                            U[x['by']]['stars'] = U[x['by']].get('stars', 0) + v
                            x['tips'] += v
                            ok = True
                            save()
                    if ok:
                        await bc(r, {'t': 'scm', 'sid': x['id'], 'by': s['id'], 'k': k, 'v': v})
                        if k == 't':
                            for who in (s['id'], x['by']):
                                if who in r['m']:
                                    await tx(r['m'][who], {'t': 'user', 'u': full(who), 'up': 1})
            elif t == 'ctext':
                u = U[s['id']]
                if 'fx18' in u.get('own', []):
                    u['ctext'] = re.sub(r'[<>&"\'`]', '', str(m.get('v', '')))[:10]
                    save()
                    await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                    if s['room'] in rooms:
                        await bc(rooms[s['room']], rinfo(s['room']))
            elif t == 'deco':
                u, out = U[s['id']], []
                try:
                    for q in list(m.get('l', []))[:12]:
                        n, x, y = q[0], float(q[1]), float(q[2])
                        n = n if isinstance(n, str) and re.fullmatch(r'a\d+', n) else int(n)
                        if (n if isinstance(n, str) else 'dc%d' % n) in u.get('own', []):
                            out.append([n, round(max(-1, min(1, x)), 2), round(max(-1, min(1, y)), 2)])
                except Exception:
                    out = None
                if out is not None:
                    u['deco'] = out
                    save()
                    await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                    if s['room'] in rooms:
                        await bc(rooms[s['room']], rinfo(s['room']))
            elif t == 'refund':
                u, it = U[s['id']], str(m.get('item', ''))
                k, n = it[:2], it[2:]
                if it not in u.get('own', []) or not n.isdigit() or k not in CNT or (k == 'dc' and int(n) >= 1000 and not any(l[1] == it and l[2] > 0 for l in u.get('log', []))):
                    await tx(ws, {'t': 'err', 'm': '返金できません'})
                else:
                    n = int(n)
                    used = {'fx': u.get('fx', -1), 'sk': u.get('skin', -1), 'bg': u.get('bg', -1)}.get(k) == n or \
                        (k == 'dc' and any(d[0] == n for d in u.get('deco', [])))
                    if used:
                        await tx(ws, {'t': 'err', 'm': '使用中のアイテムは返金できません(外してから)'})
                    else:
                        p = next((l[2] for l in reversed(u.get('log', [])) if l[1] == it and l[2] > 0), price(k, n))
                        if k == 'dc' and n >= 1000 and str(n) in CI and CI[str(n)]['author'] != s['id'] and CI[str(n)]['author'] in U:
                            a = U[CI[str(n)]['author']]
                            a['stars'] = max(0, a.get('stars', 0) - p)
                        u['own'].remove(it)
                        u['stars'] = u.get('stars', 0) + p
                        u['log'] = (u.get('log', []) + [[int(time.time()), it, -p]])[-100:]
                        if it == 'fx18':
                            u.pop('ctext', None)
                        save()
                        await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                        await tx(ws, {'t': 'msg', 'm': '返金しました ★+%d' % p})
            elif t == 'img':
                u, d = U[s['id']], str(m.get('d', ''))
                if d == '':
                    u.pop('img', None)
                    u.pop('useimg', None)
                elif d.startswith('data:image/png;base64,') and len(d) <= 16000 and re.fullmatch(r'[A-Za-z0-9+/=,:;]*', d):
                    u['img'], u['useimg'] = d, True
                else:
                    d = None
                    await tx(ws, {'t': 'err', 'm': '画像が大きすぎます'})
                if d is not None:
                    save()
                    await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                    if s['room'] in rooms:
                        await bc(rooms[s['room']], rinfo(s['room']))
            elif t == 'dsave':
                u, d = U[s['id']], str(m.get('d', ''))
                nm = re.sub(r'[<>&"\'`]', '', str(m.get('name', ''))).strip()[:12] or 'パーツ'
                if 'dd' not in u.get('own', []):
                    await tx(ws, {'t': 'err', 'm': 'デザイン×デザインを購入してください'})
                elif not re.fullmatch(r'[0-9a-f]{256}', d) or not d.strip('0'):
                    await tx(ws, {'t': 'err', 'm': '絵が不正です'})
                elif sum(1 for x in CI.values() if x['author'] == s['id']) >= 30:
                    await tx(ws, {'t': 'err', 'm': '作れるのは30個までです'})
                else:
                    k = str(max([999] + [int(x) for x in CI]) + 1)
                    CI[k] = {'id': k, 'name': nm, 'data': d, 'author': s['id'], 'price': 0, 'listed': False, 'sales': 0}
                    u.setdefault('own', []).append('dc' + k)
                    savec()
                    save()
                    await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                    await bcast({'t': 'cpn', 'item': CI[k]})
            elif t == 'pxlist':
                x = CI.get(str(m.get('id')))
                if x and x['author'] == s['id']:
                    x['listed'] = bool(m.get('on'))
                    try:
                        x['price'] = max(5, min(200, int(m.get('price', x['price'] or 20))))
                    except Exception:
                        pass
                    savec()
                    await bcast({'t': 'cpn', 'item': x})
            elif t == 'slist':
                await tx(ws, slive_msg())
                await tx(ws, {'t': 'slist', 'past': SR[-20:][::-1]})
            elif t == 'lstart':
                ti = re.sub(r'[<>&"\'`]', '', str(m.get('title', ''))).strip()[:30] or '配信'
                await send_end(s['id'])
                LIVE[s['id']] = {'title': ti, 'start': int(time.time()), 'thumb': '', 'frames': [], 'v': set(), 'log': []}
                await bcast(slive_msg())
            elif t == 'lthumb':
                v, im = LIVE.get(s['id']), str(m.get('img', ''))
                if v and im.startswith('data:image/jpeg;base64,') and len(im) <= 9000:
                    v['thumb'] = im
                    v['frames'].append(im)
                    if len(v['frames']) > 6:
                        del v['frames'][1]
                    await bcast(slive_msg())
            elif t == 'send':
                await send_end(s['id'])
            elif t == 'sjoin':
                sid = str(m.get('id'))
                v, w = LIVE.get(sid), wsof(sid)
                if v and w:
                    v['v'].add(s['id'])
                    await tx(w, {'t': 'sviewer', 'id': s['id']})
                    await tx(ws, {'t': 'sinfo', 'id': sid, 'title': v['title'], 'log': v['log'][-50:], 'viewers': len(v['v'])})
                    await bcast(slive_msg())
            elif t == 'sleave':
                sid = str(m.get('id'))
                v = LIVE.get(sid)
                if v and s['id'] in v['v']:
                    v['v'].discard(s['id'])
                    w = wsof(sid)
                    if w:
                        await tx(w, {'t': 'sgone', 'id': s['id']})
                    await bcast(slive_msg())
            elif t in ('lcm', 'stip'):
                sid = str(m.get('id'))
                v = LIVE.get(sid)
                if v and (s['id'] in v['v'] or s['id'] == sid):
                    ent = None
                    if t == 'lcm':
                        tx_ = re.sub(r'[<>&"\'`]', '', str(m.get('x', ''))).strip()[:80]
                        if tx_:
                            ent = {'t': 'scm', 'id': sid, 'u': s['id'], 'x': tx_, 'e': bool(m.get('e')) and len(tx_) <= 4}
                    else:
                        try:
                            n = int(m.get('n', 0))
                        except Exception:
                            n = 0
                        u = U[s['id']]
                        if n not in (1, 5, 10, 50) or s['id'] == sid:
                            await tx(ws, {'t': 'err', 'm': '投げ星できません'})
                        elif u.get('stars', 0) < n:
                            await tx(ws, {'t': 'err', 'm': 'ほしが足りません'})
                        else:
                            u['stars'] -= n
                            U[sid]['stars'] = U[sid].get('stars', 0) + n
                            save()
                            ent = {'t': 'scm', 'id': sid, 'u': s['id'], 'x': '⭐ 投げ星 ★%d' % n, 'tip': n}
                            await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
                            sw = wsof(sid)
                            if sw:
                                await tx(sw, {'t': 'user', 'u': full(sid), 'up': 1})
                    if ent:
                        v['log'].append({k: ent[k] for k in ent if k not in ('t', 'id')})
                        del v['log'][:-200]
                        for j in list(v['v']) + [sid]:
                            w = wsof(j)
                            if w:
                                await tx(w, ent)
            elif t == 'srtc':
                w = wsof(str(m.get('to')))
                if w:
                    await tx(w, {'t': 'srtc', 'from': s['id'], 'd': m.get('d')})
            elif t == 'stars':
                try:
                    n = max(0, min(100, int(m.get('n', 0))))
                except Exception:
                    n = 0
                if n:
                    u = U[s['id']]
                    u['stars'] = u.get('stars', 0) + n
                    save()
                    await tx(ws, {'t': 'user', 'u': full(s['id']), 'up': 1})
            elif t == 'pub':
                d, nm = m.get('data'), re.sub(r'[<>&"\'`]', '', str(m.get('name', ''))).strip()[:16]
                if not nm or not okdata(d):
                    await tx(ws, {'t': 'err', 'm': 'ステージが不正です'})
                elif sum(1 for x in ST.values() if x['author'] == s['id']) >= 10:
                    await tx(ws, {'t': 'err', 'm': '公開は1人10個までです'})
                else:
                    sid = str(int(time.time() * 1000))
                    ST[sid] = {'id': sid, 'name': nm, 'author': s['id'], 'data': d, 'plays': 0}
                    json.dump(ST, open(STF, 'w', encoding='utf-8'), ensure_ascii=False)
                    await tx(ws, {'t': 'msg', 'm': '公開しました!'})
            elif t == 'stl':
                l = list(ST.values())[-50:][::-1]
                await tx(ws, {'t': 'stl', 'l': [{'id': x['id'], 'name': x['name'], 'author': x['author'], 'plays': x['plays']} for x in l]})
            elif t == 'getst':
                x = ST.get(str(m.get('id')))
                if x:
                    await tx(ws, {'t': 'st', 'id': x['id'], 'name': x['name'], 'data': x['data']})
            elif t == 'splay':
                x = ST.get(str(m.get('id')))
                if x:
                    x['plays'] += 1
                    json.dump(ST, open(STF, 'w', encoding='utf-8'), ensure_ascii=False)
            elif t == 'pt':
                u = U[s['id']]
                u['play'] = u.get('play', 0) + max(0, min(60, int(m.get('n', 0) or 0)))
                if u['play'] % 300 < 31:
                    save()
            elif t == 'hjoin':
                await leave(ws)
                c = str(m.get('room', ''))
                if not (c in rooms and rooms[c]['state'] == 'hub' and len(rooms[c]['m']) < 16):   # フレンドの3Dルームを指定されたとき以外は空いている部屋へ
                    c = next((k for k, r in rooms.items() if r['state'] == 'hub' and len(r['m']) < 16), None)
                if not c:
                    c = 'H' + str(random.randint(1000, 9999))
                    rooms[c] = {'host': s['id'], 'm': {}, 'fin': {}, 'stage': 0, 'state': 'hub'}
                rooms[c]['m'][s['id']] = ws
                s['room'] = c
                await bc(rooms[c], rinfo(c))
            elif t == 'hp':
                r = rooms.get(s['room'])
                if r and r['state'] == 'hub':
                    await bc(r, {'t': 'hp', 'id': s['id'], 'x': m.get('x'), 'z': m.get('z'), 'r': m.get('r'), 'e': m.get('e'), 'y': m.get('y')}, skip=s['id'])
            elif t == 'hshow':
                r = rooms.get(s['room'])
                if r and r['state'] == 'hub':
                    await bc(r, {'t': 'hshow', 'id': s['id'], 'txt': str(m.get('txt', ''))[:80]}, skip=s['id'])
            elif t == 'rtc':
                r = rooms.get(s['room'])
                if r:
                    o = {'t': 'rtc', 'from': s['id'], 'd': m.get('d')}
                    to = m.get('to')
                    if to == '*':
                        await bc(r, o, skip=s['id'])
                    elif to in r['m']:
                        await tx(r['m'][to], o)
            elif t == 'leave':
                await leave(ws)
    finally:
        try:
            import ext_server
            await ext_server.drop(ws, S.get(ws, {}))
        except Exception:
            pass
        await leave(ws)
        x = S.pop(ws, {}).get('id')
        if x:
            XF.pop(x, None)
            print('logout', x)
            await sdrop(x)
            await bcast(sbdata())     # ログインしていない接続(管理ツールの確認など)では全員へ送らない


def admin_op(m):
    op, i = m.get('op'), m.get('id')
    if op == 'users':
        on = {x['id'] for x in S.values() if x['id']}
        cl = {}
        for sg, d in list(B.items()):      # scores.json: ステージ番号 -> {ユーザーID: タイム}
            for who in d:
                try:
                    cl.setdefault(who, []).append(int(sg))
                except ValueError:
                    pass
        return [{'id': k, 'stars': u.get('stars', 0), 'play': u.get('play', 0), 'ban': bool(u.get('ban')), 'online': k in on,
                 'clear': len(cl.get(k, [])), 'top': max(cl[k]) if k in cl else -1, 'tester': bool(u.get('tester'))} for k, u in U.items()]
    if op == 'tester' and i in U:        # テストユーザー(WEB管理画面を見られる人)の設定
        U[i]['tester'] = bool(m.get('v'))
        save()
        print('TESTER' if U[i]['tester'] else 'UNTESTER', i)
        return 'ok'
    if op in ('stars', 'play', 'ban', 'setpw') and i in U:
        if op == 'stars':
            U[i]['stars'] = max(0, int(m['v']))
        elif op == 'play':
            U[i]['play'] = max(0, int(m['v']))
        elif op == 'setpw':
            U[i]['pw'] = H(str(m['v']))
        else:
            U[i]['ban'] = bool(m['v'])
            print('BAN' if U[i]['ban'] else 'UNBAN', i)
            if U[i]['ban'] and LOOP:
                for w, x in list(S.items()):
                    if x['id'] == i:
                        asyncio.run_coroutine_threadsafe(w.close(), LOOP)
        save()
        return 'ok'
    if op == 'fg_unlink' and i in U:       # ゲームのアカウントとFGIDの連携を外す
        U[i].pop('fg', None)
        save()
        return 'ok'
    if op == 'fg_link' and i in U:         # 管理者が、ゲームのアカウントとFGIDを連携する(別のアカウントにあれば、先に外す)
        c = [r for r in fg_auth.admin({'op': 'fg_users'}, '') if r['fgid'] == str(m.get('fgid', '')).lower()]
        return fg_bind(i, c[0]['fgid'], c[0]['name']) or 'ok' if c else 'そのFGIDは見つかりません'
    if isinstance(op, str) and op.startswith('fg_'):      # FGLOGINの設定(管理ツール / WEB管理画面の「FGLOGIN」タブ)
        base = discord_link.base_url() or tunnel.net_conf()['auto_url'] or 'http://%s:%d' % (_lan_ip(), _ports()[0])
        return fg_auth.admin(m, base)
    if op == 'cluster':
        r = cluster.status()
        r['dir'] = D
        return r
    if op == 'cluster_set':
        c = cluster.conf()
        for k in ('role', 'name', 'key', 'main_url', 'interval', 'auto_failover', 'fail_after', 'sync_rec', 'standby_login'):
            if k in m:
                c[k] = m[k]
        if c['role'] == 'main' and not c['key']:
            c['key'] = cluster.new_key()
        c['main_url'] = str(c['main_url']).strip()
        cluster.save_conf(c)
        return 'ok'
    if op == 'cluster_newkey':
        c = cluster.conf()
        c['key'] = cluster.new_key()
        cluster.save_conf(c)
        return c['key']
    if op == 'cluster_promote':
        cluster.promote()
        return 'ok'
    if op == 'cluster_sync':    # 「いますぐ同期」
        def _go():
            try:
                n, b = cluster.pull_once(on_data=lambda: LOOP.call_soon_threadsafe(reload_data))
                cluster.STATUS.update(last_ok=time.time(), err='', changed=n, bytes=b, fails=0)
            except Exception as e:
                cluster.STATUS.update(err=str(e)[:100], fails=cluster.STATUS['fails'] + 1)
        threading.Thread(target=_go, daemon=True).start()
        return 'ok'
    if op == 'tunnel':
        r = tunnel.T.info()
        r.update(DL=dict(DL), conf=tunnel.net_conf(), public_url=discord_link.cfg()['public_url'])
        return r
    if op == 'tunnel_start':
        _tunnel_hook()
        return 'ok' if tunnel.T.start(_ports()[0]) else tunnel.T.msg or 'ng'
    if op == 'tunnel_stop':
        tunnel.T.stop()
        return 'ok'
    if op == 'tunnel_dl':
        if DL.get('busy'):
            return 'ok'

        def _dl():
            DL.update(busy=1, pct=0, err='')
            p, err = tunnel.download(lambda v: DL.update(pct=v))
            DL.update(busy=0, err=err)
        threading.Thread(target=_dl, daemon=True).start()
        return 'ok'
    if op == 'netconf':
        c = tunnel.net_conf()
        if 'tunnel' in m:
            c['tunnel'] = bool(m['tunnel'])
        if isinstance(m.get('ice'), list):
            c['ice'] = [{k: str(e.get(k, ''))[:200] for k in ('urls', 'username', 'credential') if e.get(k)} for e in m['ice'] if isinstance(e, dict) and e.get('urls')][:6]
        tunnel.save_net(c)
        return c
    if op == 'events':     # Cardputerなどへのメッセージ転送用: 番号つきの出来事
        since = int(m.get('since', 0) or 0)
        return {'last': EVN[0], 'l': [[n, t] for n, t in list(EV) if n > since][-40:]}
    if op == 'mt_vlist':     # めんチューブの動画(管理)
        import ext_server as _ex
        return [{'vid': v['vid'], 'by': v['by'], 'uid': v['uid'], 'name': _ex.mt_name(v['by']), 'title': v['title'], 'views': v.get('views', 0), 'cm': len(v.get('cm', [])), 't': v['t']} for v in _ex.MT['v'].values()]
    if op == 'mt_vdel':
        import ext_server as _ex
        _ex.MT['v'].pop(str(m.get('vid', '')), None)
        _ex.mt_save()
        return 'ok'
    if op == 'poster_list':     # 町のポスター(不適切な画像の確認用)
        return [{'id': uid, 'k': k, 'v': p['v'], 'img': p['img']} for uid, u in list(U.items()) for k, p in u.get('po', {}).items()]
    if op == 'poster_del' and i in U:
        U[i].get('po', {}).pop(str(m.get('k', '')), None)
        save()
        return 'ok'
    if op == 'fb_list':     # ご意見箱: 全ユーザーの意見(新しい順)
        out = []
        for uid, u in list(U.items()):
            for f in u.get('fb', []):
                out.append({'id': uid, 'n': f['n'], 'time': f['n'] // 1000, 'text': f['text'], 'rep': f.get('rep', []), 'ur': bool(f.get('ur'))})
        out.sort(key=lambda r: -r['n'])
        return out
    if op in ('fb_reply', 'fb_del') and i in U:
        n = int(m.get('n', 0) or 0)
        f = next((x for x in U[i].get('fb', []) if x['n'] == n), None)
        if not f:
            return 'ng'
        if op == 'fb_del':
            U[i]['fb'].remove(f)
            save()
            return 'ok'
        txt = str(m.get('text', '')).strip()[:500]
        if not txt:
            return 'ng'
        f.setdefault('rep', []).append({'t': int(time.time()), 'text': txt})
        f['ur'] = True
        save()
        w = wsof(i)
        if w and LOOP:
            asyncio.run_coroutine_threadsafe(tx(w, {'t': 'fbnew', 'm': '📮 ご意見箱に返信が届きました!'}), LOOP)
        return 'ok'
    if op == 'sayto':
        w, txt = (wsof(i) if i else None), str(m.get('text', '')).strip()[:120]
        if not w or not txt or not LOOP:
            return 'offline'
        asyncio.run_coroutine_threadsafe(tx(w, {'t': 'sysmsg', 'm': txt}), LOOP)
        return 'ok'
    if op == 'userinfo' and i in U:
        u, cl = U[i], sorted((int(sg), d[i]) for sg, d in list(B.items()) if i in d)
        x = next((y for y in list(S.values()) if y['id'] == i), None)
        f = u.get('fr', {}).get('f', [])
        return {'id': i, 'stars': u.get('stars', 0), 'play': u.get('play', 0), 'ban': bool(u.get('ban')), 'online': bool(x),
                'where': where(x) if x else '', 'clear': len(cl), 'top': cl[-1][0] if cl else -1, 'type': u.get('type', 0), 'icon': u.get('icon', ''),
                'dc': u.get('dc', {}).get('name', ''), 'gg': u.get('gg', {}).get('name', ''), 'fg': u.get('fg', {}).get('id', ''), 'friends': len(f), 'tester': bool(u.get('tester')),
                'best': [[a, round(b, 2)] for a, b in sorted(cl, key=lambda r: r[1])[:5]]}
    if op == 'stagesum':   # 120ステージ分: クリアした人数 / 最速タイム / 持ち主
        cnt, best, who_ = [0] * 120, [0.0] * 120, [''] * 120
        for sg, d in list(B.items()):
            try:
                k = int(sg)
            except ValueError:
                continue
            if 0 <= k < 120 and d:
                cnt[k] = len(d)
                w_ = min(d, key=lambda a: d[a])
                best[k], who_[k] = round(d[w_], 2), w_
        return {'cnt': cnt, 'best': best, 'who': who_}
    if op in ('stageclears', 'stageset', 'stagerange') and i in U:      # 管理ツール: ユーザーの クリアした ステージを 見る・かえる
        if op == 'stageclears':
            return sorted([int(sg), round(d[i], 2)] for sg, d in list(B.items()) if i in d and str(sg).isdigit())
        t = min(36000.0, max(1.0, float(m.get('t', 3600))))        # 足した記録の タイム(大きめ。ランキングの 上に 出ないように)
        if op == 'stageset':          # ステージ 1〜n を クリア済み、それより先は 未クリア に する
            n = max(0, min(120, int(m.get('n', 0))))
            for k in range(120):
                d = B.setdefault(str(k), {})
                if k < n:
                    d.setdefault(i, t)
                else:
                    d.pop(i, None)
        else:                          # a〜b番(1〜120)を クリア済み(v=1) / 未クリア(v=0)
            a, b = sorted((max(1, min(120, int(m.get('a', 1)))), max(1, min(120, int(m.get('b', 1))))))
            for k in range(a - 1, b):
                d = B.setdefault(str(k), {})
                if m.get('v'):
                    d.setdefault(i, t)
                else:
                    d.pop(i, None)
        for k in [k for k, d in B.items() if not d]:
            B.pop(k, None)
        json.dump(B, open(SF, 'w', encoding='utf-8'))
        if LOOP:
            asyncio.run_coroutine_threadsafe(bcast(sbdata()), LOOP)
        print('STAGES', op, i, sum(1 for d in B.values() if i in d))
        return sum(1 for d in B.values() if i in d)
    if op == 'stage':
        d = B.get(str(int(m.get('n', 0))), {})
        return [[a, round(b, 2)] for a, b in sorted(d.items(), key=lambda r: r[1])[:8]]
    if op == 'status':
        ss = [{'id': x['id'], 'where': where(x), 'playing': bool(x.get('playing')) or where(x) == 'play', 'cv': x.get('cv', '')} for x in list(S.values()) if x['id']]
        return {'conn': len(S), 'online': len(ss), 'sessions': ss, 'rooms': len(rooms), 'playing': sum(1 for e in ss if e['playing']),
                'up': int(time.time() - T0), 'dc': discord_link.oauth_ready()}
    if op in ('xwatch', 'xframe') and i:       # Xデバッグ: 管理ツールからプレイ映像を見る
        now, w = time.time(), wsof(i)
        if op == 'xwatch' and not m.get('on'):
            XW.pop(i, None)
            XF.pop(i, None)
            if w and LOOP:
                asyncio.run_coroutine_threadsafe(tx(w, {'t': 'xd', 'on': 0}), LOOP)
            return 'ok'
        f = XF.get(i)
        fresh = bool(f) and now - f['ts'] < 3
        XW[i] = now + 15
        if w and LOOP and not fresh:           # 映像が来ていなければ(再接続などでも)開始を依頼し直す
            asyncio.run_coroutine_threadsafe(tx(w, {'t': 'xd', 'on': 1}), LOOP)
        if op == 'xwatch':
            return 'ok'
        x = next((y for y in list(S.values()) if y['id'] == i), None)
        r = {'online': bool(w), 'where': where(x) if x else '', 'age': round(now - f['ts'], 1) if f else -1, 'info': f['info'] if f else {}, 'ts': f['ts'] if f else 0}
        r['img'] = f['img'] if f and f['ts'] != m.get('last') else ''
        return r
    if op == 'restart':    # 保存して、同じフォルダの server.py を新しく起動し直す(新しいファイルを確実に読み込む)
        def _re():
            try:
                save()
            except Exception as e:
                print('save error', e)
            try:
                import ext_server
                ext_server.save_recs()
            except Exception:
                pass
            env = dict(os.environ, MENDAKO_START_DELAY='3')
            if os.name != 'nt':   # Linux: 同じプロセス番号のまま、中身だけ新しく入れかえる(PIDファイル・cron・自動起動が そのまま使える)
                try:
                    sys.stdout.flush()
                    sys.stderr.flush()
                    os.chdir(D)
                    os.execve(sys.executable, [sys.executable, os.path.abspath(__file__)], env)
                except Exception as e:
                    print('execで再起動できないので、別プロセスで起動します', e)
            try:
                subprocess.Popen([sys.executable, os.path.abspath(__file__)], cwd=D, env=env)
            except Exception as e:
                print('再起動できません', e)
                return
            print('サーバーを再起動します')
            os._exit(0)
        threading.Timer(0.8, _re).start()
        return 'ok'
    if op == 'stop':       # サーバーを安全に止める(データを保存してから終了)
        def _bye():
            try:
                save()
            except Exception as e:
                print('save error', e)
            try:
                import ext_server
                ext_server.save_recs()
            except Exception:
                pass
            print('サーバーを停止します')
            os._exit(0)
        threading.Timer(0.8, _bye).start()
        return 'ok'
    if op == 'version':    # 動いているサーバーの各部品の版と、起動後にファイルが変わったか
        import ext_server
        mods = {'server.py': VERSION, 'ext_server.py': ext_server.VERSION, 'news_site.py': news_site.VERSION, 'discord_link.py': discord_link.VERSION, 'cp_api.py': cp_api.VERSION,
                'portmux.py': portmux.VERSION, 'tunnel.py': tunnel.VERSION, 'cluster.py': cluster.VERSION, 'webadmin.py': webadmin.VERSION, 'fg_auth.py': fg_auth.VERSION, 'town_plus.py': town_plus.VERSION}
        stale = []
        for f, t0 in LOADED_MT.items():
            try:
                if os.path.getmtime(os.path.join(D, f)) > t0 + 1:
                    stale.append(f)
            except OSError:
                pass
        mods['app_api.py'] = getattr(app_api, 'VERSION', '-')
        try:
            import sync_merge as _sm
            mods['sync_merge.py'] = _sm.VERSION
        except ImportError:
            pass
        try:
            import gamepack as _gp
            mods['gamepack.py'] = _gp.VERSION
        except ImportError:
            pass
        pth = {'server.py': os.path.abspath(__file__)}
        for nm in ('ext_server', 'news_site', 'discord_link', 'cp_api', 'portmux', 'tunnel', 'cluster', 'webadmin', 'fg_auth', 'town_plus', 'app_api', 'sync_merge', 'websockets'):
            mo = sys.modules.get(nm)
            fl = getattr(mo, '__file__', None) if mo else None
            pth[nm + ('' if nm == 'websockets' else '.py')] = os.path.abspath(fl) if fl else ''     # 空 = 読み込まれていない
        def _fi(name, path):
            try:
                st = os.stat(path)
                return {'name': name, 'path': os.path.abspath(path), 'size': st.st_size, 'mtime': int(st.st_mtime)}
            except OSError:
                return {'name': name, 'path': os.path.abspath(path), 'size': -1, 'mtime': 0}
        data = [_fi('users.json', UF), _fi('admin.key', KF)]
        web = [_fi(f, os.path.join(D, f)) for f in ('index.html', 'addon.js', 'town_plus.js', 'pad.html', 'webadmin.html', 'playlist.json', 'mt_theme.mp3')]
        return {'mods': mods, 'stale': stale, 'py': sys.version.split()[0], 'started': int(T0), 'dir': D, 'pid': os.getpid(), 'script': os.path.abspath(__file__), 'exe': sys.executable,
                'paths': pth, 'data': data, 'web': web, 'cwd': os.getcwd(), 'web_root': D}
    if op == 'log':
        return list(LOGB)[-int(m.get('n', 200)):]
    if op == 'kick' and i:
        w = wsof(i)
        if w and LOOP:
            asyncio.run_coroutine_threadsafe(w.close(), LOOP)
        return 'ok'
    if op == 'say':
        if LOOP and str(m.get('text', '')).strip():
            asyncio.run_coroutine_threadsafe(bcast({'t': 'sysmsg', 'm': str(m['text'])[:120]}), LOOP)
        return 'ok'
    if op == 'newspush':          # 管理ツールから: 今ログイン中の全員にお知らせ一覧を送る
        if LOOP:
            asyncio.run_coroutine_threadsafe(bcast({'t': 'news', 'l': news_site.public_list(), 'live': 1}), LOOP)
        return 'ok'
    if op == 'getnews':
        return news_site.public_list()
    if op == 'stages':
        return [{'id': k, 'name': v['name'], 'author': v['author'], 'plays': v['plays']} for k, v in ST.items()]
    if op == 'delstage':
        ST.pop(str(i), None)
        json.dump(ST, open(STF, 'w', encoding='utf-8'), ensure_ascii=False)
        return 'ok'
    if op == 'clrimg' and i in U:
        U[i].pop('img', None)
        U[i].pop('useimg', None)
        save()
        return 'ok'
    if op in ('recs', 'recban', 'recdel'):
        import ext_server
        return ext_server.admin(m)
    if op == 'reload':
        loadx()
        ST.clear()
        ST.update(json.load(open(STF, encoding='utf-8')) if os.path.exists(STF) else {})
        return 'ok'
    return 'ng'


class AH(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            m = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
            r = admin_op(m) if m.get('key') == AK else 'auth'
        except Exception as e:
            r = 'err ' + str(e)
        b = json.dumps(r, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def log_message(self, *a):
        pass


class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):     # 起動した場所に関係なく、server.py と同じフォルダの画面ファイルを配る
        k['directory'] = D          # (main() の partial(directory=D) と二重にならないよう、上書きで入れる)
        super().__init__(*a, **k)

    def send_header(self, k, v):
        if str(k).lower() == 'cache-control':
            self._hc = True
        super().send_header(k, v)

    def end_headers(self):      # 画面のファイル(html/js/mp3)が古いままブラウザに残らないよう、毎回「更新があるか」確認させる
        if not getattr(self, '_hc', False):
            super().send_header('Cache-Control', 'no-cache')
        self._hc = False
        if self.path.split('?')[0] == '/servers.json':      # 3つのサーバーの一覧(ほかのサーバーの画面からも読める)
            self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    def api_status(self):
        ss = [x for x in list(S.values()) if x['id']]
        pl = sum(1 for x in ss if x.get('playing') or where(x) == 'play')
        j = {'connected': len(S), 'logged_in': len(ss), 'playing': pl, 'rooms': len(rooms),
             'uptime': int(time.time() - T0), 'discord': bool(discord_link.oauth_ready())}
        b = json.dumps(j).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(b)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        import ext_server
        if ext_server.blocked(self.path):
            self.send_error(404)
        elif 'MendakoApp' in (self.headers.get('User-Agent') or '') and self.path.split('?')[0].startswith(('/admin', '/wa/')):
            self.send_error(403)      # Androidアプリ(プレイヤー用)からは、管理画面を使えない
        elif self.path.startswith('/app/'):
            app_api.handle(self, 'GET')      # Androidアプリ用
        elif self.path.split('?')[0] == '/fg' or self.path.startswith('/fg/'):
            fg_auth.handle(self, 'GET')      # FGLOGIN(FGIDでログイン)
        elif self.path.split('?')[0].rstrip('/') == '/api/status':
            self.api_status()          # mendako CLI / トレイ用の状況(人数だけ。IDなどは出さない)
        elif self.path.startswith('/discord/callback'):
            self.oauth_cb()
        elif self.path.startswith('/google/callback'):
            self.oauth_cb()
        elif self.path.startswith('/cp/bgm'):
            self.cp_bgm()
        elif self.path.split('?')[0].lower().endswith('.py') and not self.path.startswith('/cardputer/'):
            self.send_error(404)      # サーバーのプログラムは配らない(Cardputerのアプリ cardputer/ だけ配る)
        elif self.path.startswith('/sync/file'):
            self.sync_file()
        elif self.path.split('?')[0].rstrip('/') == '/admin':
            try:
                b = open(os.path.join(D, 'webadmin.html'), 'rb').read()
            except OSError:
                return self.send_error(404)
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(b)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Referrer-Policy', 'no-referrer')      # 一度きりのリンクのトークンを外に漏らさない
            self.end_headers()
            self.wfile.write(b)
        elif self.path.split('?')[0] in ('/', '/index.html') and cluster.is_sub() and cluster.conf()['main_url'] and not cluster.conf()['standby_login']:
            self.send_response(302)      # 待機中のサブは、メインサーバーへ案内する
            self.send_header('Location', cluster.conf()['main_url'])
            self.end_headers()
        elif self.path.split('?')[0] == '/netconf':
            self.cp_out(200, {'ice': tunnel.ice_servers()})      # ブラウザの音声・中継(WebRTC)用の設定
        elif any(k in self.path for k in ('cluster', 'net.json', 'cloudflared', 'client_secret', '.pin', 'backup_', '__pycache__', 'cp.json', 'discord.json', 'fglogin.db', 'fg.json', 'users.json', 'admin.key', 'news.json', 'stages.json', 'scores.json', 'items.json', 'live_archive.json', 'assets.json', 'market.json', 'streams.json')):
            self.send_error(404)
        elif self.headers.get('Range') and self.range_get():
            pass
        else:
            super().do_GET()

    # ---------- WEB版管理画面(/wa/…) ----------
    def wa_post(self, op):
        ip = (self.headers.get('X-Real-IP') or self.client_address[0]).split(',')[0].strip()
        out = self.cp_out
        if cp_api.blocked(ip):
            return out(429, {'err': '失敗が続いたため、しばらく待ってください'})
        try:
            m = json.loads(self.rfile.read(min(int(self.headers.get('Content-Length', 0)), 65536)) or b'{}')
            assert isinstance(m, dict)
        except Exception:
            return out(400, {'err': 'リクエストが読めません'})
        if op == 'login':           # 管理者: 管理キー
            try:
                real = open(KF).read().strip()
            except OSError:
                real = ''
            if not real or not hmac.compare_digest(real, str(m.get('key', ''))):
                cp_api.fail(ip)
                return out(403, {'err': '管理キーが違います'})
            return out(200, {'sess': webadmin.new_session('admin'), 'role': 'admin'})
        if op == 'tlogin':          # テストユーザー: ゲームから開いた一度きりのリンク
            v = webadmin.use_token(m.get('t', ''))
            if not v or not U.get(v[1], {}).get('tester') or U[v[1]].get('ban'):
                cp_api.fail(ip)
                return out(403, {'err': 'リンクの期限が切れました。ゲームからもう一度開いてください'})
            return out(200, {'sess': webadmin.new_session('tester', v[1]), 'role': 'tester', 'user': v[1]})
        ses = webadmin.get(m.get('sess', ''))
        if not ses:
            return out(401, {'err': 'ログインし直してください'})
        role, uid = ses
        if role == 'tester' and not U.get(uid, {}).get('tester'):      # テスター権限を外されたら、すぐ使えなくなる
            return out(403, {'err': 'テストユーザーではなくなりました'})
        if op == 'me':
            return out(200, {'role': role, 'user': uid})
        if op != 'op':
            return out(404, {'err': 'そのAPIはありません'})
        real = str(m.get('op', ''))
        if not webadmin.allowed(role, real):
            return out(403, {'err': 'この操作はできません(閲覧のみの権限です)' if role == 'tester' else 'この操作はできません'})
        mm = {k: v for k, v in m.items() if k not in ('sess', 'op')}
        mm['op'] = real
        try:
            r = admin_op(mm)
        except Exception as e:
            return out(500, {'err': 'サーバーエラー: %s' % e})
        if isinstance(r, str) and r != 'ok':
            return out(400, {'err': r})
        return out(200, {'r': r})

    # ---------- メイン/サブの同期(/sync/…) ----------
    def _sync_auth(self):
        ip = (self.headers.get('X-Real-IP') or self.client_address[0]).split(',')[0].strip()
        if cp_api.blocked(ip):
            self.cp_out(429, {'err': '失敗が続いたため、しばらく待ってください'})
            return None
        if cluster.conf()['role'] != 'main':
            self.cp_out(409, {'err': 'このサーバーはメインではありません'})
            return None
        if not cluster.check_key(self.headers.get('X-Sync-Key', '')):
            cp_api.fail(ip)
            self.cp_out(403, {'err': '同期キーが違います'})
            return None
        return ip

    def sync_manifest(self):
        ip = self._sync_auth()
        if ip is None:
            return
        try:
            m = json.loads(self.rfile.read(min(int(self.headers.get('Content-Length', 0)), 65536)) or b'{}')
        except Exception:
            m = {}
        cluster.note_peer(str(m.get('name', ''))[:30], ip, str(m.get('role', ''))[:8], str(m.get('ver', ''))[:16])
        self.cp_out(200, {'files': cluster.manifest(cluster.conf()['sync_rec']), 'now': int(time.time())})

    def sync_file(self):
        import urllib.parse
        ip = self._sync_auth()
        if ip is None:
            return
        rel = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get('name', [''])[0]
        p = cluster.safe_path(rel, cluster.conf()['sync_rec'])
        if not p:
            return self.cp_out(404, {'err': 'そのファイルは同期できません'})
        self.send_response(200)
        self.send_header('Content-Type', 'application/octet-stream')
        self.send_header('Content-Length', str(os.path.getsize(p)))
        self.end_headers()
        with open(p, 'rb') as f:
            while True:
                ch = f.read(1 << 18)
                if not ch:
                    break
                self.wfile.write(ch)

    # ---------- Cardputer ADV 用API(/cp/…) ----------
    def cp_out(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def cp_bgm(self):
        import urllib.parse
        a = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        try:
            p, err = cp_api.bgm_wav(a.get('n', ['0'])[0], a.get('sec', ['10'])[0], a.get('rate', ['8000'])[0])
        except ValueError:
            p, err = None, '指定が違います'
        if not p:
            return self.cp_out(501, {'err': err})
        n = os.path.getsize(p)
        self.send_response(200)
        self.send_header('Content-Type', 'audio/wav')
        self.send_header('Content-Length', str(n))
        self.end_headers()
        with open(p, 'rb') as f:
            self.wfile.write(f.read())

    def cp_post(self, op):
        ip = (self.headers.get('X-Real-IP') or self.client_address[0]).split(',')[0].strip()
        out = self.cp_out
        if cp_api.blocked(ip):
            return out(429, {'err': '失敗が続いたため、しばらく待ってください'})
        try:
            n = int(self.headers.get('Content-Length', 0))
            m = json.loads(self.rfile.read(min(n, 65536)) or b'{}')
            assert isinstance(m, dict)
        except Exception:
            return out(400, {'err': 'リクエストが読めません'})
        ver = str(self.headers.get('X-Cp-Ver', ''))[:16]
        if op == 'ping':
            return out(200, {'ok': 1, 'v': VERSION})
        if op == 'pair':
            k = cp_api.pair(m.get('code', ''), m.get('name', ''), ver)
            if not k:
                cp_api.fail(ip)
                return out(403, {'err': 'ペアリングコードが違うか、期限切れです'})
            print('Cardputer paired')
            return out(200, {'key': k})
        # ---- プレイヤー(ゲームのアカウント) ----
        if op in ('login', 'codelogin'):
            if op == 'login':
                i = str(m.get('id', '')).strip()
                ok = i in U and U[i]['pw'] == H(str(m.get('pw', '')))
            else:
                i = cp_api.use_code(m.get('code', ''))
                ok = bool(i) and i in U
            if not ok:
                cp_api.fail(ip)
                return out(403, {'err': 'IDまたはパスワード(コード)が違います'})
            if U[i].get('ban'):
                return out(403, {'err': 'このアカウントは利用停止中です'})
            print('login(cardputer)', i)
            r = admin_op({'op': 'userinfo', 'id': i})
            return out(200, {'tok': cp_api.issue(i), 'user': r})
        if op in ('score', 'stars', 'me'):
            i = cp_api.who(m.get('tok'))
            if not i or i not in U or U[i].get('ban'):
                return out(401, {'err': 'ログインし直してください'})
            if op == 'me':
                return out(200, {'user': admin_op({'op': 'userinfo', 'id': i})})
            if op == 'stars':
                n = max(0, min(100, int(m.get('n', 0) or 0)))
                if n:
                    U[i]['stars'] = U[i].get('stars', 0) + n
                    save()
                return out(200, {'ok': 1, 'stars': U[i].get('stars', 0)})
            try:
                stg, t = int(m.get('stage')), float(m.get('time'))
            except (TypeError, ValueError):
                return out(400, {'err': '記録が読めません'})
            if not (0 <= stg <= 119) or t < cp_api.min_time(stg) or t > 36000:
                print('cardputer: 不正な記録を拒否', i, stg, t)
                return out(400, {'err': '記録が受け付けられません'})
            if LOOP:
                try:
                    asyncio.run_coroutine_threadsafe(rec(i, stg, t), LOOP).result(5)
                except Exception as e:
                    return out(500, {'err': '保存できませんでした: %s' % e})
            return out(200, {'ok': 1})
        # ---- 管理(端末キーが必要) ----
        if op == 'admin':
            if not cp_api.check_key(m.get('key', ''), ver):
                cp_api.fail(ip)
                return out(403, {'err': '端末キーが違います。ペアリングし直してください'})
            real = str(m.get('op', ''))
            if real not in ('status', 'users', 'ban', 'kick', 'say', 'sayto', 'version', 'log', 'events', 'recs', 'recban', 'recdel', 'userinfo', 'stagesum', 'stage', 'getnews'):
                return out(400, {'err': 'この操作はできません'})
            mm = {k: v for k, v in m.items() if k not in ('key', 'op')}
            mm['op'] = real
            try:
                r = admin_op(mm)
            except Exception as e:
                return out(500, {'err': 'サーバーエラー: %s' % e})
            if isinstance(r, str) and r not in ('ok',):
                return out(400, {'err': r})
            return out(200, {'r': r})
        return out(404, {'err': 'そのAPIはありません'})

    def oauth_cb(self):
        import urllib.parse
        a = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)

        def page(msg, ok=False, loc=None):
            b = ('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
                 '<body style="background:#10243a;color:#fff6ee;font-family:sans-serif;text-align:center;padding:12vh 16px">'
                 '<h2>%s</h2><p>%s</p><p><a style="color:#9fe3ff" href="/">ゲームへもどる</a></p>' % ('🐙 アカウント連携', msg)).encode()
            self.send_response(302 if loc else 200)
            if loc:
                self.send_header('Location', loc)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(b)))
            self.end_headers()
            self.wfile.write(b)
        if a.get('error') or not a.get('code') or not a.get('state'):
            return page('認証がキャンセルされました。')
        r = discord_link.finish(a['code'][0], a['state'][0])
        if not r['ok']:
            return page(r['err'])
        did, key = r['dc']['id'], ('gg' if r.get('prov') == 'google' else 'dc')
        nm = 'Google' if key == 'gg' else 'Discord'
        owner = next((k for k, v in U.items() if v.get(key, {}).get('id') == did), None)
        if r['mode'] == 'link':
            u = r['user']
            if owner and owner != u:
                return page('この%sは別のアカウント(%s)にすでに連携されています。' % (nm, owner))
            if u in U:
                U[u][key] = r['dc']
                save()
                return page('%sと連携しました。ゲームにもどります…' % nm, True, '/?dl=' + discord_link.login_token(u, {'r': 'link', 'p': key}))
            return page('アカウントが見つかりません。もう一度ログインしてください。')
        x, res = r.get('x', {}), 'login'      # login=いつものログイン / new=はじめて(新規登録) / exists=登録しようとしたが登録済み
        if not owner:                      # はじめてのDiscord/Googleログイン: 新規登録(アカウントを自動で作る)
            res = 'new'
            base = re.sub(r'[<>&"\'`\s]', '', r['dc']['name'])[:12] or nm.lower()
            owner, n = base, 1
            while owner in U:
                n += 1
                owner = base[:12 - len(str(n))] + str(n)
            try:
                ty = int(x.get('type', 0)) % 5
            except (TypeError, ValueError):
                ty = 0
            U[owner] = {'pw': H(secrets.token_hex(8)), 'type': ty, 'icon': (str(x.get('icon', '🐙')) or '🐙')[:4], key: r['dc']}
            save()
        if not dc_login_ok(owner):
            return page('このアカウントは利用停止中です。')
        if res == 'login' and x.get('intent') == 'reg':
            res = 'exists'
        page('ログインします…', True, '/?dl=' + discord_link.login_token(owner, {'r': res, 'p': key}))

    def range_get(self):  # iPhoneなどで動画を再生するには Range 対応が必要
        import re as _re, mimetypes
        p = self.translate_path(self.path.split('?')[0])
        mo = _re.match(r'bytes=(\d*)-(\d*)$', self.headers.get('Range', '').strip())
        if not os.path.isfile(p) or not mo or not (mo.group(1) or mo.group(2)):
            return False
        n = os.path.getsize(p)
        if mo.group(1):
            a, b = int(mo.group(1)), int(mo.group(2) or n - 1)
        else:
            a, b = max(0, n - int(mo.group(2))), n - 1
        b = min(b, n - 1)
        if a > b:
            self.send_response(416)
            self.send_header('Content-Range', 'bytes */%d' % n)
            self.end_headers()
            return True
        self.send_response(206)
        self.send_header('Content-Type', mimetypes.guess_type(p)[0] or 'application/octet-stream')
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Range', 'bytes %d-%d/%d' % (a, b, n))
        self.send_header('Content-Length', str(b - a + 1))
        self.end_headers()
        try:
            with open(p, 'rb') as f:
                f.seek(a)
                left = b - a + 1
                while left > 0:
                    ch = f.read(min(1 << 20, left))
                    if not ch:
                        break
                    self.wfile.write(ch)
                    left -= len(ch)
        except (BrokenPipeError, ConnectionResetError):
            pass
        return True

    def do_POST(self):
        import urllib.parse, ext_server
        q = urllib.parse.urlparse(self.path)
        if 'MendakoApp' in (self.headers.get('User-Agent') or '') and q.path.startswith(('/admin', '/wa/')):
            self.send_response(403)      # Androidアプリ(プレイヤー用)からは、管理操作できない
            self.end_headers()
            return
        if q.path.startswith('/app/'):
            return app_api.handle(self, 'POST')
        if q.path.startswith('/fg/'):
            return fg_auth.handle(self, 'POST')
        if q.path.startswith('/cp/'):
            return self.cp_post(q.path[4:].strip('/'))
        if q.path == '/sync/manifest':
            return self.sync_manifest()
        if q.path.startswith('/wa/'):
            return self.wa_post(q.path[4:].strip('/'))
        a = urllib.parse.parse_qs(q.query)
        try:
            n = int(self.headers.get('Content-Length', 0))
            ok = q.path == '/rec_up' and n <= 80 * 1024 * 1024 and ext_server.upload(a.get('tok', [''])[0], a.get('title', [''])[0], self.rfile.read(n))
        except Exception:
            ok = False
        self.send_response(200 if ok else 400)
        self.end_headers()

    def log_message(self, *a):
        pass


DL = {}


def reload_data():
    """同期でファイルが新しくなったとき、メモリの中のデータも読み直す(イベントループの中で呼ぶ)"""
    def rd(p):
        try:
            with open(p, encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            return None
    n = 0
    for var, p in ((U, UF), (B, SF), (ST, STF), (CI, CIF), (AST, AF), (MK, MF), (STM, SMF)):
        d = rd(p)
        if isinstance(d, dict):
            var.clear()
            var.update(d)
            n += 1
    d = rd(SRF)
    if isinstance(d, list):
        SR[:] = d
    try:
        import ext_server
        d = rd(ext_server.RF)
        if isinstance(d, list):
            ext_server.RECS[:] = d
    except Exception:
        pass
    print('同期したデータを読み込みました(%d種類)' % n)


def _tunnel_hook():
    def on_url(url):
        c, nc = discord_link.cfg(), tunnel.net_conf()
        if not c['public_url'] or c['public_url'] == nc['auto_url']:      # 自分で決めた公開URLは書き換えない
            c['public_url'] = url
            discord_link.save_cfg(c)
        nc['auto_url'] = url
        tunnel.save_net(nc)
        print('外から入るURL:', url)
    tunnel.T.on_url = on_url


DEFAULT_PORTS = {'game': 24680, 'inner': 24681, 'ws': 24682, 'admin': 24683}     # めったに ほかのアプリと かさならない 番号
PORTS_F = os.path.join(D, 'ports.json')       # {"mode":"fixed"|"auto", "game":24680, "inner":24681, "ws":24682, "admin":24683}
_PORTS = [None, 'fixed']


def _port_free(p):
    import socket
    for host in ('127.0.0.1', '0.0.0.0'):
        so = socket.socket()
        try:
            so.bind((host, p))
        except OSError:
            return False
        finally:
            so.close()
    return True


def _ports():
    """(ゲーム, 内部HTTP, 通信, 管理)のポート番号。
    優先: 環境変数(MENDAKO_PORT など) > ports.json > 初期値。mode が "auto" なら、使われていない番号を自動で探す"""
    if _PORTS[0]:
        return _PORTS[0]
    try:
        with open(PORTS_F, encoding='utf-8') as fh:
            cfg = json.load(fh)
        assert isinstance(cfg, dict)
    except Exception:
        cfg = {}
    mode = 'auto' if str(cfg.get('mode', 'fixed')).lower() == 'auto' else 'fixed'
    out, used = [], set()
    for k, env in (('game', 'MENDAKO_PORT'), ('inner', 'MENDAKO_HTTP_INNER'), ('ws', 'MENDAKO_WS'), ('admin', 'MENDAKO_ADMIN')):
        try:
            p = int(os.environ.get(env) or cfg.get(k) or DEFAULT_PORTS[k])
        except (TypeError, ValueError):
            p = DEFAULT_PORTS[k]
        if not (1 <= p <= 65535):
            p = DEFAULT_PORTS[k]
        if mode == 'auto' and not os.environ.get(env):
            for _ in range(300):
                if p not in used and _port_free(p):
                    break
                p += 1
        out.append(p)
        used.add(p)
    _PORTS[0], _PORTS[1] = tuple(out), mode
    return _PORTS[0]


def servers_conf():
    """servers.json: 「メンメン」「たぬたぬ」「SKP」の3つのサーバー(このサーバーは self)"""
    base = {'self': 'menmen', 'servers': [{'id': 'menmen', 'name': 'メンメン', 'url': ''}, {'id': 'tanu', 'name': 'たぬたぬ', 'url': ''}, {'id': 'skp', 'name': 'SKP', 'url': ''}]}
    try:
        with open(os.path.join(D, 'servers.json'), encoding='utf-8') as fh:
            c = json.load(fh)
        if isinstance(c, dict) and isinstance(c.get('servers'), list):
            base = c
    except Exception:
        pass
    return base


def _lan_ip():
    import socket
    try:
        so = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        so.connect(('8.8.8.8', 80))
        ip = so.getsockname()[0]
        so.close()
        return ip
    except Exception:
        return '127.0.0.1'


async def main():
    global LOOP
    LOOP = asyncio.get_running_loop()
    sys.stdout = Tee(sys.stdout)
    wait = float(os.environ.pop('MENDAKO_START_DELAY', '0') or 0)     # 自分で再起動したとき、古い方が終わるのを待つ
    if wait:
        print('再起動しています…')
        await asyncio.sleep(wait)
    PORT, HTTP_IN, WSP, ADM = _ports()
    print('ポート: ゲーム %d / 内部HTTP %d / 通信 %d / 管理 %d   (%s。変えるには ports.json)' % (PORT, HTTP_IN, WSP, ADM, '自動で空き番号を探しました' if _PORTS[1] == 'auto' else '固定'))
    try:        # 管理ツールなどが「いま使っている番号」を読めるように
        with open(os.path.join(D, 'ports_used.json'), 'w', encoding='utf-8') as fh:
            json.dump({'game': PORT, 'inner': HTTP_IN, 'ws': WSP, 'admin': ADM, 'mode': _PORTS[1], 'pid': os.getpid(), 'started': int(T0)}, fh)
    except OSError as e:
        print('ports_used.json を書けません', e)
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', ADM), AH).serve_forever, daemon=True).start()
    # 内部のHTTPサーバー(外には出さない)と、窓口(HTTPもWebSocketも同じポートで受ける)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', HTTP_IN), functools.partial(Q, directory=D))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    await portmux.start(PORT, HTTP_IN, WSP)
    if tunnel.net_conf()['tunnel']:
        _tunnel_hook()
        tunnel.T.start(PORT)
    threading.Thread(target=cluster.loop, kwargs={'on_data': lambda: LOOP.call_soon_threadsafe(reload_data)}, daemon=True).start()
    ip = _lan_ip()
    pu = discord_link.cfg()['public_url']
    print(f'ゲーム: http://{ip}:{PORT}   (同じWi-Fi内)' + (f'   外から: {pu}' if pu else ''))
    print('外のネットから入れるようにするには: 管理ツール「外から入る」タブ(Cloudflare Tunnel。Tailscale は不要)')
    print('管理ツール用の鍵:', KF, ' (管理ツールは、この鍵と同じフォルダで使ってください)')
    async with websockets.serve(h, os.environ.get('MENDAKO_BIND', '0.0.0.0'), WSP):   # アプリの「オフラインモード」では 127.0.0.1 だけ(外から入れない)
        await asyncio.Future()


if __name__ == '__main__':
    asyncio.run(main())
