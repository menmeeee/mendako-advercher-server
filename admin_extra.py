# -*- coding: utf-8 -*-
"""管理ツールの おまけ機能(update35): パスワードロック / ステージ数の編集 / 🐙 MENMEN(めんだこと はなす) / QRコード画面
admin_tool.py から  gate() と install() が 呼ばれます。"""
import hashlib, hmac, json, os, secrets, socket, time, webbrowser
import tkinter as tk
from tkinter import ttk, messagebox, simpledialog

VERSION = 'update35'
PWF = 'admintool_pw.json'
ITER = 120000


# ======================================================================
#  パスワード(この管理ツールを 開くときの ロック)
#  ※ ひとの目から 画面を かくす 簡単な ロックです。PCそのものを 守る ものではありません。
#    わすれたら  admintool_pw.json を 消せば リセットできます(管理キーとは 別物)。
# ======================================================================
def _hash(pw, salt, it=ITER):
    return hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), salt, it).hex()


def pw_load(D):
    try:
        with open(os.path.join(D, PWF), encoding='utf-8') as fh:
            d = json.load(fh)
        if d.get('salt') and d.get('hash'):
            return d
    except (OSError, ValueError):
        pass
    return None


def pw_set(D, pw, idle_min=0):
    salt = secrets.token_bytes(16)
    d = {'salt': salt.hex(), 'iter': ITER, 'hash': _hash(pw, salt, ITER), 'idle': int(idle_min)}
    p = os.path.join(D, PWF)
    with open(p + '.tmp', 'w', encoding='utf-8') as fh:
        json.dump(d, fh)
    os.replace(p + '.tmp', p)
    try:
        os.chmod(p, 0o600)
    except OSError:
        pass


def pw_clear(D):
    try:
        os.remove(os.path.join(D, PWF))
    except OSError:
        pass


def pw_check(D, pw):
    d = pw_load(D)
    if not d:
        return True
    h = _hash(pw, bytes.fromhex(d['salt']), int(d.get('iter', ITER)))
    return hmac.compare_digest(h, d['hash'])


def _ask_pw(root, title, msg):
    """パスワードを ★で かくして きく。キャンセルで None"""
    return simpledialog.askstring(title, msg, show='*', parent=root)


def gate(root, D, tries=5):
    """パスワードが きめて あれば、あうまで ひらかない。True=通った / False=終了してね"""
    if not pw_load(D):
        return True
    for n in range(tries):
        v = _ask_pw(root, '🔒 管理ツール', 'パスワードを いれてください' + ('' if n == 0 else '\n(のこり %d 回)' % (tries - n)))
        if v is None:
            return False
        if pw_check(D, v):
            return True
        time.sleep(min(2 * (n + 1), 8))           # まちがえるほど またせる
        messagebox.showerror('🔒', 'パスワードが ちがいます', parent=root)
    return False


