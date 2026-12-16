#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ANTILIB.py  -  メンダコアドベンチャー かんたんスタート(antiX / Debian 系 Linux 用)

つかいかた(server.py と おなじ フォルダで):
    python3 ANTILIB.py            ひつような ものを ぜんぶ 入れて、サーバーを はじめる
    python3 ANTILIB.py --check    入っているか しらべるだけ(なにも 入れない)
    python3 ANTILIB.py --install  入れるだけ(サーバーは はじめない)
    python3 ANTILIB.py --admin    管理ツール(画面つき)用の ものも 入れる(python3-tk など)
    python3 ANTILIB.py --all      ぜんぶ(音楽づくり用の numpy/scipy/Pillow も)
    python3 ANTILIB.py --net      Tailscale と cloudflared も 一気に 入れる(そとの人と あそぶ用)
    python3 ANTILIB.py --tailscale / --cloudflared   どちらか だけ
    python3 ANTILIB.py --cloudflared --os windows   cloudflared.exe(Windows用)を ダウンロード(--os linux も)
    python3 ANTILIB.py --dry      なにを するか 表示するだけ
    python3 ANTILIB.py --port 30000  ゲームのポートを かえる(ふつうは 24680。ports.json でも かえられます)

ひつよう: インターネットせつぞく(はじめの 1回だけ)、Python 3.7 いじょう。
"""
import os, sys, subprocess, shutil, platform, argparse, importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
VENV = os.path.join(HERE, '.venv')
VPY = os.path.join(VENV, 'bin', 'python')

# サーバーに ぜったい ひつよう(pip)
CORE_PIP = ['websockets']
# 管理ツール(画面つき)用
ADMIN_PIP = ['tkinterdnd2', 'pywebview']
ADMIN_APT = ['python3-tk', 'fonts-ipafont-gothic']
# 音楽づくり(music_tools)用
MUSIC_PIP = ['numpy', 'scipy', 'Pillow']
# あると べんり(apt)
BASE_APT = ['python3', 'python3-venv', 'python3-pip', 'ca-certificates', 'curl']

DRY = False


def venv_ok():
    """.venv の Python が ちゃんと うごくか(こわれていたら False)"""
    if not os.path.exists(VPY):
        return False
    try:
        return subprocess.call([VPY, '-c', 'import sys'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0
    except OSError:
        return False


def PY():
    """つかう Python(.venv が うごけば それ。だめなら システムの Python)"""
    return VPY if venv_ok() else sys.executable


def say(m=''):
    print(m, flush=True)


def run(cmd, check=True):
    say('  $ ' + ' '.join(cmd))
    if DRY:
        return 0
    r = subprocess.call(cmd)
    if check and r != 0:
        raise SystemExit('しっぱい(コード %d): %s' % (r, ' '.join(cmd)))
    return r


def is_root():
    return hasattr(os, 'geteuid') and os.geteuid() == 0


def apt_install(pkgs):
    """apt で 入れる。root でも sudo でもなければ スキップ(ざんねん表示)。"""
    if not shutil.which('apt-get'):
        say('  (apt-get が ないので スキップ: %s)' % ' '.join(pkgs))
        return False
    pre = [] if is_root() else (['sudo'] if shutil.which('sudo') else None)
    if pre is None:
        say('  (root でも sudo でも ないので スキップ。ざんねん: %s)' % ' '.join(pkgs))
        return False
    # すでに 入っているものは とばす
    need = []
    for p in pkgs:
        ok = subprocess.call(['dpkg', '-s', p], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0 if shutil.which('dpkg') else False
        if not ok:
            need.append(p)
    if not need:
        say('  apt: ぜんぶ 入っています')
        return True
    run(pre + ['apt-get', 'update'], check=False)
    say('  apt: %d こ を インストール中: %s' % (len(need), ' '.join(need)))
    run(pre + ['apt-get', 'install', '-y', '-o', 'Dpkg::Progress-Fancy=1'] + need, check=False)
    return True


def have_mod(name, py=None):
    if py is None or py == sys.executable:
        return importlib.util.find_spec(name) is not None
    try:
        return subprocess.call([py, '-c', 'import importlib.util,sys;sys.exit(0 if importlib.util.find_spec(%r) else 1)' % name]) == 0
    except OSError:
        return False


MODNAME = {'Pillow': 'PIL', 'pywebview': 'webview'}


def check(admin, music):
    say('== チェック ==')
    say('Python: %s  (%s)' % (platform.python_version(), sys.executable))
    ok = sys.version_info >= (3, 7)
    say('  Python 3.7 いじょう: %s' % ('OK' if ok else 'ざんねん(古い)'))
    py = PY()
    say('つかう Python: ' + py)
    pk = list(CORE_PIP) + (ADMIN_PIP if admin else []) + (MUSIC_PIP if music else [])
    for p in pk:
        m = MODNAME.get(p, p)
        say('  %-12s %s' % (p, 'OK' if have_mod(m, py) else '--- まだ'))
    if admin:
        say('  %-12s %s' % ('tkinter', 'OK' if have_mod('tkinter', py) else '--- まだ(python3-tk)'))
    say('  server.py     %s' % ('OK' if os.path.exists(os.path.join(HERE, 'server.py')) else '--- ここに ありません(同じフォルダに おいてください)'))


def ensure_venv():
    if venv_ok():
        return
    if os.path.exists(VENV):
        say('・.venv が こわれています(Exec format error など)。けして つくりなおします')
        if not DRY:
            shutil.rmtree(VENV, ignore_errors=True)
    say('・かりそうこ(.venv)を つくります')
    r = run([sys.executable, '-m', 'venv', '--system-site-packages', VENV], check=False)
    if r != 0 and not DRY:
        say('  venv が つくれません。python3-venv を 入れてから もういちど。')
        apt_install(['python3-venv'])
        shutil.rmtree(VENV, ignore_errors=True)
        r = run([sys.executable, '-m', 'venv', '--system-site-packages', VENV], check=False)
    if not DRY and not venv_ok():
        say('  ※ .venv が つかえません。システムの Python に 直接 入れます(--user)')


def pip_install(pkgs):
    py = VPY if DRY else PY()
    sysmode = (not DRY) and py == sys.executable
    extra = ['--user', '--break-system-packages'] if sysmode else []
    need = [p for p in pkgs if DRY or not have_mod(MODNAME.get(p, p), py)]
    if not need:
        say('  pip: ぜんぶ 入っています')
        return
    say('  (1/%d) pip を さいしんに' % (len(need) + 1))
    run([py, '-m', 'pip', 'install', '--upgrade', '--progress-bar', 'on'] + extra + ['pip'], check=False)
    for i, p in enumerate(need, 2):   # 1つずつ。1つ しっぱいしても ほかは 入る
        say('  (%d/%d) %s を ダウンロード・インストール中...' % (i, len(need) + 1, p))
        r = run([py, '-m', 'pip', 'install', '--progress-bar', 'on'] + extra + [p], check=(p in CORE_PIP))
        if r != 0:
            say('  ※ %s は 入りませんでした(なくても サーバーは うごきます)' % p)
        else:
            say('  ✔ %s OK' % p)


def install(admin, music):
    say('== インストール ==')
    say('[1/3] apt(システムの ぶひん)')
    apt = list(BASE_APT) + (ADMIN_APT if admin else [])
    apt_install(apt)
    say('[2/3] かりそうこ')
    ensure_venv()
    say('[3/3] pip(Python の ぶひん)')
    pk = list(CORE_PIP) + (ADMIN_PIP if admin else []) + (MUSIC_PIP if music else [])
    pip_install(pk)
    say('インストール かんりょう')


def start(port):
    srv = os.path.join(HERE, 'server.py')
    if not os.path.exists(srv):
        raise SystemExit('server.py が みつかりません。ANTILIB.py を server.py と 同じ フォルダに おいてください。')
    py = PY()
    env = dict(os.environ)
    if port:
        env['MENDAKO_PORT'] = str(port)
    p = env.get('MENDAKO_PORT', '')
    if not p:
        p = '24680'
        for fn in ('ports.json',):
            try:
                import json
                p = str(json.load(open(os.path.join(HERE, fn), encoding='utf-8')).get('game', p))
            except Exception:
                pass
    ip = ''
    try:
        import socket
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('10.255.255.255', 1))
        ip = s.getsockname()[0]
        s.close()
    except Exception:
        ip = '(この PC の IP)'
    say('== サーバーを はじめます ==')
    say('  ほかの PC・スマホの ブラウザで:  http://%s:%s' % (ip, p))
    say('  とめる: この画面で Ctrl+C(データは 保存されてから とまります)')
    say('  ずっと うごかしたい とき: bash antix/setup_antix.sh')
    if DRY:
        say('  $ ' + py + ' server.py   (MENDAKO_PORT=%s)' % p)
        return
    os.chdir(HERE)
    os.execve(py, [py, srv], env)


# ---------------- ネット公開用(Tailscale / cloudflared) ----------------
import re, urllib.request, tempfile, tarfile

def deb_arch():
    """CPU の しゅるい(OS が 32ビットなら 32ビット)。dpkg を さいしょに しんじる。"""
    if shutil.which('dpkg'):
        try:
            a = subprocess.check_output(['dpkg', '--print-architecture']).decode().strip()
            if a:
                return a
        except Exception:
            pass
    m = platform.machine().lower()
    return {'x86_64': 'amd64', 'amd64': 'amd64', 'i386': 'i386', 'i686': 'i386', 'aarch64': 'arm64',
            'armv7l': 'armhf', 'armv6l': 'armel'}.get(m, m)


CF_ARCH = {'amd64': 'amd64', 'i386': '386', 'arm64': 'arm64', 'armhf': 'armhf', 'armel': 'arm'}
TS_ARCH = {'amd64': 'amd64', 'i386': '386', 'arm64': 'arm64', 'armhf': 'arm', 'armel': 'arm'}


def _bar(done, total, t0, label=''):
    """ダウンロードの しんちょくバー(1行を かきかえる)"""
    import time
    mb = done / 1048576.0
    sp = mb / max(time.time() - t0, 0.001)
    if total:
        pct = done * 100.0 / total
        n = int(pct / 5)
        sys.stdout.write('\r  %s [%s%s] %5.1f%%  %.1f/%.1f MB  %.1f MB/s   ' % (
            label, '#' * n, '-' * (20 - n), pct, mb, total / 1048576.0, sp))
    else:
        sys.stdout.write('\r  %s %.1f MB  %.1f MB/s   ' % (label, mb, sp))
    sys.stdout.flush()


def http_get(url, timeout=60, label='ダウンロード'):
    import time
    req = urllib.request.Request(url, headers={'User-Agent': 'mendako-antilib'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        total = int(r.headers.get('Content-Length') or 0)
        buf = bytearray()
        t0 = time.time()
        last = 0
        while True:
            c = r.read(65536)
            if not c:
                break
            buf += c
            if time.time() - last > 0.2:
                _bar(len(buf), total, t0, label)
                last = time.time()
        _bar(len(buf), total, t0, label)
        sys.stdout.write('\n')
        return bytes(buf)


def sudo_prefix():
    if is_root():
        return []
    return ['sudo'] if shutil.which('sudo') else None


def install_bin(src, dest):
    pre = sudo_prefix()
    if pre is None:
        say('  (root でも sudo でも ないので、%s に おけません)' % dest)
        return False
    run(pre + ['install', '-m', '755', src, dest])
    return True


def choose_os(opt):
    """Linux か Windows かを えらぶ(--os で きめる か、メニューで きく)"""
    if opt in ('linux', 'windows'):
        return opt
    dflt = 'windows' if platform.system() == 'Windows' else 'linux'
    if not sys.stdin.isatty():
        return dflt
    say('cloudflared を どれ用に 入れますか?')
    say('  1) Linux   (cloudflared)')
    say('  2) Windows (cloudflared.exe)')
    try:
        v = input('ばんごう [%s]: ' % ('2' if dflt == 'windows' else '1')).strip()
    except EOFError:
        v = ''
    if v == '1':
        return 'linux'
    if v == '2':
        return 'windows'
    return dflt


def install_cloudflared(os_opt=None, win32=False):
    say('== cloudflared(Cloudflare の トンネル) ==')
    target = choose_os(os_opt)
    base = 'https://github.com/cloudflare/cloudflared/releases/latest/download/'
    if target == 'windows':
        # Windows 用: cloudflared.exe を この フォルダに ダウンロードするだけ
        bits = '386' if win32 or platform.machine().lower() in ('x86', 'i386', 'i686') else 'amd64'
        url = base + 'cloudflared-windows-%s.exe' % bits
        dest = os.path.join(HERE, 'cloudflared.exe')
        say('  Windows 用(%s bit)→ %s' % ('32' if bits == '386' else '64', url))
        if DRY:
            say('  (ダウンロードして %s に おきます)' % dest)
            return
        data = http_get(url, 180, 'cloudflared.exe')
        if data[:2] != b'MZ' or len(data) < 1000000:
            raise SystemExit('cloudflared.exe の ダウンロードが おかしいです(%d バイト)。ネットを たしかめてください。' % len(data))
        open(dest, 'wb').write(data)
        say('  入りました: ' + dest)
        say('  Windows の パソコンに この cloudflared.exe を コピーして、サーバーと 同じ フォルダに おいてください')
        say('  つかいかた(Windows):  cloudflared.exe tunnel run (トンネルの なまえ)')
        return
    a = deb_arch()
    cf = CF_ARCH.get(a)
    if not cf:
        say('  この CPU(%s)の cloudflared は 用意できません' % a)
        return
    dest = '/usr/local/bin/cloudflared'
    if shutil.which('cloudflared') and not DRY:
        say('  もう 入っています: ' + shutil.which('cloudflared'))
        return
    url = base + 'cloudflared-linux-' + cf
    say('  Linux 用(CPU: %s)→ %s' % (a, url))
    if DRY:
        say('  (ダウンロードして %s と %s/cloudflared に おきます)' % (dest, HERE))
        return
    data = http_get(url, 180, 'cloudflared')
    if data[:4] != b'\x7fELF' or len(data) < 1000000:
        raise SystemExit('cloudflared の ダウンロードが おかしいです(%d バイト)。ネットを たしかめてください。' % len(data))
    tmp = os.path.join(tempfile.mkdtemp(), 'cloudflared')
    open(tmp, 'wb').write(data)
    os.chmod(tmp, 0o755)
    ok = install_bin(tmp, dest)
    shutil.copy(tmp, os.path.join(HERE, 'cloudflared'))   # サーバーの フォルダにも
    os.chmod(os.path.join(HERE, 'cloudflared'), 0o755)
    say('  入りました: %s' % (dest if ok else HERE + '/cloudflared'))
    say('  じぶんの ドメインで つかう とき(いちど だけ):')
    say('    cloudflared tunnel login')
    say('    cloudflared tunnel create mendako')
    say('    cloudflared tunnel route dns mendako (じぶんの ホストめい)')
    say('    cloudflared tunnel run --url http://localhost:24680 mendako   (ポートを かえたときは その番号に)')


def install_tailscale():
    say('== Tailscale(なかまだけの ひみつの ネット) ==')
    a = deb_arch()
    ts = TS_ARCH.get(a)
    if not ts:
        say('  この CPU(%s)の Tailscale は 用意できません' % a)
        return
    if shutil.which('tailscale') and shutil.which('tailscaled') and not DRY:
        say('  もう 入っています')
    else:
        base = 'https://pkgs.tailscale.com/stable/'
        say('  さいしん版を さがします: ' + base)
        if DRY:
            say('  (tailscale_<版>_%s.tgz を ダウンロードして /usr/local/bin に おきます)' % ts)
        else:
            html = http_get(base, 60, 'さいしん版しらべ').decode('utf-8', 'replace')
            m = re.findall(r'tailscale_([0-9][0-9.]*)_%s\.tgz' % ts, html)
            if not m:
                raise SystemExit('Tailscale の 版が みつかりません(ネットを たしかめてください)')
            ver = sorted(set(m), key=lambda v: [int(x) for x in v.split('.')])[-1]
            url = '%stailscale_%s_%s.tgz' % (base, ver, ts)
            say('  ダウンロード: ' + url)
            d = tempfile.mkdtemp()
            tgz = os.path.join(d, 'ts.tgz')
            open(tgz, 'wb').write(http_get(url, 180, 'tailscale  '))
            with tarfile.open(tgz) as t:
                names = [n for n in t.getnames() if n.endswith('/tailscale') or n.endswith('/tailscaled')]
                for n in names:
                    f = t.extractfile(n)
                    p = os.path.join(d, os.path.basename(n))
                    open(p, 'wb').write(f.read())
                    os.chmod(p, 0o755)
                    install_bin(p, '/usr/local/bin/' + os.path.basename(n))
            say('  入りました: tailscale %s' % ver)
    # antiX は systemd が ないので、tailscaled を 自動起動(cron)に する
    pre = sudo_prefix()
    cronline = '@reboot /usr/local/bin/tailscaled --state=/var/lib/tailscale/tailscaled.state >> /var/log/tailscaled.log 2>&1 &   # MENDAKO_TS'
    say('  tailscaled の 自動起動(cron)を 設定します')
    if pre is None:
        say('  (sudo が ないので スキップ)')
    elif DRY:
        say('  $ ' + ' '.join(pre) + ' (root の crontab に) ' + cronline[:60] + '...')
    else:
        run(pre + ['mkdir', '-p', '/var/lib/tailscale'], check=False)
        cur = subprocess.run(pre + ['crontab', '-l'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL).stdout.decode()
        if 'MENDAKO_TS' not in cur:
            p = subprocess.Popen(pre + ['crontab', '-'], stdin=subprocess.PIPE)
            p.communicate((cur.rstrip('\n') + '\n' + cronline + '\n').encode())
        # いま すぐ 起動
        if subprocess.call(['pgrep', '-x', 'tailscaled'], stdout=subprocess.DEVNULL) != 0:
            subprocess.Popen(pre + ['sh', '-c', 'nohup /usr/local/bin/tailscaled --state=/var/lib/tailscale/tailscaled.state >> /var/log/tailscaled.log 2>&1 &'])
    say('  つぎの 1回だけ、じぶんで:   sudo tailscale up')
    say('  → 出てきた URL を ブラウザで ひらいて ログインすると、なかまの 端末と つながります')
    say('  → つながったら  tailscale ip -4  で 出る 100.x.x.x を おしえると、なかまは http://100.x.x.x:24680 で あそべます')


def main():
    global DRY
    ap = argparse.ArgumentParser(description='メンダコ かんたんスタート')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--install', action='store_true')
    ap.add_argument('--admin', action='store_true')
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--dry', action='store_true')
    ap.add_argument('--port', type=int)
    ap.add_argument('--net', action='store_true')
    ap.add_argument('--tailscale', action='store_true')
    ap.add_argument('--cloudflared', action='store_true')
    ap.add_argument('--os', choices=['linux', 'windows'], help='cloudflared を どちら用に するか')
    ap.add_argument('--win32', action='store_true', help='Windows 32ビット用')
    a = ap.parse_args()
    DRY = a.dry
    admin = a.admin or a.all
    music = a.all
    if sys.version_info < (3, 7):
        raise SystemExit('Python が 古すぎます(3.7 いじょうが ひつよう)。antiX 21 いじょうなら OK です。')
    if platform.system() != 'Linux':
        say('※ Linux(antiX / Debian)用です。ほかの OS では pip だけ つかいます。')
    if a.check:
        check(admin, music)
        return
    if a.net or a.tailscale or a.cloudflared:
        if a.net or a.tailscale or a.admin or a.all:
            install(admin, music)
        if a.net or a.cloudflared:
            install_cloudflared(a.os, a.win32)
        if a.net or a.tailscale:
            install_tailscale()
        return
    install(admin, music)
    if a.install:
        return
    start(a.port)


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        say('\nとめました。')
