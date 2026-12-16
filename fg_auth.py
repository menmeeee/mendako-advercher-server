"""FGLOGIN(FGIDでログインできる認証サービス)を、ゲームのサーバーに組み込んだもの(server.py / admin_tool.py / webadmin.py が使います)
 ・ゲームと同じポートの /fg/ で動きます(別のサーバーを立てる必要はありません)
     /fg/            : FGIDの作成・ログイン、自分のサイトの登録(client_id発行)
     /fg/authorize   : ログイン許可の画面(他のサイトのボタンから開かれる)
     /fg/sdk.js      : 他のサイトに貼る「FGIDでログイン」ボタン
 ・ゲーム自身も、client_id=mendako のサイトとして「FGIDでログイン」ができます
 ・設定は 管理ツールの「FGLOGIN」タブ / WEB管理画面の「FGLOGIN」タブから(fg.json / fglogin.db は HTTPでは配信されません)
データ: fglogin.db(FGID・登録サイト・ログイン用トークン) と fg.json(設定)。
"""
VERSION = 'update35'
import json, os, re, secrets, hashlib, sqlite3, time
from http.cookies import SimpleCookie
from urllib.parse import urlparse, parse_qs, quote

D = os.path.dirname(os.path.abspath(__file__))
DB = os.path.join(D, 'fglogin.db')
CF = os.path.join(D, 'fg.json')
GAME = 'mendako'                       # このゲーム自身の client_id
SESSION_SEC = 30 * 86400
ACCESS_SEC = 7 * 86400
LINK_SEC = 600                         # 管理者が作る「ログインURL」の有効期間(1回だけ使える)
DEFAULT = {'enabled': True, 'game_login': True, 'base_url': ''}
THEME_NAMES = ['auto', 'light', 'dark', 'sakura', 'ocean', 'forest', 'mendako', 'neon']


# ---------- 設定(fg.json) ----------
def conf():
    try:
        with open(CF, encoding='utf-8') as f:
            c = json.load(f)
    except Exception:
        c = {}
    out = dict(DEFAULT)
    for k, v in c.items():
        if k in DEFAULT and isinstance(v, type(DEFAULT[k])):
            out[k] = v
    out['base_url'] = out['base_url'].strip().rstrip('/')
    return out


def save_conf(c):
    tmp = CF + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump({k: c[k] for k in DEFAULT if k in c}, f, ensure_ascii=False, indent=1)
    os.replace(tmp, CF)


# ---------- データベース ----------
def db():
    c = sqlite3.connect(DB, timeout=10)
    c.row_factory = sqlite3.Row
    return c


def init():
    c = db()
    c.executescript('''
    create table if not exists users(fgid text primary key, name text, salt text, hash text, created real);
    create table if not exists tokens(token text primary key, fgid text, kind text, client_id text, exp real);
    create table if not exists apps(client_id text primary key, name text, origins text, owner text, design text);
    ''')
    c.execute("insert or ignore into apps(client_id,name,origins,owner,design) values(?,?,?,?,?)",
              (GAME, 'メンダコアドベンチャー', '', 'system', '{}'))
    c.execute('delete from tokens where exp<?', (time.time(),))
    c.commit()
    c.close()


def clean_design(d):
    d = d if isinstance(d, dict) else {}
    out = {}
    if d.get('theme') in THEME_NAMES:
        out['theme'] = d['theme']
    if re.fullmatch(r'#[0-9a-fA-F]{6}', str(d.get('accent', ''))):
        out['accent'] = d['accent']
    try:
        out['radius'] = max(0, min(30, int(d.get('radius'))))
    except (TypeError, ValueError):
        pass
    logo = str(d.get('logo', '')).strip()
    if re.fullmatch(r'https://[^\s"<>\']{1,300}', logo) or (0 < len(logo) <= 8 and not re.search(r'[<>"\']', logo)):
        out['logo'] = logo
    title = str(d.get('title', '')).strip()[:30]
    if title:
        out['title'] = title
    return out


def hp(pw, salt):
    return hashlib.pbkdf2_hmac('sha256', pw.encode(), bytes.fromhex(salt), 200000).hex()


def new_token(fgid, kind, client_id='', sec=SESSION_SEC):
    t = secrets.token_urlsafe(32)
    c = db()
    c.execute('insert into tokens values(?,?,?,?,?)', (t, fgid, kind, client_id, time.time() + sec))
    c.commit()
    c.close()
    return t


def token_user(t, kind, client_id=None, consume=False):
    if not t:
        return None
    c = db()
    q, a = ('select u.fgid,u.name from tokens k join users u on u.fgid=k.fgid where k.token=? and k.kind=? and k.exp>?', [str(t), kind, time.time()])
    if client_id is not None:
        q += ' and k.client_id=?'
        a.append(client_id)
    r = c.execute(q, a).fetchone()
    if r and consume:
        c.execute('delete from tokens where token=?', (str(t),))
        c.commit()
    c.close()
    return dict(r) if r else None


def use_access(tok):
    """ゲームが受け取ったFGIDのトークンを確認する(1回だけ使える)。合えば {'fgid','name'}"""
    return token_user(tok, 'access', GAME, True)


