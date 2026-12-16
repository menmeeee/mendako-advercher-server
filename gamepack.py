"""メンダコ: 「ゲーム一式」を 1つの ファイル(.mdk)に まとめる。管理ツールの「📦 アプリ用ゲーム一式」から つかう。
 - .mdk は ふつうの zip。いちばん先に manifest.json(名前・大きさ・sha256)が 入っている。
 - アプリの「📥 ファイルから いれる」で 1回で 入る。tools/sync_assets.py に わたせば、APKの中にも 入る。
 - 入るのは ゲームの画面・曲・server.py など 決まったものだけ(users.json・admin.key・設定ファイルは 入らない)。
 標準ライブラリだけ。
"""
import hashlib, json, os, re, time, zipfile

VERSION = 'update35'

PY = ('server.py', 'ext_server.py', 'town_plus.py', 'fg_auth.py', 'webadmin.py', 'app_api.py', 'sync_merge.py',
      'news_site.py', 'discord_link.py', 'cp_api.py')
FIX = ('index.html', 'pad.html', 'addon.js', 'town_plus.js', 'gh-mode.js', 'playlist.json', 'three.min.js', 'qrcode.min.js')
RX = re.compile(r'^(mendako_[a-z0-9_]+\.mp3|mt_theme\.mp3|town_[0-9]_[0-9]\.mp3|cover_[a-z0-9_]+\.jpg)$')
MANIFEST = 'manifest.json'


def wanted(name):
    return name in PY or name in FIX or bool(RX.match(name))


def _sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as fh:
        for b in iter(lambda: fh.read(1 << 16), b''):
            h.update(b)
    return h.hexdigest()


def scan(d):
    """フォルダ d の 中の、一式に 入れる ファイルの 一覧 [{n,s,h}]"""
    out = []
    for n in sorted(os.listdir(d)):
        p = os.path.join(d, n)
        if os.path.isfile(p) and wanted(n):
            out.append({'n': n, 's': os.path.getsize(p), 'h': _sha(p)})
    return out


def build(d, out_path, ver=''):
    """d の ゲーム一式を out_path(.mdk)に まとめる。(ファイル数, 大きさ) を返す"""
    files = scan(d)
    if not any(f['n'] == 'index.html' for f in files) or not any(f['n'] == 'server.py' for f in files):
        raise ValueError('index.html と server.py が ある フォルダで 作ってください: ' + d)
    man = {'fmt': 1, 'ver': ver or VERSION, 'built': int(time.time()), 'files': files}
    tmp = out_path + '.tmp'
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        z.writestr(MANIFEST, json.dumps(man, ensure_ascii=False))          # かならず 先頭
        for f in files:
            z.write(os.path.join(d, f['n']), f['n'])
    os.replace(tmp, out_path)
    return len(files), os.path.getsize(out_path)


def read_manifest(path):
    with zipfile.ZipFile(path) as z:
        return json.loads(z.read(MANIFEST).decode('utf-8'))


def verify(path):
    """こわれていないか しらべる。問題の 一覧(からなら OK)を返す"""
    bad = []
    with zipfile.ZipFile(path) as z:
        man = json.loads(z.read(MANIFEST).decode('utf-8'))
        names = set(z.namelist())
        for f in man.get('files', []):
            if f['n'] not in names or not wanted(f['n']):
                bad.append(f['n'] + ': なし/不正')
                continue
            if hashlib.sha256(z.read(f['n'])).hexdigest() != f['h']:
                bad.append(f['n'] + ': こわれています')
    return bad


def extract(path, dst):
    """(tools/sync_assets.py 用)一式を dst に 取りだす。決まった名前だけ"""
    os.makedirs(dst, exist_ok=True)
    n = 0
    bad = verify(path)
    if bad:
        raise ValueError('一式が こわれています: ' + ', '.join(bad[:5]))
    with zipfile.ZipFile(path) as z:
        for f in read_manifest(path)['files']:
            with open(os.path.join(dst, f['n']), 'wb') as fh:
                fh.write(z.read(f['n']))
            n += 1
    return n