# ======================================================================
#  QRコード画面
# ======================================================================
def show_qr(root, text, title='QRコード'):
    import qrgen
    w = tk.Toplevel(root)
    w.title('📱 ' + title)
    w.transient(root)
    try:
        M = qrgen.make(text)
    except Exception as e:
        ttk.Label(w, text='QRコードを つくれませんでした: %s' % e, wraplength=360).pack(padx=16, pady=16)
        return w
    n = len(M)
    cell = max(4, min(9, 440 // (n + 8)))
    size = (n + 8) * cell
    cv = tk.Canvas(w, width=size, height=size, bg='white', highlightthickness=0)
    cv.pack(padx=12, pady=(12, 4))
    for y in range(n):
        for x in range(n):
            if M[y][x]:
                px, py = (x + 4) * cell, (y + 4) * cell
                cv.create_rectangle(px, py, px + cell, py + cell, fill='black', outline='black')
    ttk.Label(w, text=text, wraplength=size, justify='center').pack(padx=12, pady=2)
    row = ttk.Frame(w)
    row.pack(pady=8)

    def cp():
        root.clipboard_clear()
        root.clipboard_append(text)

    ttk.Button(row, text='📋 コピー', command=cp).pack(side='left', padx=4)
    ttk.Button(row, text='とじる', command=w.destroy).pack(side='left', padx=4)
    return w


# ======================================================================
#  取りつけ
# ======================================================================
def install(g):
    """g = admin_tool.py の globals()。ここから タブや ボタンを たす"""
    root, nb, D, PORTS = g['root'], g['nb'], g['D'], g['PORTS']
    api_x, bg, f1 = g['api_x'], g['bg'], g['f1']
    import menmen
    out = {}

    # ---------------- 🏁 ステージ数を編集 ----------------
    def stage_edit():
        i = g['sel']()
        if not i:
            return
        r, err = api_x(6, op='stageclears', id=i)
        if err:
            messagebox.showerror('ステージ', err, parent=root)
            return
        cleared = {s for s, _t in r}
        w = tk.Toplevel(root)
        w.title('🏁 %s の ステージ' % i)
        w.transient(root)
        top = ttk.Frame(w)
        top.pack(fill='x', padx=10, pady=8)
        info = tk.StringVar()
        ttk.Label(top, textvariable=info).pack(side='left')
        grid = ttk.Frame(w)
        grid.pack(padx=10, pady=4)
        state = {s: (s in cleared) for s in range(120)}
        btns = {}

        def paint():
            for s, b in btns.items():
                b.configure(text='%d%s' % (s + 1, '✔' if state[s] else ''))
            info.set('クリア済み: %d / 120  (ボタンを おすと 切りかわります)' % sum(state.values()))

        def tog(s):
            state[s] = not state[s]
            paint()

        for s in range(120):
            b = ttk.Button(grid, text=str(s + 1), width=4, command=lambda s=s: tog(s))
            b.grid(row=s // 12, column=s % 12, padx=1, pady=1)
            btns[s] = b
        quick = ttk.Frame(w)
        quick.pack(pady=4)

        def setn():
            n = simpledialog.askinteger('いくつまで', '1〜いくつまで クリア済みに しますか?(0〜120)', parent=w, minvalue=0, maxvalue=120)
            if n is not None:
                for s in range(120):
                    state[s] = s < n
                paint()

        ttk.Button(quick, text='1〜N を クリア済みに…', command=setn).pack(side='left', padx=3)
        ttk.Button(quick, text='ぜんぶ クリア', command=lambda: ([state.__setitem__(s, True) for s in range(120)], paint())).pack(side='left', padx=3)
        ttk.Button(quick, text='ぜんぶ 未クリア', command=lambda: ([state.__setitem__(s, False) for s in range(120)], paint())).pack(side='left', padx=3)

        def save():
            want = {s for s in range(120) if state[s]}
            add = sorted(want - cleared)
            rem = sorted(cleared - want)
            if not add and not rem:
                w.destroy()
                return

            def work():
                def runs(lst):
                    a = None
                    for s in lst:
                        if a is not None and s == b0 + 1:
                            b0 = s
                        else:
                            if a is not None:
                                yield a, b0
                            a = b0 = s
                    if a is not None:
                        yield a, b0
                for lo, hi in runs(add):
                    _r, e = api_x(8, op='stagerange', id=i, a=lo + 1, b=hi + 1, v=1)
                    if e:
                        return e
                for lo, hi in runs(rem):
                    _r, e = api_x(8, op='stagerange', id=i, a=lo + 1, b=hi + 1, v=0)
                    if e:
                        return e
                return None

            def done(e):
                if e:
                    messagebox.showerror('ステージ', str(e), parent=w)
                else:
                    messagebox.showinfo('ステージ', '%s を %d こ クリア済みに しました' % (i, len(want)), parent=w)
                    w.destroy()
                    g['refresh']()

            bg(work, done)

        ttk.Button(w, text='💾 ほぞん', command=save).pack(pady=8)
        paint()

    bar2 = ttk.Frame(f1)
    bar2.pack(fill='x', pady=2)
    ttk.Button(bar2, text='🏁 ステージ数を編集', command=stage_edit).pack(side='left', padx=3)
    ttk.Button(bar2, text='📱 QRコード', command=lambda: show_qr(root, ctx.urls().get('ext') or ctx.urls().get('lan') or '', 'ゲームの入口')).pack(side='left', padx=3)

    # ---------------- ctx (MENMEN が つかう 道具) ----------------
    class Ctx:
        pass

    ctx = Ctx()
    ctx.D = D
    ctx.ports = PORTS
    ctx.version = g.get('VERSION', VERSION)
    ctx.api = lambda **kw: api_x(kw.pop('_t', 8), **kw)

    def lan_ip():
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(('192.0.2.1', 9))
            ip = s.getsockname()[0]
            s.close()
            return ip
        except OSError:
            return '127.0.0.1'

    def urls():
        u = {'local': 'http://127.0.0.1:%d/' % PORTS['game'], 'lan': 'http://%s:%d/' % (lan_ip(), PORTS['game']), 'ext': ''}
        try:
            r, e = api_x(4, op='tunnel')
            if isinstance(r, dict):
                for k in ('url', 'public_url', 'quick_url'):
                    v = r.get(k)
                    if isinstance(v, str) and v.startswith('http'):
                        u['ext'] = v
                        break
        except Exception:
            pass
        return u

    ctx.urls = urls
    ctx.show_qr = lambda t, title='QRコード': root.after(0, lambda: show_qr(root, t, title))
    ctx.open_url = lambda u: webbrowser.open(u) if u else None
    ctx.open_folder = lambda d: g['pk_open'](d) if 'pk_open' in g else None

    def _copy(t):
        root.after(0, lambda: (root.clipboard_clear(), root.clipboard_append(t)))

    ctx.copy = _copy
    ctx.tabs = lambda: [nb.tab(t, 'text') for t in nb.tabs()]

    def open_tab(name):
        for t in nb.tabs():
            if nb.tab(t, 'text') == name:
                root.after(0, lambda t=t: nb.select(t))
                return

    ctx.open_tab = open_tab
    ctx.lock = lambda: root.after(0, out['lock'])
    ctx.clear_log = lambda: root.after(0, lambda: out['clear']())

    def timer(m, text):
        root.after(int(m * 60000), lambda: (root.bell(), messagebox.showinfo('⏰ めんだこ', text, parent=root)))

    ctx.timer = timer
    def _ms(fn):
        ok, ms = fn()
        return (ms or 1) if ok else None

    ctx.http_check = lambda: _ms(g['http_check'])
    ctx.ws_check = lambda: _ms(g['ws_check'])
    eng = menmen.Engine(ctx)

    # ---------------- 🐙 MENMEN タブ ----------------
    fm = ttk.Frame(nb)
    nb.insert(1, fm, text='🐙 MENMEN')
    log = tk.Text(fm, height=20, wrap='word', state='disabled', font=(g.get('MONO', 'TkFixedFont'), 10))
    sc = ttk.Scrollbar(fm, command=log.yview)
    log.configure(yscrollcommand=sc.set)
    top = ttk.Frame(fm)
    top.pack(side='top', fill='both', expand=True, padx=6, pady=(6, 0))
    sc.pack(in_=top, side='right', fill='y')
    log.pack(in_=top, side='left', fill='both', expand=True)
    log.tag_configure('me', foreground='#1565c0', justify='right')
    log.tag_configure('bot', foreground='#222222')
    log.tag_configure('err', foreground='#c62828')

    def put(tag, s):
        log.configure(state='normal')
        log.insert('end', s + '\n\n', tag)
        log.configure(state='disabled')
        log.see('end')

    def clear():
        log.configure(state='normal')
        log.delete('1.0', 'end')
        log.configure(state='disabled')
        put('bot', '🐙 めんだこです。何でも 話しかけてね(「ヘルプ」で できること)')

    out['clear'] = clear
    ent = ttk.Entry(fm)
    sendf = ttk.Frame(fm)
    sendf.pack(fill='x', padx=6, pady=4)
    ent.pack(in_=sendf, side='left', fill='x', expand=True)
    busy = {'v': False}
    hist = []
    hpos = {'i': 0}

    def say(text=None):
        t = (text if text is not None else ent.get()).strip()
        if not t or busy['v']:
            return
        ent.delete(0, 'end')
        hist.append(t)
        hpos['i'] = len(hist)
        put('me', t)
        busy['v'] = True

        def done(res):
            busy['v'] = False
            for r in (res or []):
                if r:
                    put('err' if r.startswith('❌') else 'bot', r)

        bg(lambda: eng.handle(t), done)

    def up(_e):
        if hist and hpos['i'] > 0:
            hpos['i'] -= 1
            ent.delete(0, 'end')
            ent.insert(0, hist[hpos['i']])

    def down(_e):
        ent.delete(0, 'end')
        if hpos['i'] < len(hist) - 1:
            hpos['i'] += 1
            ent.insert(0, hist[hpos['i']])
        else:
            hpos['i'] = len(hist)

    ent.bind('<Return>', lambda e: say())
    ent.bind('<Up>', up)
    ent.bind('<Down>', down)
    ttk.Button(sendf, text='おくる', command=say).pack(side='left', padx=4)
    quick = ttk.Frame(fm)
    quick.pack(fill='x', padx=6)
    for t in ('今のサーバー状況は', 'QRコードを表示して', 'ユーザー一覧', 'ヘルプ'):
        ttk.Button(quick, text=t, command=lambda t=t: say(t)).pack(side='left', padx=2, pady=2)
    ttk.Button(quick, text='✨ じぶんのコマンド…', command=lambda: custom_editor()).pack(side='right', padx=2)
    ttk.Button(quick, text='📚 コマンド一覧', command=lambda: say('コマンド一覧')).pack(side='right', padx=2)
    clear()

    # ---------------- ✨ じぶんのコマンド ----------------
    def custom_editor():
        w = tk.Toplevel(root)
        w.title('✨ じぶんの コマンド')
        w.transient(root)
        w.geometry('620x430')
        ttk.Label(w, text='「このことばを いったら → こうする」を 自由に ふやせます。\n手順は「→」で つなぎます(れい: 全員に「5分後に再起動します」と伝えて → 5分後に教えて)。\n{user} {n} {text} は、あとから いれた 名前・数字・「」の ことばに かわります。',
                  wraplength=590, justify='left').pack(padx=10, pady=6, anchor='w')
        lb = tk.Listbox(w, height=8)
        lb.pack(fill='both', expand=True, padx=10)
        fr = ttk.Frame(w)
        fr.pack(fill='x', padx=10, pady=4)
        nm, st = tk.StringVar(), tk.StringVar()
        ttk.Label(fr, text='ことば').grid(row=0, column=0, sticky='w')
        ttk.Entry(fr, textvariable=nm, width=24).grid(row=0, column=1, padx=4, sticky='w')
        ttk.Label(fr, text='すること').grid(row=1, column=0, sticky='w')
        ttk.Entry(fr, textvariable=st, width=64).grid(row=1, column=1, padx=4, pady=2, sticky='w')

        def fill():
            lb.delete(0, 'end')
            for c in eng.custom:
                lb.insert('end', '「%s」→ %s' % (c['name'], ' → '.join(c['steps'])))

        def pick(_e=None):
            s = lb.curselection()
            if s:
                c = eng.custom[s[0]]
                nm.set(c['name'])
                st.set(' → '.join(c['steps']))

        def add():
            n, body = nm.get().strip(), st.get().strip()
            steps = [x.strip() for x in body.replace('＞＞', '→').split('→') if x.strip()]
            if not n or not steps:
                messagebox.showinfo('✨', 'ことばと、すること を いれてね', parent=w)
                return
            eng.custom = [c for c in eng.custom if c['name'] != n]
            eng.custom.append({'name': n, 'phrases': [n], 'steps': steps})
            eng.save_custom()
            fill()

        def rm():
            s = lb.curselection()
            if s:
                del eng.custom[s[0]]
                eng.save_custom()
                fill()

        lb.bind('<<ListboxSelect>>', pick)
        row = ttk.Frame(w)
        row.pack(pady=6)
        ttk.Button(row, text='💾 ついか / こうしん', command=add).pack(side='left', padx=4)
        ttk.Button(row, text='🗑 けす', command=rm).pack(side='left', padx=4)
        ttk.Button(row, text='とじる', command=w.destroy).pack(side='left', padx=4)
        fill()

    # ---------------- 🔒 パスワード タブ ----------------
    fp = ttk.Frame(nb)
    nb.add(fp, text='🔒 パスワード')
    msg = tk.StringVar()
    idle = tk.IntVar(value=(pw_load(D) or {}).get('idle', 0))

    def refresh_pw():
        msg.set('いま: パスワードが 設定されています 🔒' if pw_load(D) else 'いま: パスワードは ありません(だれでも 開けます)')

    ttk.Label(fp, text='管理ツールを 開くときの パスワードを 決められます。', wraplength=640).pack(anchor='w', padx=12, pady=(12, 2))
    ttk.Label(fp, textvariable=msg, font=('TkDefaultFont', 11, 'bold')).pack(anchor='w', padx=12, pady=4)
    ttk.Label(fp, text='※ これは 画面を かくす 簡単な ロックです。PCそのものを 守る ものでは ありません。\n   わすれたら admintool_pw.json を 消すと リセットできます(管理キーとは べつもの)。',
              wraplength=640, justify='left').pack(anchor='w', padx=12, pady=4)

    def set_pw():
        cur = pw_load(D)
        if cur:
            v = _ask_pw(root, 'パスワード', 'いまの パスワード')
            if v is None or not pw_check(D, v):
                messagebox.showerror('🔒', 'いまの パスワードが ちがいます', parent=root)
                return
        a = _ask_pw(root, 'パスワード', '新しい パスワード(4文字以上)')
        if a is None:
            return
        if len(a) < 4:
            messagebox.showinfo('🔒', '4文字以上に してね', parent=root)
            return
        b = _ask_pw(root, 'パスワード', 'もう一度 いれてください')
        if a != b:
            messagebox.showerror('🔒', '2回の パスワードが ちがいます', parent=root)
            return
        pw_set(D, a, idle.get())
        refresh_pw()
        messagebox.showinfo('🔒', '設定しました。次から 開くとき 聞かれます', parent=root)

    def del_pw():
        if not pw_load(D):
            return
        v = _ask_pw(root, 'パスワード', 'パスワードを やめる ために いまの パスワードを いれてね')
        if v is None or not pw_check(D, v):
            messagebox.showerror('🔒', 'パスワードが ちがいます', parent=root)
            return
        pw_clear(D)
        refresh_pw()
        messagebox.showinfo('🔒', 'パスワードを やめました', parent=root)

    row = ttk.Frame(fp)
    row.pack(anchor='w', padx=12, pady=6)
    ttk.Button(row, text='🔑 パスワードを 決める / 変える', command=set_pw).pack(side='left', padx=3)
    ttk.Button(row, text='パスワードを やめる', command=del_pw).pack(side='left', padx=3)
    ttk.Button(row, text='🔒 いま ロックする', command=lambda: out['lock']()).pack(side='left', padx=3)
    row2 = ttk.Frame(fp)
    row2.pack(anchor='w', padx=12, pady=8)
    ttk.Label(row2, text='なにも しないで').pack(side='left')
    ttk.Spinbox(row2, from_=0, to=240, width=5, textvariable=idle).pack(side='left', padx=4)
    ttk.Label(row2, text='分 たったら 自動で ロック(0 = しない)').pack(side='left')

    def save_idle(*_a):
        d = pw_load(D)
        if d:
            try:
                d['idle'] = max(0, int(idle.get()))
            except (ValueError, tk.TclError):
                return
            with open(os.path.join(D, PWF), 'w', encoding='utf-8') as fh:
                json.dump(d, fh)

    ttk.Button(row2, text='設定', command=save_idle).pack(side='left', padx=6)
    refresh_pw()

    # ---------------- ロック画面 ----------------
    last = {'t': time.time(), 'locked': False}

    def touch(_e=None):
        last['t'] = time.time()

    for ev in ('<Key>', '<Button>', '<Motion>'):
        root.bind_all(ev, touch, add='+')

    def lock():
        if last['locked'] or not pw_load(D):
            if not pw_load(D):
                messagebox.showinfo('🔒', 'パスワードが ありません。先に 「🔒 パスワード」タブで 決めてね', parent=root)
            return
        last['locked'] = True
        root.withdraw()
        ok = gate(root, D)
        last['locked'] = False
        if ok:
            root.deiconify()
            touch()
        else:
            root.destroy()

    out['lock'] = lock

    def idle_watch():
        try:
            d = pw_load(D)
            m = int((d or {}).get('idle', 0))
            if d and m > 0 and not last['locked'] and time.time() - last['t'] > m * 60:
                lock()
        except Exception:
            pass
        root.after(15000, idle_watch)

    root.after(15000, idle_watch)
    return {'engine': eng, 'ctx': ctx}