def use_link(tok):
    """管理者が作った「ログインURL」のトークンを確認する(1回だけ使える)"""
    return token_user(tok, 'link', GAME, True)


def origin_ok(row, origin, h):
    """登録済みのオリジン。ゲーム自身(system)は、このサーバーのどのアドレスからでも許可"""
    origin = str(origin or '')
    if origin and origin in [o for o in row['origins'].split(',') if o]:
        return True
    if row['owner'] == 'system':
        host = (h.headers.get('Host') or '').lower()
        m = re.fullmatch(r'https?://([^/]+)', origin.lower())
        return bool(m and host and m.group(1) == host)
    return False


HITS = {}


def too_many(h):
    """ログイン/作成の総当たり対策: 同じIPから1分に15回まで"""
    ip = (h.headers.get('X-Real-IP') or h.headers.get('X-Forwarded-For') or h.client_address[0]).split(',')[0].strip()
    now = time.time()
    l = [t for t in HITS.get(ip, []) if now - t < 60]
    l.append(now)
    HITS[ip] = l
    if len(HITS) > 2000:
        for k in [k for k, v in HITS.items() if not v or now - v[-1] > 60]:
            HITS.pop(k, None)
    return len(l) > 15


def proto(h):
    return h.headers.get('X-Forwarded-Proto', 'http').split(',')[0].strip()


# ---------- 管理者の操作(server.py の admin_op から呼ばれる) ----------
def _rows(sql, a=()):
    c = db()
    try:
        return [dict(r) for r in c.execute(sql, a).fetchall()]
    finally:
        c.close()


def urls(base, cid, origin='', design=None):
    """ログインに使うURLと、サイトに貼る埋め込みコードを作る"""
    base = base.rstrip('/')
    app = (_rows('select * from apps where client_id=?', (cid,)) or [None])[0]
    if not app:
        return None
    d = dict(clean_design(json.loads(app['design'] or '{}')), **clean_design(design))
    origin = origin.strip().rstrip('/') or (app['origins'].split(',')[0] if app['origins'] else base)
    qs = 'client_id=%s&origin=%s' % (quote(cid), quote(origin, safe=''))
    for k in ('theme', 'accent', 'radius', 'logo', 'title'):
        if d.get(k) not in (None, ''):
            qs += '&%s=%s' % (k, quote(str(d[k]), safe=''))
    opt = ''.join(", %s:%s" % (k, json.dumps(d[k], ensure_ascii=False)) for k in ('theme', 'accent', 'radius', 'logo', 'title') if d.get(k) not in (None, ''))
    snippet = ('<script src="%s/fg/sdk.js"></script>\n<div data-fglogin-button></div>\n<script>\n'
               'FGLOGIN.init({clientId:%s%s,\n  button:{style:\'filled\', shape:\'pill\', size:\'md\', label:\'FGIDでログイン\'},\n'
               '  onLogin:function(u){ console.log(u.fgid, u.name); /* トークン: FGLOGIN.getToken() を自分のサーバーで /fg/api/userinfo?token=… に渡すと本人確認できます */ }});\n</script>'
               % (base, json.dumps(cid), opt))
    return {'login_url': '%s/fg/authorize?%s' % (base, qs), 'sdk_url': '%s/fg/sdk.js' % base, 'home_url': '%s/fg/' % base,
            'userinfo_url': '%s/fg/api/userinfo?token=ACCESS_TOKEN' % base, 'snippet': snippet, 'origin': origin,
            'game_url': base + '/' if cid == GAME else ''}


def admin(m, base):
    """管理操作。結果(辞書/リスト)か、エラー文(文字列)を返す。base は外から見えるサーバーのURL"""
    op = m.get('op')
    init()
    if op == 'fg_status':
        c = conf()
        return {'conf': c, 'base': c['base_url'] or base, 'users': _rows('select count(*) n from users')[0]['n'],
                'apps': _rows('select count(*) n from apps')[0]['n'], 'game': GAME}
    if op == 'fg_conf':
        c = conf()
        for k in ('enabled', 'game_login'):
            if k in m:
                c[k] = bool(m[k])
        if 'base_url' in m:
            u = str(m['base_url']).strip().rstrip('/')
            if u and not re.fullmatch(r'https?://[A-Za-z0-9.\-:]+(/[A-Za-z0-9._~\-/]*)?', u):
                return 'URLの形式が違います(例 https://example.com)'
            c['base_url'] = u
        save_conf(c)
        return dict(c, base=c['base_url'] or base)
    if op == 'fg_users':
        return _rows('select fgid,name,created from users order by created desc')
    if op == 'fg_user_add':
        fg, nm, pw = str(m.get('fgid', '')), str(m.get('name', '')), str(m.get('pw', ''))
        if not re.fullmatch(r'[A-Za-z0-9_]{3,20}', fg):
            return 'FGIDは英数字と_で3〜20文字にしてください'
        if len(pw) < 6:
            return 'パスワードは6文字以上にしてください'
        c = db()
        try:
            if c.execute('select 1 from users where fgid=?', (fg.lower(),)).fetchone():
                return 'このFGIDは使われています'
            salt = secrets.token_hex(16)
            c.execute('insert into users values(?,?,?,?,?)', (fg.lower(), (nm or fg)[:30], salt, hp(pw, salt), time.time()))
            c.commit()
        finally:
            c.close()
        return 'ok'
    if op in ('fg_user_pw', 'fg_user_del', 'fg_userlink'):
        fg = str(m.get('fgid', '')).lower()
        c = db()
        try:
            if not c.execute('select 1 from users where fgid=?', (fg,)).fetchone():
                return 'そのFGIDは見つかりません'
            if op == 'fg_user_pw':
                pw = str(m.get('pw', ''))
                if len(pw) < 6:
                    return 'パスワードは6文字以上にしてください'
                salt = secrets.token_hex(16)
                c.execute('update users set salt=?,hash=? where fgid=?', (salt, hp(pw, salt), fg))
                c.execute("delete from tokens where fgid=? and kind in ('session','access','link')", (fg,))   # 古いログインは無効に
                c.commit()
                return 'ok'
            if op == 'fg_user_del':
                c.execute('delete from users where fgid=?', (fg,))
                c.execute('delete from tokens where fgid=?', (fg,))
                c.commit()
                return 'ok'
        finally:
            c.close()
        t = new_token(fg, 'link', GAME, LINK_SEC)      # fg_userlink: ゲームに直接ログインできる、10分・1回だけのURL
        b = conf()['base_url'] or base
        return {'url': '%s/?fgl=%s' % (b.rstrip('/'), t), 'minutes': LINK_SEC // 60}
    if op == 'fg_apps':
        return [dict(r, design=json.loads(r['design'] or '{}')) for r in _rows('select client_id,name,origins,owner,design from apps order by owner,name')]
    if op == 'fg_app_save':
        name, origins = str(m.get('name', '')).strip(), str(m.get('origins', '')).replace(' ', '')
        cid = str(m.get('client_id', '')).strip()
        if not name:
            return 'サイト名を入力してください'
        if origins and not re.fullmatch(r'https?://[^,/\s]+(,https?://[^,/\s]+)*', origins):
            return 'オリジンは https://example.com 形式(カンマで複数)にしてください'
        design = json.dumps(clean_design(m.get('design')), ensure_ascii=False)
        c = db()
        try:
            if cid:
                r = c.execute('select owner from apps where client_id=?', (cid,)).fetchone()
                if not r:
                    return 'そのclient_idは見つかりません'
                if r['owner'] != 'system' and not origins:
                    return 'オリジンを入力してください'
                c.execute('update apps set name=?,origins=?,design=? where client_id=?', (name, origins, design, cid))
            else:
                if not origins:
                    return 'オリジンを入力してください'
                cid = 'fg_' + secrets.token_hex(8)
                c.execute('insert into apps values(?,?,?,?,?)', (cid, name, origins, 'admin', design))
            c.commit()
        finally:
            c.close()
        return {'client_id': cid}
    if op == 'fg_app_del':
        cid = str(m.get('client_id', ''))
        if cid == GAME:
            return 'ゲーム自身は削除できません'
        c = db()
        try:
            c.execute('delete from apps where client_id=?', (cid,))
            c.execute('delete from tokens where client_id=?', (cid,))
            c.commit()
        finally:
            c.close()
        return 'ok'
    if op == 'fg_urls':
        r = urls(conf()['base_url'] or base, str(m.get('client_id', '')), str(m.get('origin', '')), m.get('design'))
        return r or 'そのclient_idは見つかりません'
    return 'ng'


# ---------- HTTP(/fg/…)。ゲームのサーバーの Q から呼ばれる ----------
def _out(h, code, body, ct='application/json; charset=utf-8', headers=None):
    if isinstance(body, (dict, list)):
        body = json.dumps(body, ensure_ascii=False)
    if isinstance(body, str):
        body = body.encode()
    h.send_response(code)
    h.send_header('Content-Type', ct)
    h.send_header('Content-Length', str(len(body)))
    h.send_header('Cache-Control', 'no-store')
    h.send_header('Referrer-Policy', 'no-referrer')
    for k, v in (headers or {}).items():
        h.send_header(k, v)
    h.end_headers()
    if h.command != 'HEAD':
        h.wfile.write(body)


def _session(h):
    c = SimpleCookie(h.headers.get('Cookie', ''))
    return token_user(c['fg_session'].value if 'fg_session' in c else None, 'session')


def _login_ok(h, fgid):
    t = new_token(fgid, 'session')
    c = db()
    nm = c.execute('select name from users where fgid=?', (fgid,)).fetchone()['name']
    c.close()
    _out(h, 200, {'ok': 1, 'token': t, 'user': {'fgid': fgid, 'name': nm}},
         headers={'Set-Cookie': 'fg_session=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=%d' % (t, SESSION_SEC) + ('; Secure' if proto(h) == 'https' else '')})


def handle(h, method):
    """/fg/ 以下のリクエストを処理する。h は http.server のハンドラ"""
    init()
    u = urlparse(h.path)
    p = u.path[3:] or '/'                    # '/fg/api/me' → '/api/me'
    if not conf()['enabled']:
        return _out(h, 404, {'error': 'FGLOGINは停止中です'})
    if method == 'GET':
        return _get(h, p, {k: v[0] for k, v in parse_qs(u.query).items()})
    return _post(h, p)


def _get(h, p, q):
    if p in ('/', ''):
        return _out(h, 200, HOME, 'text/html; charset=utf-8')
    if p == '/authorize':
        return _out(h, 200, AUTHZ, 'text/html; charset=utf-8')
    if p == '/sdk.js':
        return _out(h, 200, SDK, 'application/javascript; charset=utf-8')
    if p == '/api/me':
        return _out(h, 200, {'user': _session(h)})
    if p == '/api/apps':
        me = _session(h)
        if not me:
            return _out(h, 401, {'error': 'ログインが必要です'})
        rows = _rows('select client_id,name,origins,design from apps where owner=?', (me['fgid'],))
        return _out(h, 200, {'apps': [dict(r, design=json.loads(r['design'] or '{}')) for r in rows]})
    if p == '/api/app':
        r = (_rows('select * from apps where client_id=?', (q.get('client_id', ''),)) or [None])[0]
        if not r:
            return _out(h, 404, {'error': '未登録のclient_idです'})
        if not origin_ok(r, q.get('origin'), h):
            return _out(h, 403, {'error': 'このオリジンは許可されていません'})
        return _out(h, 200, {'name': r['name'], 'design': json.loads(r['design'] or '{}')})
    if p == '/api/userinfo':                 # サイト側が呼ぶ: トークン→ユーザー情報
        user = token_user(q.get('token'), 'access')
        hd = {'Access-Control-Allow-Origin': '*'}
        if not user:
            return _out(h, 401, {'error': 'invalid token'}, headers=hd)
        return _out(h, 200, user, headers=hd)
    _out(h, 404, {'error': 'not found'})


def _post(h, p):
    try:
        d = json.loads(h.rfile.read(min(int(h.headers.get('Content-Length', 0)), 65536)) or b'{}')
        assert isinstance(d, dict)
    except Exception:
        return _out(h, 400, {'error': 'bad json'})
    if p in ('/api/register', '/api/login') and too_many(h):
        return _out(h, 429, {'error': '試行が多すぎます。1分ほど待ってからもう一度どうぞ'})
    c = db()
    try:
        if p == '/api/register':
            fg, name, pw = str(d.get('fgid', '')), str(d.get('name', '') or d.get('fgid', '')), str(d.get('password', ''))
            if not re.fullmatch(r'[A-Za-z0-9_]{3,20}', fg):
                return _out(h, 200, {'error': 'FGIDは英数字と_で3〜20文字にしてください'})
            if len(pw) < 6:
                return _out(h, 200, {'error': 'パスワードは6文字以上にしてください'})
            if c.execute('select 1 from users where fgid=?', (fg.lower(),)).fetchone():
                return _out(h, 200, {'error': 'このFGIDは使われています'})
            salt = secrets.token_hex(16)
            c.execute('insert into users values(?,?,?,?,?)', (fg.lower(), name[:30], salt, hp(pw, salt), time.time()))
            c.commit()
            return _login_ok(h, fg.lower())
        if p == '/api/login':
            r = c.execute('select * from users where fgid=?', (str(d.get('fgid', '')).lower(),)).fetchone()
            if not r or not secrets.compare_digest(r['hash'], hp(str(d.get('password', '')), r['salt'])):
                return _out(h, 200, {'error': 'FGIDまたはパスワードが違います'})
            return _login_ok(h, r['fgid'])
        if p == '/api/logout':
            ck = SimpleCookie(h.headers.get('Cookie', ''))
            tk = d.get('session') or (ck['fg_session'].value if 'fg_session' in ck else None)
            if tk:
                c.execute("delete from tokens where token=? and kind='session'", (str(tk),))
                c.commit()
            return _out(h, 200, {'ok': 1}, headers={'Set-Cookie': 'fg_session=; Path=/; Max-Age=0'})
        if p == '/api/sessions':             # 保存済みトークンのうち有効なアカウントを返す
            users = []
            for t in (d.get('tokens') or [])[:10]:
                us = token_user(t, 'session')
                if us:
                    users.append(dict(us, token=t))
            return _out(h, 200, {'users': users})
        if p == '/api/authorize':
            us = token_user(d.get('session'), 'session') or _session(h)
            if not us:
                return _out(h, 401, {'error': 'ログインが必要です'})
            r = c.execute('select * from apps where client_id=?', (str(d.get('client_id', '')),)).fetchone()
            if not r or not origin_ok(r, d.get('origin'), h):
                return _out(h, 403, {'error': '許可されていないサイトです'})
            return _out(h, 200, {'token': new_token(us['fgid'], 'access', r['client_id'], ACCESS_SEC)})
        me = _session(h)
        if not me:
            return _out(h, 401, {'error': 'ログインが必要です'})
        if p == '/api/apps':                 # 自分のサイトの登録・編集(誰でも自分の分だけ)
            name, origins = str(d.get('name', '')).strip(), str(d.get('origins', '')).replace(' ', '')
            if not name or not re.fullmatch(r'https?://[^,/\s]+(,https?://[^,/\s]+)*', origins):
                return _out(h, 200, {'error': 'サイト名と、https://example.com 形式のオリジンを入力してください'})
            design = json.dumps(clean_design(d.get('design')), ensure_ascii=False)
            cid = d.get('client_id')
            if cid:
                r = c.execute('select owner from apps where client_id=?', (str(cid),)).fetchone()
                if not r or r['owner'] != me['fgid']:
                    return _out(h, 403, {'error': '編集できません'})
                c.execute('update apps set name=?,origins=?,design=? where client_id=?', (name, origins, design, cid))
            else:
                cid = 'fg_' + secrets.token_hex(8)
                c.execute('insert into apps values(?,?,?,?,?)', (cid, name, origins, me['fgid'], design))
            c.commit()
            return _out(h, 200, {'client_id': cid})
        _out(h, 404, {'error': 'not found'})
    finally:
        c.close()


# ---------- 画面(HTML)と、他サイトに貼るSDK ----------
CSS = '''<meta name=viewport content="width=device-width,initial-scale=1"><style>
:root{--bg:#f3f4f8;--card:#fff;--tx:#222;--mut:#777;--ac:#e8453c;--acx:#fff;--bd:#ddd;--rad:14px}
*{box-sizing:border-box}body{font-family:system-ui,sans-serif;background:var(--bg);color:var(--tx);margin:0;padding:20px}
.card{max-width:460px;margin:0 auto;background:var(--card);border:1px solid var(--bd);border-radius:var(--rad);padding:22px;box-shadow:0 4px 18px #0002}
.hd{display:flex;align-items:center;gap:10px}.hd img{height:34px;border-radius:6px}#logo{font-size:28px}
h1{margin:0;font-size:24px}h1 b{color:var(--ac)}h3{margin:18px 0 6px}.sub{color:var(--mut);font-size:13px;margin:4px 0 14px}
input,select{width:100%;padding:10px;margin:5px 0;border:1px solid var(--bd);border-radius:calc(var(--rad)*.6);font-size:15px;background:var(--bg);color:var(--tx)}
button{padding:10px 16px;border:0;border-radius:calc(var(--rad)*.6);background:var(--ac);color:var(--acx);font-size:15px;cursor:pointer;margin:4px 4px 4px 0}
button.g{background:var(--bd);color:var(--tx)}.err{color:#e53935;font-size:13px;min-height:18px}
.tabs{display:flex;gap:6px;margin-bottom:8px}code,pre{background:var(--bg);border-radius:6px;padding:2px 5px;font-size:12px}
pre{padding:10px;overflow:auto;white-space:pre-wrap}.app{border-top:1px solid var(--bd);padding:8px 0;font-size:14px}
label{font-size:13px;color:var(--mut);display:block;margin-top:6px}a{color:var(--ac)}
.acct{display:flex;align-items:center;gap:12px;padding:10px;border:1px solid var(--bd);border-radius:calc(var(--rad)*.7);cursor:pointer;margin:8px 0}
.acct:hover{border-color:var(--ac)}.acct small{color:var(--mut)}
.av{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:18px;flex:none}
.x{margin-left:auto;background:none;color:var(--mut);padding:4px 8px;font-size:18px}
</style>'''

JS_COMMON = '''
const THEMES={
light:{bg:'#f3f4f8',card:'#ffffff',tx:'#222222',mut:'#777777',ac:'#e8453c',bd:'#dddddd'},
dark:{bg:'#14151a',card:'#1f2128',tx:'#eeeeee',mut:'#9a9fab',ac:'#ff5a4f',bd:'#383b45'},
sakura:{bg:'#fff0f5',card:'#ffffff',tx:'#4a2a38',mut:'#a07585',ac:'#ec6fa0',bd:'#f3cfdc'},
ocean:{bg:'#e8f4fb',card:'#ffffff',tx:'#16384d',mut:'#5f8296',ac:'#1e88e5',bd:'#c5dff0'},
forest:{bg:'#eef5ec',card:'#ffffff',tx:'#1f3a24',mut:'#6a8a6f',ac:'#2e9e4f',bd:'#cfe3cb'},
mendako:{bg:'#ffe4ee',card:'#fff8fb',tx:'#5b2a45',mut:'#b0728f',ac:'#ff7aa8',bd:'#ffc6dc'},
neon:{bg:'#0b0b17',card:'#15152a',tx:'#e8e8ff',mut:'#8a8ac0',ac:'#00e5ff',bd:'#2c2c55'}};
function lum(h){const n=parseInt(h.slice(1),16);return(0.299*(n>>16)+0.587*((n>>8)&255)+0.114*(n&255))/255}
function applyTheme(o,def){
 o=o||{};let k=o.theme||def||'light';
 if(k==='auto')k=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
 const t=THEMES[k]||THEMES.light,r=document.documentElement.style;
 const ac=/^#[0-9a-f]{6}$/i.test(o.accent||'')?o.accent:t.ac;
 r.setProperty('--bg',t.bg);r.setProperty('--card',t.card);r.setProperty('--tx',t.tx);r.setProperty('--mut',t.mut);r.setProperty('--bd',t.bd);
 r.setProperty('--ac',ac);r.setProperty('--acx',lum(ac)>0.65?'#111111':'#ffffff');
 const rd=+o.radius;r.setProperty('--rad',(rd>=0&&rd<=30?rd:14)+'px');
 const lg=$('#logo'),tt=$('#ttl');
 if(lg){lg.textContent='';const v=String(o.logo||'');
  if(/^https:\\/\\/[^\\s"<>']+$/.test(v)){const i=document.createElement('img');i.src=v;lg.appendChild(i)}
  else if(v&&v.length<=8&&!/[<>"']/.test(v))lg.textContent=v}
 if(tt){if(o.title)tt.textContent=o.title;else tt.innerHTML='<b>FG</b>LOGIN'}
}
const P='/fg';
async function api(p,b){const r=await fetch(P+p,b===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});return r.json()}
const $=s=>document.querySelector(s);
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
/* ---- このブラウザに保存したアカウント一覧 (アカウント選択用) ---- */
const AK='fg_accts';
function accts(){try{return JSON.parse(localStorage.getItem(AK)||'[]')}catch(e){return[]}}
function saveAcct(a){try{const l=accts().filter(x=>x.fgid!==a.fgid);l.unshift(a);localStorage.setItem(AK,JSON.stringify(l))}catch(e){}}
function delAcct(f){try{localStorage.setItem(AK,JSON.stringify(accts().filter(x=>x.fgid!==f)))}catch(e){}}
function avatar(u){let h=0;for(const c of u.fgid)h=(h*31+c.charCodeAt(0))%360;
 return `<div class=av style="background:hsl(${h},60%,48%)">${esc((u.name||u.fgid)[0].toUpperCase())}</div>`}
function authForm(done,back){
 $('#box').innerHTML=`<div class=tabs><button id=tl>ログイン</button><button id=tr class=g>FGID作成</button></div>
 <input id=fg placeholder="FGID (英数字と_ 3〜20文字)" autocapitalize=off><input id=nm placeholder="表示名" style="display:none">
 <input id=pw type=password placeholder="パスワード (6文字以上)"><div class=err id=er></div><button id=go>ログイン</button>${back?'<button class=g id=bk>戻る</button>':''}`;
 let reg=false;
 $('#tl').onclick=()=>{reg=false;$('#nm').style.display='none';$('#go').textContent='ログイン';$('#tl').className='';$('#tr').className='g'};
 $('#tr').onclick=()=>{reg=true;$('#nm').style.display='';$('#go').textContent='FGIDを作成';$('#tr').className='';$('#tl').className='g'};
 if(back)$('#bk').onclick=done;
 $('#go').onclick=async()=>{const r=await api(reg?'/api/register':'/api/login',{fgid:$('#fg').value.trim(),name:$('#nm').value.trim(),password:$('#pw').value});
  if(r.error){$('#er').textContent=r.error}else{saveAcct({t:r.token,fgid:r.user.fgid,name:r.user.name});done()}};
}
'''

HOME = '''<!doctype html><html lang=ja><meta charset=utf-8><title>FGLOGIN</title>''' + CSS + '''
<div class=card><div class=hd><span id=logo></span><h1 id=ttl><b>FG</b>LOGIN</h1></div><div class=sub>FGIDひとつで、対応サイトにログイン</div><div id=box></div></div>
<script>''' + JS_COMMON + '''
const OPT=['auto','light','dark','sakura','ocean','forest','mendako','neon'];
const NAME={auto:'自動(端末に合わせる)',light:'ライト',dark:'ダーク',sakura:'さくら',ocean:'オーシャン',forest:'フォレスト',mendako:'メンダコ',neon:'ネオン'};
let editing=null,acSet=false;
function design(){return{theme:$('#th').value,accent:acSet?$('#ac').value:'',radius:+$('#rd').value,logo:$('#lg').value.trim(),title:$('#tt').value.trim()}}
function preview(){applyTheme(design(),'auto')}
async function load(){
 applyTheme({theme:'auto'});
 const m=await api('/api/me');
 if(!m.user){authForm(load);return}
 const a=await api('/api/apps');
 $('#box').innerHTML=`<p>ログイン中: <b>${esc(m.user.name)}</b> (FGID: <code>${esc(m.user.fgid)}</code>)</p><button class=g id=lo>ログアウト</button>
 <h3 id=ft>サイトを登録</h3>
 <input id=an placeholder="サイト名"><input id=ao placeholder="オリジン 例: https://example.com (カンマで複数可)">
 <label>テーマ</label><select id=th>${OPT.map(k=>`<option value=${k}>${NAME[k]}</option>`).join('')}</select>
 <label>アクセント色 <input id=ac type=color value="#e8453c" style="width:70px;padding:2px;display:inline-block"> <button class=g id=acr type=button>テーマ色に戻す</button></label>
 <label>角の丸さ <input id=rd type=range min=0 max=30 value=14></label>
 <input id=lg placeholder="ロゴ (絵文字 または https://画像URL)"><input id=tt placeholder="ログイン画面のタイトル (空欄ならFGLOGIN)">
 <div class=sub>変えるとこの画面にすぐ反映されます(プレビュー)。</div>
 <div class=err id=er></div><button id=add>登録してclient_idを発行</button><button class=g id=cn style="display:none">編集をやめる</button>
 <div>${a.apps.map(x=>`<div class=app><b>${esc(x.name)}</b> <button class=g data-e="${x.client_id}">デザイン編集</button><br>client_id: <code>${x.client_id}</code><br>許可オリジン: ${esc(x.origins)}</div>`).join('')}</div>
 <h3>HTMLへの埋め込み</h3><pre>&lt;script src="${location.origin}/fg/sdk.js"&gt;&lt;/script&gt;
&lt;div data-fglogin-button&gt;&lt;/div&gt;
&lt;script&gt;
FGLOGIN.init({clientId:'あなたのclient_id',
  // 以下は任意 (サイト側で見た目を上書き)
  theme:'dark', accent:'#ff7aa8', radius:20, logo:'🐙', title:'My Site',
  button:{style:'filled', shape:'pill', size:'md', label:'FGIDでログイン'},
  onLogin:u=&gt;console.log(u.fgid,u.name)});
&lt;/script&gt;</pre>
 <p>テーマ: ${OPT.join(' / ')}<br>ボタン style: filled / outline / dark / light　shape: rounded / pill / square　size: sm / md / lg</p>`;
 const apps={};a.apps.forEach(x=>apps[x.client_id]=x);
 ['th','ac','rd','lg','tt'].forEach(i=>$('#'+i).addEventListener('input',()=>{if(i==='ac')acSet=true;preview()}));
 $('#acr').onclick=()=>{acSet=false;preview()};
 $('#lo').onclick=async()=>{delAcct(m.user.fgid);await api('/api/logout',{});load()};
 document.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{const x=apps[b.dataset.e],d=x.design||{};editing=x.client_id;
  $('#an').value=x.name;$('#ao').value=x.origins;$('#th').value=d.theme||'light';acSet=!!d.accent;if(d.accent)$('#ac').value=d.accent;
  $('#rd').value=d.radius==null?14:d.radius;$('#lg').value=d.logo||'';$('#tt').value=d.title||'';
  $('#ft').textContent='デザイン編集: '+x.name;$('#add').textContent='更新する';$('#cn').style.display='';preview();scrollTo(0,0)});
 $('#cn').onclick=()=>{editing=null;load()};
 $('#add').onclick=async()=>{const r=await api('/api/apps',{client_id:editing,name:$('#an').value,origins:$('#ao').value,design:design()});
  if(r.error)$('#er').textContent=r.error;else{editing=null;load()}};
}
load();
</script></html>'''

AUTHZ = '''<!doctype html><html lang=ja><meta charset=utf-8><title>FGLOGIN</title>''' + CSS + '''
<div class=card><div class=hd><span id=logo></span><h1 id=ttl><b>FG</b>LOGIN</h1></div><div class=sub id=sub></div><div id=box></div></div>
<script>''' + JS_COMMON + '''
const q=new URLSearchParams(location.search);const cid=q.get('client_id'),origin=q.get('origin');
const ov={};['theme','accent','radius','logo','title'].forEach(k=>{if(q.get(k))ov[k]=q.get(k)});
async function pick(t){
 const r=await api('/api/authorize',{client_id:cid,origin,session:t});
 if(r.error){alert(r.error);return}
 if(window.opener){window.opener.postMessage({type:'fglogin',token:r.token},origin);window.close()}else $('#box').textContent='完了しました。このウィンドウを閉じてください。'}
async function load(){
 const app=await api('/api/app?client_id='+encodeURIComponent(cid)+'&origin='+encodeURIComponent(origin||''));
 if(app.error){$('#box').innerHTML='<div class=err>'+esc(app.error)+'</div>';return}
 applyTheme(Object.assign({},app.design,ov));
 $('#sub').textContent=app.name+' がFGIDでのログインを求めています';
 const list=accts(),r=list.length?await api('/api/sessions',{tokens:list.map(a=>a.t)}):{users:[]};
 const ok=new Set(r.users.map(u=>u.fgid));list.forEach(a=>{if(!ok.has(a.fgid))delAcct(a.fgid)});
 if(!r.users.length){authForm(load);return}
 $('#box').innerHTML='<b>アカウントを選択</b>'+r.users.map(u=>`<div class=acct data-t="${u.token}">${avatar(u)}<div><b>${esc(u.name)}</b><br><small>${esc(u.fgid)}</small></div><button class=x data-d="${esc(u.fgid)}" data-t2="${u.token}" title="このブラウザから削除">×</button></div>`).join('')
  +'<div class=acct id=nw><div class=av style="background:var(--mut)">＋</div><div>別のFGIDを使う</div></div><div class=sub>共有される情報: FGIDと表示名のみ</div>';
 document.querySelectorAll('.acct[data-t]').forEach(e=>e.onclick=()=>pick(e.dataset.t));
 document.querySelectorAll('[data-d]').forEach(b=>b.onclick=async ev=>{ev.stopPropagation();delAcct(b.dataset.d);await api('/api/logout',{session:b.dataset.t2});load()});
 $('#nw').onclick=()=>authForm(load,true);
}
load();
</script></html>'''


SDK = r"""/* FGLOGIN SDK - <script src="https://あなたのサーバー/fg/sdk.js"></script> */
(function () {
  var SRC = document.currentScript.src;
  var ORIGIN = new URL(SRC).origin;
  var BASE = SRC.replace(/\/sdk\.js.*$/, '');
  var KEY = 'fglogin_token';
  var cfg = {};
  var STYLES = {
    filled:  function (a, x) { return 'background:' + a + ';color:' + x + ';border:2px solid ' + a; },
    outline: function (a)    { return 'background:transparent;color:' + a + ';border:2px solid ' + a; },
    dark:    function ()     { return 'background:#222;color:#fff;border:2px solid #222'; },
    light:   function ()     { return 'background:#fff;color:#222;border:2px solid #ddd'; }
  };
  var SHAPES = { rounded: '10px', pill: '999px', square: '0' };
  var SIZES = { sm: '13px;padding:6px 12px', md: '15px;padding:10px 18px', lg: '18px;padding:14px 26px' };

  function pick(el, o, k, d) { return el.getAttribute('data-' + k) || (o && o[k]) || d; }
  function textOn(hex) {
    var n = parseInt(hex.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.65 ? '#111' : '#fff';
  }

  var FG = (window.FGLOGIN = {
    init: function (o) {
      cfg = o || {};
      document.querySelectorAll('[data-fglogin-button]').forEach(function (el) { FG.renderButton(el); });
      FG.getUser().then(function (u) { if (u && cfg.onLogin) cfg.onLogin(u); });
    },
    // ボタンを描画: style(filled/outline/dark/light) shape(rounded/pill/square) size(sm/md/lg) label
    renderButton: function (el) {
      var o = cfg.button || {};
      var acc = /^#[0-9a-f]{6}$/i.test(cfg.accent || '') ? cfg.accent : '#e8453c';
      var st = STYLES[pick(el, o, 'style', 'filled')] || STYLES.filled;
      var b = document.createElement('button');
      b.type = 'button';
      b.style.cssText = st(acc, textOn(acc)) + ';cursor:pointer;font-weight:600;font-family:inherit;display:inline-flex;align-items:center;gap:8px;' +
        'border-radius:' + (SHAPES[pick(el, o, 'shape', 'rounded')] || '10px') + ';font-size:' + (SIZES[pick(el, o, 'size', 'md')] || SIZES.md);
      var mark = document.createElement('span');
      mark.textContent = 'FG';
      mark.style.cssText = 'font-weight:800;background:rgba(128,128,128,.25);border-radius:4px;padding:1px 5px;font-size:.8em';
      b.appendChild(mark);
      b.appendChild(document.createTextNode(pick(el, o, 'label', 'FGIDでログイン')));
      b.onclick = FG.login;
      el.innerHTML = '';
      el.appendChild(b);
    },
    login: function () {
      var p = { client_id: cfg.clientId, origin: location.origin };
      ['theme', 'accent', 'radius', 'logo', 'title'].forEach(function (k) {
        if (cfg[k] !== undefined && cfg[k] !== '') p[k] = cfg[k];
      });
      var qs = Object.keys(p).map(function (k) { return k + '=' + encodeURIComponent(p[k]); }).join('&');
      var w = window.open(BASE + '/authorize?' + qs, 'fglogin', 'width=440,height=640');
      function onMsg(e) {
        if (e.origin !== ORIGIN || !e.data || e.data.type !== 'fglogin') return;
        window.removeEventListener('message', onMsg);
        try { localStorage.setItem(KEY, e.data.token); } catch (x) {}
        FG.getUser().then(function (u) { if (u && cfg.onLogin) cfg.onLogin(u); });
      }
      window.addEventListener('message', onMsg);
      return w;
    },
    // 保存済みトークンからユーザー情報を取得 {fgid, name} / 未ログインならnull
    getUser: function () {
      var t = null;
      try { t = localStorage.getItem(KEY); } catch (x) {}
      if (!t) return Promise.resolve(null);
      return fetch(BASE + '/api/userinfo?token=' + encodeURIComponent(t))
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (u) { if (!u) { try { localStorage.removeItem(KEY); } catch (x) {} } return u; })
        .catch(function () { return null; });
    },
    getToken: function () { try { return localStorage.getItem(KEY); } catch (x) { return null; } },
    logout: function () {
      try { localStorage.removeItem(KEY); } catch (x) {}
      if (cfg.onLogout) cfg.onLogout();
    }
  });
})();
"""
