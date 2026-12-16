"""メンダコアドベンチャー 管理ツール(server.py と同じフォルダ・同じPCで、server.py を起動したまま使う)
実行: python admin_tool.py   (ドラッグ&ドロップを使うなら: pip install tkinterdnd2)
"""
VERSION = 'update35'
import sys
try:
    import tkinter  # noqa
except ImportError:
    print('tkinter が入っていません。Linux なら:  sudo apt install python3-tk   (または python3 ANTILIB.py --admin)')
    sys.exit(1)
import urllib.error
import base64, re, colorsys, collections, queue, json, os, shutil, socket, subprocess, sys, threading, time, urllib.request, webbrowser, zipfile, tkinter as tk
from tkinter import ttk, messagebox, filedialog, simpledialog
try:
    from tkinterdnd2 import TkinterDnD, DND_FILES
    Root, DND = TkinterDnD.Tk, True
except Exception:
    Root, DND = tk.Tk, False

MONO = 'Consolas' if os.name == 'nt' else 'DejaVu Sans Mono'   # Linux には Consolas が無い
D = os.path.dirname(os.path.abspath(__file__))
if D not in sys.path:
    sys.path.insert(0, D)
PORTS = {'game': 24680, 'inner': 24681, 'ws': 24682, 'admin': 24683}      # サーバーと同じ初期値


def load_ports():
    """サーバーが「いま使っている番号」(ports_used.json)→ 設定(ports.json)→ 初期値 の順に読む"""
    global GAME
    for fn in ('ports_used.json', 'ports.json'):
        try:
            with open(os.path.join(D, fn), encoding='utf-8') as fh:
                c = json.load(fh)
            for k in PORTS:
                if isinstance(c.get(k), int) and 1 <= c[k] <= 65535:
                    PORTS[k] = c[k]
            break
        except Exception:
            continue
    GAME = 'http://127.0.0.1:%d/' % PORTS['game']


load_ports()
PQ = queue.Queue()   # スレッドから画面を触らないための受け渡し箱
BUSY = set()         # 実行中の裏の仕事(同じものを重ねて動かさない)


def bg(fn, cb, key=None):
    """サーバーへの問い合わせなど「待つ仕事」を裏で動かし、結果だけを画面側(cb)に渡す。
    画面を動かす本体の流れで待つと、サーバーが遅いときに窓が固まって「応答なし」になるので、待つ処理は必ずここを通す。
    同じ key の仕事がまだ終わっていなければ、新しく始めない(遅いときに仕事が溜まらない)"""
    if key:
        if key in BUSY:
            return
        BUSY.add(key)

    def run():
        try:
            r = fn()
        except Exception as e:
            r = e

        def done():
            BUSY.discard(key)
            cb(r)
        PQ.put(done)
    threading.Thread(target=run, daemon=True).start()
import news_site, discord_link, cp_api
DATA = ('cluster.json', 'cluster_state.json', 'net.json', 'cp.json', 'discord.json', 'users.json', 'scores.json', 'stages.json', 'news.json', 'admin.key', 'items.json', 'live_archive.json', 'assets.json', 'market.json', 'streams.json')   # 更新で上書きしないデータ
SV = {'proc': None, 'st': None, 'state': 'red', 'apierr': ''}
KEY = ''
GOOD = {'key': ''}   # うまくいった管理キーを覚える


def key_list():
    """管理キー(admin.key)の候補。このフォルダ → 上のフォルダ → 隣の server.py があるフォルダの順に探す"""
    ps = [os.path.join(D, 'admin.key')]
    par = os.path.dirname(D)
    ps.append(os.path.join(par, 'admin.key'))
    try:
        for n in sorted(os.listdir(par)):
            p = os.path.join(par, n)
            if os.path.isdir(p) and os.path.exists(os.path.join(p, 'server.py')):
                ps.append(os.path.join(p, 'admin.key'))
    except OSError:
        pass
    ks = []
    for p in ps:
        try:
            k = open(p).read().strip()
        except OSError:
            continue
        if k and k not in [x for x, _ in ks]:
            ks.append((k, p))
    if GOOD['key']:
        ks.sort(key=lambda x: x[0] != GOOD['key'])
    return ks


def api_x(timeout=4, **m):
    """管理APIを呼ぶ。(結果, エラー文) を返す。エラー文は原因が分かる日本語"""
    ks = key_list()
    if not ks:
        return None, '管理キー(admin.key)が見つかりません。server.py を一度起動して admin.key を作り、この管理ツールを server.py と同じフォルダに置いてください(探した場所: %s)' % D
    last = ''
    for k, p in ks:
        m['key'] = k
        try:
            rq = urllib.request.Request('http://127.0.0.1:%d/admin' % PORTS['admin'], json.dumps(m).encode(), {'Content-Type': 'application/json'})
            r = json.loads(urllib.request.urlopen(rq, timeout=timeout).read())
        except urllib.error.URLError as e:
            if 'timed out' in str(e):
                return None, 'サーバーの応答が遅すぎます(タイムアウト)'
            return None, 'サーバー(server.py)が起動していません(127.0.0.1:%d に届きません)' % PORTS['admin']
        except Exception as e:
            return None, '管理APIの応答を読めません: %s' % e
        if r == 'auth':
            last = '管理キーが合いません。server.py と同じフォルダの admin.key を使ってください(使用した場所: %s)' % p
            continue
        GOOD['key'] = k
        if isinstance(r, str) and r.startswith('err'):
            return None, 'サーバー内部エラー: %s' % r
        if r == 'ng' or (r is None and m.get('op') in ('status', 'log', 'xframe', 'xwatch', 'kick', 'say', 'stop', 'tunnel', 'cluster', 'version')):
            return None, 'サーバーが古いようです(この操作に対応していません)。server.py を最新版に入れ替えて再起動してください'
        return r, ''
    return None, last


def api(**m):
    r, err = api_x(timeout=5, **m)
    if err:
        messagebox.showerror('接続できません', err)
        return None
    return r


root = Root()
root.title('メンダコアドベンチャー 管理ツール')
root.geometry('820x700')


def _linux_fonts():
    """Linux(antiX など)で日本語が□(豆腐)にならないよう、日本語が出るフォントを標準フォントに設定する。
    入っていなければ: sudo apt install fonts-ipafont-gothic  (または fonts-noto-cjk)"""
    if os.name == 'nt':
        return
    try:
        import tkinter.font as tkf
        have = set(tkf.families(root))
        for fam in ('Noto Sans CJK JP', 'Noto Sans JP', 'IPAexGothic', 'IPAGothic', 'IPAPGothic', 'TakaoPGothic', 'VL PGothic',
                    'Droid Sans Japanese', 'Droid Sans Fallback', 'WenQuanYi Zen Hei', 'Unifont'):
            if fam in have:
                for nm in ('TkDefaultFont', 'TkTextFont', 'TkMenuFont', 'TkHeadingFont', 'TkCaptionFont', 'TkTooltipFont', 'TkFixedFont'):
                    try:
                        tkf.nametofont(nm).configure(family=fam)
                    except Exception:
                        pass
                return
        print('日本語フォントが見つかりません。  sudo apt install fonts-ipafont-gothic')
    except Exception as e:
        print('フォント設定に失敗', e)


_linux_fonts()
import admin_extra          # パスワードロック / ステージ編集 / 🐙 MENMEN / QR
root.withdraw()
if not admin_extra.gate(root, D):
    root.destroy()
    sys.exit(0)
root.deiconify()
nb = ttk.Notebook(root)
nb.pack(fill='both', expand=True, padx=6, pady=6)

# ---------- ユーザー ----------
f1 = ttk.Frame(nb)
nb.add(f1, text='ユーザー')
tv = ttk.Treeview(f1, columns=('id', 'top', 'clear', 'stars', 'play', 'ban', 'tester', 'on'), show='headings', height=16)
for c, t, w in (('id', 'ユーザーID', 160), ('top', '最高ステージ', 100), ('clear', 'クリア数(/120)', 110), ('stars', '星', 70), ('play', 'プレイ時間(分)', 120), ('ban', 'BAN', 70), ('tester', 'テスト', 70), ('on', 'オンライン', 90)):
    tv.heading(c, text=t)
    tv.column(c, width=w)
tv.pack(fill='both', expand=True, padx=4, pady=4)


def refresh(quiet=False):
    def apply(res):
        if isinstance(res, Exception):
            return
        r, err = res
        if err:
            if not quiet:                       # 起動時は、エラーの窓を出さない
                messagebox.showerror('接続できません', err)
            return
        keep = tv.selection()
        top = tv.yview()[0]
        tv.delete(*tv.get_children())
        for u in r or []:
            tv.insert('', 'end', iid=u['id'], values=(u['id'], '%d-%d' % (u['top'] // 10 + 1, u['top'] % 10 + 1) if u.get('top', -1) >= 0 else '-', u.get('clear', 0), u['stars'], u['play'] // 60, 'BAN' if u['ban'] else '', '🧪' if u.get('tester') else '', '●' if u['online'] else ''))
        ok_ = [x for x in keep if tv.exists(x)]
        if ok_:
            tv.selection_set(ok_)
        tv.yview_moveto(top)
    bg(lambda: api_x(timeout=5, op='users'), apply, 'users')


def users_auto():       # ログイン監視: 更新ボタンを押さなくても3秒ごとに自動で更新
    try:
        if nb.select() == str(f1):
            refresh(True)
    except Exception:
        pass
    root.after(3000, users_auto)



def sel():
    s = tv.selection()
    if not s:
        messagebox.showinfo('選択', 'ユーザーを選んでください')
    return s[0] if s else None


def num(op, title, unit=1):
    i = sel()
    if i:
        v = simpledialog.askinteger(title, f'{i} の新しい値', parent=root, minvalue=0)
        if v is not None:
            api(op=op, id=i, v=v * unit)
            refresh()


def ban(flag):
    i = sel()
    if i and messagebox.askyesno('確認', f'{i} を{"BAN" if flag else "BAN解除"}しますか?'):
        api(op='ban', id=i, v=flag)
        refresh()


def tester_toggle():
    i = sel()
    if i:
        now = any(u['id'] == i and u.get('tester') for u in (api(op='users') or []))
        if messagebox.askyesno('テストユーザー', ('%s のテストユーザーを解除しますか?' if now else '%s をテストユーザーにしますか?\n(ゲームの せってい に「🛠 WEB管理画面」が出て、見るだけの管理画面を開けます)') % i):
            api(op='tester', id=i, v=0 if now else 1)
            refresh()


def open_webadmin():
    webbrowser.open('http://127.0.0.1:%d/admin/' % PORTS['game'])


def setpw():
    i = sel()
    if i:
        v = simpledialog.askstring('パスワード再設定', f'{i} の新しい(仮)パスワード', parent=root)
        if v:
            api(op='setpw', id=i, v=v)
            messagebox.showinfo('完了', '再設定しました。本人に伝えて、設定画面で変更してもらってください')


bar = ttk.Frame(f1)
bar.pack(fill='x', pady=4)
for t, cmd in (('今すぐ更新', refresh), ('星を変更', lambda: num('stars', '星の数')), ('プレイ時間を変更(分)', lambda: num('play', 'プレイ時間(分)', 60)),
               ('BAN', lambda: ban(True)), ('BAN解除', lambda: ban(False)), ('🧪 テストユーザー切替', tester_toggle), ('🌐 WEB管理画面を開く', open_webadmin), ('パスワード再設定', setpw), ('キャラ画像を削除', lambda: sel() and (api(op='clrimg', id=sel()), messagebox.showinfo('完了', '削除しました')))):
    ttk.Button(bar, text=t, command=cmd).pack(side='left', padx=3)

# ---------- お知らせ(Webサイトとして発行) ----------
f2 = ttk.Frame(nb)
nb.add(f2, text='お知らせ')
nl = ttk.Treeview(f2, columns=('id', 'ts', 'title', 'pop'), show='headings', height=5)
for c, t, w in (('id', 'ID', 100), ('ts', '日時', 140), ('title', 'タイトル', 380), ('pop', 'ログイン時に表示', 120)):
    nl.heading(c, text=t)
    nl.column(c, width=w)
nl.pack(fill='x', padx=6, pady=4)
cur = {'id': None, 'media': [], 'kind': ''}
ntitle, npop, npush = tk.StringVar(), tk.BooleanVar(value=True), tk.BooleanVar(value=True)
ndc = tk.BooleanVar(value=discord_link.cfg()['auto_news'])
ef = ttk.Frame(f2)
ef.pack(fill='both', expand=True, padx=6)
ttk.Label(ef, text='タイトル').grid(row=0, column=0, sticky='w')
ttk.Entry(ef, textvariable=ntitle).grid(row=0, column=1, sticky='ew', padx=4)
ttk.Label(ef, text='本文\n(空行=段落\n[media:1]=\n1番の画像/動画\nをその場所に)', justify='left').grid(row=1, column=0, sticky='nw')
tx = tk.Text(ef, height=9)
tx.grid(row=1, column=1, sticky='nsew', padx=4)
ttk.Label(ef, text='画像・動画').grid(row=2, column=0, sticky='nw')
ml = tk.Listbox(ef, height=4)
ml.grid(row=2, column=1, sticky='ew', padx=4)
ef.columnconfigure(1, weight=1)
ef.rowconfigure(1, weight=1)


def media_show():
    ml.delete(0, 'end')
    for i, m in enumerate(cur['media'], 1):
        ml.insert('end', '%d. [%s] %s' % (i, '動画' if news_site.media_kind(m.get('f') or m.get('src')) == 'vid' else '画像', m.get('n') or os.path.basename(m.get('src', ''))))


def madd():
    for p in filedialog.askopenfilenames(title='画像・動画を選ぶ', filetypes=[('画像・動画', ' '.join('*' + e for e in news_site.IMG + news_site.VID))]):
        if news_site.media_kind(p):
            cur['media'].append({'src': p, 'n': os.path.basename(p)})
    media_show()


def mdel():
    for i in reversed(ml.curselection()):
        del cur['media'][i]
    media_show()


def mmove(d):
    s_ = ml.curselection()
    if s_ and 0 <= s_[0] + d < len(cur['media']):
        i = s_[0]
        cur['media'][i], cur['media'][i + d] = cur['media'][i + d], cur['media'][i]
        media_show()
        ml.selection_set(i + d)


def mins():
    s_ = ml.curselection()
    if s_:
        tx.insert('insert', '\n[media:%d]\n' % (s_[0] + 1))


mb = ttk.Frame(ef)
mb.grid(row=3, column=1, sticky='w', pady=2)
for t, cmd in (('画像・動画を追加', madd), ('外す', mdel), ('↑', lambda: mmove(-1)), ('↓', lambda: mmove(1)), ('本文に差し込む', mins)):
    ttk.Button(mb, text=t, command=cmd).pack(side='left', padx=2)


def nrefresh():
    nl.delete(*nl.get_children())
    for p in news_site.load():
        nl.insert('', 'end', iid=str(p['id']), values=(p['id'], time.strftime('%Y-%m-%d %H:%M', time.localtime(p.get('ts', p['id']))), p.get('title', ''), 'ON' if p.get('popup', True) else 'OFF'))


def nnew():
    cur.update(id=None, media=[], kind='')
    ntitle.set('')
    npop.set(True)
    tx.delete('1.0', 'end')
    media_show()


def nopen(_=None):
    s_ = nl.selection()
    p = next((q for q in news_site.load() if str(q['id']) == (s_[0] if s_ else '')), None)
    if p:
        cur.update(id=p['id'], media=[dict(m) for m in p.get('media', [])], kind=p.get('kind', ''))
        ntitle.set(p.get('title', ''))
        npop.set(bool(p.get('popup', True)))
        tx.delete('1.0', 'end')
        tx.insert('1.0', p.get('body', ''))
        media_show()


def npublish():
    if not ntitle.get().strip():
        return messagebox.showinfo('入力', 'タイトルを入れてください')
    try:
        if cur['kind'] == 'html':     # HTML配信のお知らせは、題名とポップアップだけ変更(中身は「HTMLを配信」で差し替え)
            p = news_site.update_meta(cur['id'], ntitle.get(), npop.get())
        else:
            p = news_site.save_post(cur['id'], ntitle.get(), tx.get('1.0', 'end').strip(), cur['media'], npop.get())
    except Exception as e:
        return messagebox.showerror('保存できません', str(e))
    cur.update(id=p['id'], media=[dict(m) for m in p['media']])
    media_show()
    nrefresh()
    if npush.get():
        api(op='newspush')
    if ndc.get():
        dc_post(p)
    messagebox.showinfo('発行しました', 'Webサイトとして発行しました:\nhttp://127.0.0.1:%d/news/%s/\n(ゲームの「お知らせ」からも見られます)' % (PORTS['game'], p['id']))


def nhtml(path=None):
    path = path or filedialog.askopenfilename(title='配信するHTML(またはindex.htmlを含むZIP)', filetypes=[('HTML / ZIP', '*.html *.htm *.zip')])
    if not path:
        return
    try:
        p = news_site.save_html_post(cur['id'] if cur['kind'] == 'html' else None, ntitle.get(), path, npop.get())
    except Exception as e:
        return messagebox.showerror('配信できません', str(e))
    cur.update(id=p['id'], media=[], kind='html')
    ntitle.set(p['title'])
    nrefresh()
    if npush.get():
        api(op='newspush')
    if ndc.get():
        dc_post(p)
    messagebox.showinfo('発行しました', 'HTMLをそのまま配信しました:\nhttp://127.0.0.1:%d/news/%s/' % (PORTS['game'], p['id']))


def ndel():
    s_ = nl.selection()
    if s_ and messagebox.askyesno('確認', '選んだお知らせを削除しますか?(画像・動画のファイルも消えます)'):
        for i in s_:
            news_site.delete_post(int(i))
        nnew()
        nrefresh()
        api(op='newspush')


def dc_post(p):
    def run():
        ok, msg = discord_link.post_news(p)
        PQ.put(lambda: messagebox.showinfo('Discord', msg) if ok else messagebox.showwarning('Discord', msg))
    threading.Thread(target=run, daemon=True).start()


def nview():
    webbrowser.open('http://127.0.0.1:%d/news/%s/' % (PORTS['game'], cur['id']) if cur['id'] else 'http://127.0.0.1:%d/news/' % PORTS['game'])


nl.bind('<<TreeviewSelect>>', nopen)
if DND:   # HTML/ZIPをこの画面へドラッグ&ドロップでも配信できる
    for w_ in (nl, tx):
        w_.drop_target_register(DND_FILES)
        w_.dnd_bind('<<Drop>>', lambda e: nhtml(root.tk.splitlist(e.data)[0]))
ob = ttk.Frame(f2)
ob.pack(pady=4)
ttk.Checkbutton(ob, text='ログイン時にポップアップで知らせる', variable=npop).pack(side='left', padx=4)
ttk.Checkbutton(ob, text='今ログイン中の人にも今すぐ知らせる', variable=npush).pack(side='left', padx=4)
ttk.Checkbutton(ob, text='Discordにも投稿', variable=ndc).pack(side='left', padx=4)
bb = ttk.Frame(f2)
bb.pack(pady=4)
for t, cmd in (('新規作成', nnew), ('発行/更新', npublish), ('選んだお知らせを削除', ndel), ('サイトを開く', nview), ('📄 HTMLをそのまま配信', nhtml)):
    ttk.Button(bb, text=t, command=cmd).pack(side='left', padx=4)

# ---------- ステージ ----------
f3 = ttk.Frame(nb)
nb.add(f3, text='公開ステージ')
st = ttk.Treeview(f3, columns=('id', 'name', 'author', 'plays'), show='headings', height=16)
for c, t, w in (('id', 'ID', 160), ('name', 'ステージ名', 220), ('author', '作者', 160), ('plays', 'プレイ数', 80)):
    st.heading(c, text=t)
    st.column(c, width=w)
st.pack(fill='both', expand=True, padx=4, pady=4)


def refst(quiet=False):
    def apply(res):
        if isinstance(res, Exception):
            return
        r, err = res
        if err:
            if not quiet:                       # 起動時は、エラーの窓を出さない
                messagebox.showerror('接続できません', err)
            return
        st.delete(*st.get_children())
        for s in r or []:
            st.insert('', 'end', iid=s['id'], values=(s['id'], s['name'], s['author'], s['plays']))
    bg(lambda: api_x(timeout=5, op='stages'), apply, 'stages')


def delst():
    s = st.selection()
    if s and messagebox.askyesno('確認', '選んだステージを削除しますか?(元に戻せません)'):
        for i in s:
            api(op='delstage', id=i)
        refst()


b3 = ttk.Frame(f3)
b3.pack(pady=4)
ttk.Button(b3, text='更新', command=refst).pack(side='left', padx=4)
ttk.Button(b3, text='選択したステージを削除', command=delst).pack(side='left', padx=4)

# ---------- メンダーライブラリ(録画動画) ----------
f5 = ttk.Frame(nb)
nb.add(f5, text='メンダーライブラリ')
vt = ttk.Treeview(f5, columns=('f', 'ti', 'u', 'ts', 'ban'), show='headings', height=16)
for c, t, w in (('f', 'ファイル', 170), ('ti', 'タイトル', 200), ('u', '投稿者', 110), ('ts', '投稿日時', 140), ('ban', '状態', 80)):
    vt.heading(c, text=t)
    vt.column(c, width=w)
vt.pack(fill='both', expand=True, padx=4, pady=4)


def refvid(quiet=False):
    def apply(res):
        if isinstance(res, Exception):
            return
        r, err = res
        if err:
            if not quiet:                       # 起動時は、エラーの窓を出さない
                messagebox.showerror('接続できません', err)
            return
        vt.delete(*vt.get_children())
        for r in r or []:
            vt.insert('', 'end', iid=r['f'], values=(r['f'], r['ti'], r['u'], time.strftime('%Y-%m-%d %H:%M', time.localtime(r['ts'])), 'BAN中' if r['ban'] else '公開'))
    bg(lambda: api_x(timeout=5, op='recs'), apply, 'recs')


def vban(flag):
    for i in vt.selection():
        api(op='recban', f=i, v=flag)
    refvid()


def vdel():
    s = vt.selection()
    if s and messagebox.askyesno('確認', '選んだ動画を削除しますか?(ファイルも消えて元に戻せません)'):
        for i in s:
            api(op='recdel', f=i)
        refvid()


b5 = ttk.Frame(f5)
b5.pack(pady=4)
ttk.Button(b5, text='更新', command=refvid).pack(side='left', padx=4)
ttk.Button(b5, text='BAN(ライブラリから非表示)', command=lambda: vban(True)).pack(side='left', padx=4)
ttk.Button(b5, text='BAN解除', command=lambda: vban(False)).pack(side='left', padx=4)
ttk.Button(b5, text='削除', command=vdel).pack(side='left', padx=4)


# ---------- Discord連携 ----------
fd = ttk.Frame(nb)
nb.add(fd, text='Discord・Google')
dcv = {k: tk.StringVar(value=v) for k, v in discord_link.cfg().items() if k != 'auto_news'}
dauto = tk.BooleanVar(value=discord_link.cfg()['auto_news'])
for r_, (k, t) in enumerate((('webhook', 'Webhook URL(お知らせ投稿先チャンネル)'), ('invite', '公式サーバーの招待URL(https://discord.gg/…)'),
                             ('public_url', '公開URL(外から見えるゲームのURL 例 https://PC名.tailnet名.ts.net)'),
                             ('client_id', 'Discordアプリ Client ID(Discordでログインに使う)'), ('client_secret', 'Discordアプリ Client Secret'),
                             ('google_client_id', 'Google OAuth クライアントID(Googleでログインに使う)'), ('google_client_secret', 'Google OAuth クライアントシークレット'))):
    ttk.Label(fd, text=t).grid(row=r_, column=0, sticky='w', padx=8, pady=3)
    ttk.Entry(fd, textvariable=dcv[k], width=58, show='*' if k.endswith('secret') else '').grid(row=r_, column=1, padx=6)
ttk.Checkbutton(fd, text='お知らせを発行したとき、Discordにも自動で投稿する(お知らせタブのチェック初期値)', variable=dauto).grid(row=7, column=0, columnspan=2, sticky='w', padx=8, pady=4)


def dsave():
    c = {k: v.get().strip() for k, v in dcv.items()}
    c['auto_news'] = dauto.get()
    discord_link.save_cfg(c)
    ndc.set(c['auto_news'])
    messagebox.showinfo('保存', '保存しました(server.py の再起動は不要です)')


def dtest():
    dsave_quiet()
    ok, msg = discord_link.webhook({'content': '✅ メンダコアドベンチャーからのテスト投稿です'})
    (messagebox.showinfo if ok else messagebox.showwarning)('Webhookテスト', msg)


def dsave_quiet():
    c = {k: v.get().strip() for k, v in dcv.items()}
    c['auto_news'] = dauto.get()
    discord_link.save_cfg(c)


bd = ttk.Frame(fd)
bd.grid(row=8, column=0, columnspan=2, pady=6)
ttk.Button(bd, text='保存', command=dsave).pack(side='left', padx=4)
ttk.Button(bd, text='Webhookにテスト投稿', command=dtest).pack(side='left', padx=4)
ttk.Label(fd, justify='left', foreground='#444', text=(
    '【設定のしかた】\n'
    '1) お知らせ投稿: Discordのチャンネル設定 → 連携サービス → ウェブフック → 新しいウェブフック → URLをコピーして上に貼る。\n'
    '2) 公式サーバーの招待URL: サーバーに人を招待 → リンクを「期限なし」にして貼る(ゲームの「📨 招待」に出ます)。\n'
    '3) Discordでログイン: discord.com/developers/applications でアプリを作り、OAuth2 → Redirects に\n'
    '      <公開URL>/discord/callback   (公開URLが空なら http://PCのアドレス:ゲームのポート/discord/callback)\n'
    '   を登録。Client ID / Client Secret を上に貼る。Client Secret は他人に見せないでください。\n'
    '4) 公開URLを入れると、Discordの投稿に画像つきのリンクが付きます。\n'
    '5) Googleでログイン: console.cloud.google.com → APIとサービス → 認証情報 → OAuthクライアントID(ウェブアプリ)を作成。\\n'
    '      「承認済みのリダイレクトURI」に <公開URL>/google/callback を登録(公開URLが空なら http://PCのアドレス:ゲームのポート/google/callback)。\n'
    '      OAuth同意画面を設定し、できたクライアントID/シークレットを上に貼る。メールアドレスなどは取得せず、名前だけ使います。')).grid(row=9, column=0, columnspan=2, sticky='w', padx=8, pady=6)

# ---------- FGLOGIN(FGIDでログイン): 設定 / 登録サイト / URL作成 / FGID ----------
ff = ttk.Frame(nb)
nb.add(ff, text='FGLOGIN')
FG = {'base': '', 'apps': {}, 'users': []}
fg_info = tk.StringVar(value='「更新」を押すと読み込みます')
fg_en, fg_gl, fg_base = tk.BooleanVar(value=True), tk.BooleanVar(value=True), tk.StringVar()
ttk.Label(ff, textvariable=fg_info, font=('', 10, 'bold')).pack(anchor='w', padx=8, pady=(6, 2))
fr1 = ttk.Frame(ff)
fr1.pack(fill='x', padx=8)
ttk.Checkbutton(fr1, text='FGLOGINを動かす', variable=fg_en).pack(side='left')
ttk.Checkbutton(fr1, text='ゲームで「FGIDでログイン」を使う', variable=fg_gl).pack(side='left', padx=10)
ttk.Label(fr1, text='公開URL(空なら自動)').pack(side='left', padx=(10, 2))
ttk.Entry(fr1, textvariable=fg_base, width=34).pack(side='left')
ttk.Button(fr1, text='保存', command=lambda: fg_conf_save()).pack(side='left', padx=4)
ttk.Button(fr1, text='更新', command=lambda: fg_refresh()).pack(side='left')
ttk.Button(fr1, text='FGID作成ページを開く', command=lambda: webbrowser.open(FG['base'] + '/fg/') if FG['base'] else None).pack(side='left', padx=4)

ttk.Label(ff, text='登録サイト(client_id)  🐙=ゲーム自身').pack(anchor='w', padx=8, pady=(8, 0))
fta = ttk.Treeview(ff, columns=('name', 'cid', 'origins'), show='headings', height=6)
for c, t, w in (('name', 'サイト名', 170), ('cid', 'client_id', 190), ('origins', '許可オリジン', 360)):
    fta.heading(c, text=t)
    fta.column(c, width=w)
fta.pack(fill='x', padx=8, pady=2)
fb1 = ttk.Frame(ff)
fb1.pack(fill='x', padx=8)

ttk.Label(ff, text='FGID(ユーザー)').pack(anchor='w', padx=8, pady=(8, 0))
ftu = ttk.Treeview(ff, columns=('fgid', 'name', 'created'), show='headings', height=7)
for c, t, w in (('fgid', 'FGID', 190), ('name', '表示名', 190), ('created', '作成日', 160)):
    ftu.heading(c, text=t)
    ftu.column(c, width=w)
ftu.pack(fill='x', padx=8, pady=2)
fb2 = ttk.Frame(ff)
fb2.pack(fill='x', padx=8)


def fg_refresh(quiet=False):
    def apply(res):
        if isinstance(res, Exception):
            return
        (s, e1), (a, e2), (u, e3) = res
        err = e1 or e2 or e3
        if err:
            if not quiet:
                messagebox.showerror('接続できません', err)
            return
        FG.update(base=s['base'], apps={x['client_id']: x for x in a}, users=u)
        fg_info.set('サーバーのURL: %s   /   FGID %d人  登録サイト %d件' % (s['base'], s['users'], s['apps']))
        fg_en.set(s['conf']['enabled'])
        fg_gl.set(s['conf']['game_login'])
        fg_base.set(s['conf']['base_url'])
        fta.delete(*fta.get_children())
        for x in a:
            fta.insert('', 'end', iid=x['client_id'], values=(x['name'] + (' 🐙' if x['owner'] == 'system' else ''), x['client_id'], x['origins'] or ('(このサーバー)' if x['owner'] == 'system' else '')))
        ftu.delete(*ftu.get_children())
        for x in u:
            ftu.insert('', 'end', iid=x['fgid'], values=(x['fgid'], x['name'], time.strftime('%Y-%m-%d %H:%M', time.localtime(x['created'] or 0))))
    bg(lambda: (api_x(timeout=5, op='fg_status'), api_x(timeout=5, op='fg_apps'), api_x(timeout=5, op='fg_users')), apply, 'fg')


def fg_call(quiet_ok=True, **m):
    r, err = api_x(timeout=6, **m)
    if err or (isinstance(r, str) and r != 'ok'):
        messagebox.showerror('FGLOGIN', err or r)
        return None
    return r if r is not None else 'ok'


def fg_conf_save():
    if fg_call(op='fg_conf', enabled=fg_en.get(), game_login=fg_gl.get(), base_url=fg_base.get().strip()) is not None:
        fg_refresh()


def fg_sel_app():
    s = fta.selection()
    if not s:
        messagebox.showinfo('選択', '登録サイトを選んでください')
        return None
    return FG['apps'].get(s[0])


def fg_app_add():
    n = simpledialog.askstring('サイトを登録', 'サイト名')
    if not n:
        return
    o = simpledialog.askstring('サイトを登録', 'このサイトのオリジン(https://example.com 形式。カンマで複数)')
    if not o:
        return
    t = simpledialog.askstring('サイトを登録', 'ログイン画面のテーマ (auto/light/dark/sakura/ocean/forest/mendako/neon)', initialvalue='light') or 'light'
    r = fg_call(op='fg_app_save', name=n, origins=o, design={'theme': t})
    if isinstance(r, dict):
        fg_refresh()
        messagebox.showinfo('登録しました', 'client_id: %s\n「URL・埋め込みコード」で、ログインURLとHTMLを作れます。' % r['client_id'])


def fg_app_edit():
    a = fg_sel_app()
    if not a:
        return
    n = simpledialog.askstring('編集', 'サイト名', initialvalue=a['name'])
    if not n:
        return
    o = a['origins']
    if a['owner'] != 'system':
        o = simpledialog.askstring('編集', '許可オリジン(カンマ区切り)', initialvalue=a['origins'])
        if not o:
            return
    d = dict(a.get('design') or {})
    d['theme'] = simpledialog.askstring('編集', 'テーマ', initialvalue=d.get('theme', 'light')) or d.get('theme', 'light')
    d['logo'] = simpledialog.askstring('編集', 'ロゴ(絵文字 または https://画像URL。空で無し)', initialvalue=d.get('logo', '')) or ''
    d['title'] = simpledialog.askstring('編集', 'ログイン画面のタイトル(空ならFGLOGIN)', initialvalue=d.get('title', '')) or ''
    if fg_call(op='fg_app_save', client_id=a['client_id'], name=n, origins=o, design=d) is not None:
        fg_refresh()


def fg_app_del():
    a = fg_sel_app()
    if a and messagebox.askyesno('削除', '「%s」の登録を削除しますか?\n(この client_id でのログインは使えなくなります)' % a['name']):
        if fg_call(op='fg_app_del', client_id=a['client_id']) is not None:
            fg_refresh()


def fg_text_win(title, rows):
    """URLなどをまとめて見せて、1つずつコピーできる窓。rows = [(見出し, 文字列, 複数行か)]"""
    w = tk.Toplevel(root)
    w.title(title)
    w.geometry('760x520')
    for cap, val, multi in rows:
        ttk.Label(w, text=cap).pack(anchor='w', padx=8, pady=(8, 0))
        fr = ttk.Frame(w)
        fr.pack(fill='x', padx=8)
        if multi:
            e = tk.Text(fr, height=11, font=(MONO, 9), wrap='word')
            e.insert('1.0', val)
        else:
            e = ttk.Entry(fr)
            e.insert(0, val)
        e.pack(side='left', fill='x', expand=True)

        def cp(v=val):
            root.clipboard_clear()
            root.clipboard_append(v)
        ttk.Button(fr, text='コピー', command=cp).pack(side='left', padx=4)


def fg_urls():
    a = fg_sel_app()
    if not a:
        return
    o = ''
    if a['owner'] != 'system' and ',' in a['origins']:
        o = simpledialog.askstring('URL作成', 'どのオリジン用のURLにしますか?', initialvalue=a['origins'].split(',')[0]) or ''
    r = fg_call(op='fg_urls', client_id=a['client_id'], origin=o)
    if not isinstance(r, dict):
        return
    rows = [('ログイン画面のURL(許可オリジン: %s)' % r['origin'], r['login_url'], False)]
    if r.get('game_url'):
        rows.append(('ゲームのURL', r['game_url'], False))
    rows += [('FGID作成・サイト登録ページ', r['home_url'], False), ('SDK(ボタンのスクリプト)', r['sdk_url'], False),
             ('サイトのHTMLに貼る埋め込みコード', r['snippet'], True), ('本人確認(サイトのサーバーから呼ぶ)', r['userinfo_url'], False)]
    fg_text_win('URL・埋め込みコード: ' + a['name'], rows)


def fg_sel_user():
    s = ftu.selection()
    if not s:
        messagebox.showinfo('選択', 'FGIDを選んでください')
        return None
    return s[0]


def fg_user_add():
    f = simpledialog.askstring('FGIDを作る', 'FGID(英数字と_ 3〜20文字)')
    if not f:
        return
    n = simpledialog.askstring('FGIDを作る', '表示名(空ならFGIDと同じ)') or f
    p = simpledialog.askstring('FGIDを作る', 'パスワード(6文字以上)', show='*')
    if p and fg_call(op='fg_user_add', fgid=f, name=n, pw=p) is not None:
        fg_refresh()


def fg_user_pw():
    f = fg_sel_user()
    p = f and simpledialog.askstring('パスワード再設定', '%s の新しいパスワード(6文字以上)' % f, show='*')
    if p and fg_call(op='fg_user_pw', fgid=f, pw=p) is not None:
        messagebox.showinfo('完了', '変更しました(そのFGIDの古いログインは無効になりました)')


def fg_user_del():
    f = fg_sel_user()
    if f and messagebox.askyesno('削除', '%s を削除しますか?' % f):
        if fg_call(op='fg_user_del', fgid=f) is not None:
            fg_refresh()


def fg_user_link():
    f = fg_sel_user()
    r = f and fg_call(op='fg_userlink', fgid=f)
    if isinstance(r, dict):
        fg_text_win('ゲームのログインURL: ' + f, [('このURLを開くと、ゲームに %s でログインします(1回だけ・%d分間有効。他の人に渡さないでください)' % (f, r['minutes']), r['url'], False)])


for t_, fn_ in (('サイトを登録', fg_app_add), ('編集', fg_app_edit), ('削除', fg_app_del), ('URL・埋め込みコードを作る', fg_urls)):
    ttk.Button(fb1, text=t_, command=fn_).pack(side='left', padx=3, pady=3)
for t_, fn_ in (('FGIDを作る', fg_user_add), ('パスワード再設定', fg_user_pw), ('削除', fg_user_del), ('ゲームのログインURLを作る', fg_user_link)):
    ttk.Button(fb2, text=t_, command=fn_).pack(side='left', padx=3, pady=3)
ttk.Label(ff, foreground='#444', justify='left', text=(
    '【使い方】\n'
    '・ゲームの「FGIDでログイン」: 「ゲームで…を使う」にチェック → 保存。ゲームのログイン画面にボタンが出ます(はじめての人はアカウントが自動で作られます)。\n'
    '・他のサイトにも使う: 「サイトを登録」でオリジンを登録 → client_id が発行されます → 「URL・埋め込みコードを作る」で、貼るHTMLとログインURLができます。\n'
    '・公開URLは、Discordタブの公開URL(または「外から入る」のURL)が自動で使われます。固定したいときは上の欄に入れて保存。\n'
    '・FGIDのデータは fglogin.db に保存されます(バックアップするときはこのファイルも)。')).pack(anchor='w', padx=8, pady=8)
nb.bind('<<NotebookTabChanged>>', lambda e: fg_refresh(True) if nb.select() == str(ff) else None, add='+')

# ---------- 接続・ゲーム確認(状態の丸 / 確認 / ゲームを開く) ----------
fm = ttk.Frame(nb)
nb.insert(0, fm, text='接続・ゲーム確認')
nb.select(fm)
HIST = collections.deque(maxlen=6)

top = ttk.Frame(fm)
top.pack(fill='x', padx=8, pady=6)
dot = tk.Canvas(top, width=64, height=64, highlightthickness=0)
dot.pack(side='left')
mtxt = tk.StringVar(value='確認中…')
ttk.Label(top, textvariable=mtxt, font=('', 13, 'bold'), wraplength=560, justify='left').pack(side='left', padx=10)
chk = tk.StringVar()
ttk.Label(fm, textvariable=chk, justify='left').pack(anchor='w', padx=10)
cnt = tk.StringVar()
ttk.Label(fm, textvariable=cnt).pack(anchor='w', padx=10, pady=2)
ttk.Label(fm, foreground='#555', text='● 赤=接続できない  ● 黄=誰もいないが入れる  ● 緑=人がいて通信が安定  ● 虹=通信が安定していて、誰かがゲーム(ステージ)をプレイ中').pack(anchor='w', padx=10)
sv_ = ttk.Treeview(fm, columns=('id', 'where', 'play'), show='headings', height=5)
for c, t, w in (('id', 'ログイン中の人', 200), ('where', 'いる場所', 200), ('play', 'ゲームをプレイ中', 140)):
    sv_.heading(c, text=t)
    sv_.column(c, width=w)
sv_.pack(fill='x', padx=8, pady=4)
WHERE = {'menu': 'メニュー', 'hub': '3Dルーム', 'lobby': 'みんなでスタート(待機)', 'play': 'ゲーム中', 'town': '3Dタウン'}
lg = tk.Text(fm, height=9, font=(MONO, 9), state='disabled')
lg.pack(fill='both', expand=True, padx=8, pady=2)


def api_q(**m):
    r, err = api_x(timeout=3, **m)
    SV['apierr'] = err
    return None if err else r


def ws_check(port=None):
    """WebSocketの握手(101)ができるか確認。ミリ秒を返す"""
    port = port or PORTS['ws']
    t0 = time.time()
    try:
        s = socket.create_connection(('127.0.0.1', port), timeout=3)
        s.settimeout(3)
        s.sendall(('GET / HTTP/1.1\r\nHost: 127.0.0.1:%d\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                   'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n' % port).encode())
        ok = b' 101 ' in s.recv(200)
        s.close()
        return ok, int((time.time() - t0) * 1000)
    except Exception:
        return False, 0


def http_check():
    """ゲーム配信(8000)の確認。だめなときは、理由を SV['httperr'] にのこす(ただ「届かない」と出さない)"""
    t0 = time.time()
    try:
        ok = urllib.request.urlopen('http://127.0.0.1:%d/' % PORTS['game'], timeout=3).status == 200
        SV['httperr'] = ''
        return ok, int((time.time() - t0) * 1000)
    except urllib.error.HTTPError as e:
        SV['httperr'] = ('サーバーは動いていますが、ゲームの画面(index.html)を返せません(HTTP %d)。'
                         'index.html・addon.js・town_plus.js が server.py と同じフォルダに入っているか、確認してください' % e.code)
    except Exception as e:
        SV['httperr'] = 'ポート%dに つながりません(%s)。server.py を起動し直すか、ほかのソフトが %d を使っていないか 確認してください' % (PORTS['game'], getattr(e, 'reason', e), PORTS['game'])
    return False, 0


def probe():
    load_ports()          # サーバーが番号を かえて 起動しなおしても ついていく
    t0 = time.time()
    st = api_q(op='status')
    a_ms = int((time.time() - t0) * 1000)
    h, h_ms = http_check()
    w, w_ms = ws_check()
    res = {'api': (st is not None, a_ms), 'http': (h, h_ms), 'ws': (w, w_ms), 'st': st, 'err': SV['apierr']}
    res['log'] = api_q(op='log', n=200) if st is not None else None       # ログも裏で取る(画面の側で待たない)
    return res


LASTLOG = [None]


def apply_probe(r):
    if isinstance(r, Exception):
        return
    ok = r['api'][0] and r['http'][0] and r['ws'][0]
    HIST.append((ok, max(r['api'][1], r['http'][1], r['ws'][1])))
    stable = len(HIST) >= 3 and all(o for o, _ in HIST) and max(ms for _, ms in HIST) < 400
    st = r['st'] or {}
    on, pl = st.get('online', 0), st.get('playing', 0)
    if not ok:
        state, msg = 'red', '🔴 接続できない: ' + ', '.join(n for n, k in (('管理API', 'api'), ('ゲーム配信(%d)' % PORTS['game'], 'http'), ('通信(%d)' % PORTS['ws'], 'ws')) if not r[k][0]) + ' に届きません\n原因: ' + (r.get('err') or (SV.get('httperr') if not r['http'][0] and r['api'][0] and r['ws'][0] else '') or 'server.py が起動していないか、別のフォルダで動いています') + '\nこの管理ツールのフォルダ: ' + D
    elif on == 0:
        state, msg = 'yellow', '🟡 誰も入っていませんが、入れます(サーバー・通信は正常)'
    elif not stable:
        state, msg = 'yellow', '🟡 人はいますが、通信がまだ安定していません(確認中/遅い)'
    elif pl > 0:
        state, msg = 'rainbow', '🌈 通信が安定していて、%d人がゲームをプレイ中!' % pl
    else:
        state, msg = 'green', '🟢 %d人がいて、通信は安定しています(3Dルーム/タウン/メニュー)' % on
    SV['state'] = state
    SV['sess'] = st.get('sessions', [])
    xd_refresh()
    mtxt.set(msg)
    f = lambda k, n: '%s %s %dms' % ('✔' if r[k][0] else '✘', n, r[k][1])
    chk.set('  '.join((f('api', '管理API'), f('http', 'ゲーム配信:%d' % PORTS['game']), f('ws', '通信:%d' % PORTS['ws']))))
    cnt.set('接続 %d / ログイン中 %d / プレイ中 %d / 部屋 %d / 稼働 %d分 / Discord認証 %s' % (st.get('conn', 0), on, pl, st.get('rooms', 0), st.get('up', 0) // 60, 'ON' if st.get('dc') else '未設定') if r['st'] else '(サーバーに接続できません)')
    sv_.delete(*sv_.get_children())
    for e in st.get('sessions', []):
        sv_.insert('', 'end', iid=e['id'], values=(e['id'], WHERE.get(e['where'], e['where']), 'はい' if e['playing'] else ''))
    L = r.get('log')
    if L is not None and L != LASTLOG[0]:          # 変わったときだけ書き換える(毎回の書き換えも重い)
        LASTLOG[0] = L
        lg.config(state='normal')
        lg.delete('1.0', 'end')
        lg.insert('end', '\n'.join(L))
        lg.see('end')
        lg.config(state='disabled')


COL = {'red': '#e5383b', 'yellow': '#fcc419', 'green': '#2fb344'}


def draw_dot():
    dot.delete('all')
    s = SV['state']
    if s == 'rainbow':
        ph = (time.time() * 120) % 360
        for k in range(12):
            h = ((ph + k * 30) % 360) / 360
            dot.create_arc(4, 4, 60, 60, start=k * 30 + ph, extent=31, fill='#%02x%02x%02x' % tuple(int(v * 255) for v in colorsys.hsv_to_rgb(h, .85, 1)), outline='')
        dot.create_oval(20, 20, 44, 44, fill='#fff', outline='')
    else:
        dot.create_oval(4, 4, 60, 60, fill=COL[s], outline='#222', width=2)
    root.after(70, draw_dot)


def pump():
    try:
        while True:
            PQ.get_nowait()()
    except queue.Empty:
        pass
    root.after(250, pump)


def tick_probe():
    bg(probe, apply_probe, 'probe')
    root.after(3000, tick_probe)


def srv_start():
    if SV['proc'] and SV['proc'].poll() is None:
        return messagebox.showinfo('起動中', 'この管理ツールから起動したサーバーがすでに動いています')
    if api_q(op='status') is not None:
        return messagebox.showinfo('起動中', 'サーバーはすでに起動しています')
    srv_start_quiet()
    messagebox.showinfo('起動', 'サーバーを起動しました(数秒で緑/黄になります)')


def srv_running():
    return SV['proc'] is not None and SV['proc'].poll() is None


def srv_stop(ask=True):
    """どこで起動したサーバーでも止める(管理APIの stop で、保存してから終了)"""
    if srv_running():
        if ask and not messagebox.askyesno('確認', 'サーバーを停止します。接続中の人は切断されます。よろしいですか?'):
            return False
        SV['proc'].terminate()
        return True
    if api_q(op='status') is None:
        messagebox.showinfo('停止', 'サーバーは動いていません')
        return False
    if ask and not messagebox.askyesno('確認', 'サーバーを停止します。接続中の人は切断されます。よろしいですか?\n(データは保存してから止まります)'):
        return False
    api_q(op='stop')
    return True


def srv_restart():
    """サーバー自身に「保存して、同じフォルダの server.py を新しく起動し直す」を頼む。古いサーバーで使えないときは、止めて起動し直す"""
    if api_q(op='status') is None and not srv_running():
        return srv_start()
    if not messagebox.askyesno('確認', 'サーバーを再起動します(新しいファイルを読み込みます)。\nいまログインしている人は、いったん切れます。よろしいですか?'):
        return
    r, err = api_x(op='restart')
    if not err:
        return messagebox.showinfo('再起動', '数秒で、新しい版でサーバーが起動し直されます。\n「バージョン」タブで、動作中の版を確認してください。')
    if srv_stop(ask=False):          # 古いサーバーは restart を知らないので、止めて起動し直す
        root.after(2500, srv_start_quiet)


def srv_start_quiet():
    if api_q(op='status') is None:
        SV['proc'] = subprocess.Popen([sys.executable, os.path.join(D, 'server.py')], cwd=D, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))


def on_close():
    if srv_running():
        r = messagebox.askyesnocancel('終了', 'この管理ツールから起動したサーバーも止めますか?\n(はい=止める / いいえ=動かしたまま)')
        if r is None:
            return
        if r:
            SV['proc'].terminate()
    root.destroy()


root.protocol('WM_DELETE_WINDOW', on_close)


GAME = 'http://127.0.0.1:%d/' % PORTS['game']


def open_here():
    """Python(pywebview)の窓の中でゲームを開く。デバッグ表示つき(?debug=1)"""
    if os.name != 'nt' and sys.platform != 'darwin':    # Linux: pywebview は重い(GTK/Qt が必要)ので、ふつうのブラウザで開く
        webbrowser.open(GAME + '?debug=1')
        return
    try:
        import webview  # noqa
    except ImportError:
        if messagebox.askyesno('部品が必要です', 'ゲームをこの中で開くには pywebview が必要です。\nいまインストールしますか?(ネット接続が必要)'):
            r = subprocess.run([sys.executable, '-m', 'pip', 'install', 'pywebview'], capture_output=True, text=True)
            if r.returncode:
                return messagebox.showerror('失敗', (r.stderr or r.stdout)[-600:])
        else:
            return
    code = "import webview;webview.create_window('メンダコアドベンチャー(確認用)','%s?debug=1',width=1100,height=700);webview.start()" % GAME
    subprocess.Popen([sys.executable, '-c', code], cwd=D)


def kick():
    s_ = sv_.selection()
    if s_ and messagebox.askyesno('確認', '%s を切断しますか?' % s_[0]):
        api_q(op='kick', id=s_[0])


def say():
    t_ = simpledialog.askstring('全員にメッセージ', 'ゲーム画面の上に表示する短い文(120字まで)', parent=root)
    if t_:
        api_q(op='say', text=t_)


bm = ttk.Frame(fm)
bm.pack(pady=4)
for t, cmd in (('🎮 この中でゲームを開く(デバッグ表示つき)', open_here), ('🌐 ブラウザで開く', lambda: webbrowser.open(GAME)), ('▶ サーバー起動', srv_start),
               ('⏹ サーバー停止', srv_stop), ('🔁 再起動', srv_restart), ('選んだ人を切断', kick), ('全員にメッセージ', say)):
    ttk.Button(bm, text=t, command=cmd).pack(side='left', padx=3)
draw_dot()
pump()
tick_probe()
root.after(1500, users_auto)


# ---------- Xデバッグ(プレイ中の映像を見る) ----------
fx = ttk.Frame(nb)
nb.insert(1, fx, text='Xデバッグ')
ttk.Label(fx, wraplength=780, justify='left', text='ログイン中の人を選んで「映像を見る」。その人のゲーム画面と状態(FPS・ステージ・位置・通信・エラー)が見られます。\n'
          '見ている間、その人の画面には「👁 管理者が画面を確認中」と表示されます。映像に対応しているのは通常のゲーム画面で、3Dルーム/タウンは状態のみです。').pack(anchor='w', padx=8, pady=6)
xl = ttk.Treeview(fx, columns=('id', 'where', 'play'), show='headings', height=12)
for c, t, w in (('id', 'ログイン中の人', 220), ('where', 'いる場所', 220), ('play', 'ゲームをプレイ中', 140)):
    xl.heading(c, text=t)
    xl.column(c, width=w)
xl.pack(fill='both', expand=True, padx=8, pady=4)


def xd_refresh():
    sel = xl.selection()
    xl.delete(*xl.get_children())
    for e in sorted(SV.get('sess', []), key=lambda e: not e['playing']):
        xl.insert('', 'end', iid=e['id'], values=(e['id'], WHERE.get(e['where'], e['where']), '● プレイ中' if e['playing'] else ''))
    if sel and xl.exists(sel[0]):
        xl.selection_set(sel[0])


class XView:
    def __init__(s, uid):
        s.uid, s.alive, s.last, s.frozen, s.zoom, s.b64, s.busy = uid, True, 0, False, 2, '', False
        s.w = tk.Toplevel(root)
        s.w.title('Xデバッグ - ' + uid)
        s.img = tk.Label(s.w, text='映像を待っています…', bg='#000', fg='#fff', width=60, height=14)
        s.img.pack(padx=6, pady=6)
        s.info = tk.StringVar()
        ttk.Label(s.w, textvariable=s.info, justify='left', font=(MONO, 9)).pack(anchor='w', padx=8)
        bb_ = ttk.Frame(s.w)
        bb_.pack(pady=4)
        s.pb = ttk.Button(bb_, text='⏸ 一時停止', command=s.pause)
        s.pb.pack(side='left', padx=3)
        ttk.Button(bb_, text='🔍 大きさ切替', command=s.size).pack(side='left', padx=3)
        ttk.Button(bb_, text='📷 画像を保存', command=s.save).pack(side='left', padx=3)
        s.w.protocol('WM_DELETE_WINDOW', s.close)
        s.poll()

    def poll(s):
        if not s.alive:
            return
        if not s.busy:
            s.busy = True
            threading.Thread(target=lambda: PQ.put(lambda r=api_q(op='xframe', id=s.uid, last=s.last): s.show(r)), daemon=True).start()
        s.w.after(350, s.poll)

    def show(s, r):
        s.busy = False
        if not s.alive:
            return
        if r is None:
            s.info.set('サーバーに届きません: ' + (SV.get('apierr') or '原因不明(管理ツールの「接続・ゲーム確認」を見てください)'))
            return
        i_ = r.get('info', {})
        if r.get('img') and not s.frozen:
            s.b64, s.last = r['img'], r.get('ts', 0)
            try:
                ph = tk.PhotoImage(data=s.b64)
                ph = ph.zoom(s.zoom) if s.zoom > 1 else ph
                s.img.configure(image=ph, text='', width=0, height=0)
                s.img.image = ph
            except Exception as e:
                s.info.set('映像を表示できません: %s' % e)
        L = ['%s  %s' % (s.uid, '(オフライン)' if not r.get('online') else '場所: ' + WHERE.get(r.get('where'), r.get('where', '')))]
        age = r.get('age', -1)
        L.append('映像: ' + ('待機中…(この画面は映像に対応していない場合があります)' if age < 0 else '%.1f秒前' % age if age > 2 else 'ライブ'))
        if i_:
            st_ = i_.get('st', -1)
            L.append('FPS %s  通信 %s  画面 %sx%s  コントローラー %s' % (i_.get('fps', '?'), ['接続中', 'OK', '閉じ中', '切断'][min(3, int(i_.get('ws', 3)))], i_.get('w', '?'), i_.get('h', '?'), 'あり' if i_.get('pad') else 'なし'))
            if st_ is not None and st_ >= 0:
                L.append('ステージ %d-%d  タイム %s秒  位置 (%s, %s)  %s%s' % (st_ // 10 + 1, st_ % 10 + 1, i_.get('tm', '?'), i_.get('x', '?'), i_.get('y', '?'), 'みんなで ' if i_.get('multi') else '', '中断中' if i_.get('pause') else ''))
            L.append('画面: %s / %s' % (i_.get('scr', ''), i_.get('vis', '')))
            L.append('端末: ' + str(i_.get('ua', ''))[:90])
            for e in i_.get('err', []):
                L.append('⚠ ' + e)
        s.info.set('\n'.join(L))

    def pause(s):
        s.frozen = not s.frozen
        s.pb.config(text='▶ 再開' if s.frozen else '⏸ 一時停止')

    def size(s):
        s.zoom = 1 if s.zoom == 2 else 2
        if s.b64:
            ph = tk.PhotoImage(data=s.b64)
            ph = ph.zoom(s.zoom) if s.zoom > 1 else ph
            s.img.configure(image=ph, text='', width=0, height=0)
            s.img.image = ph

    def save(s):
        if not s.b64:
            return messagebox.showinfo('保存', 'まだ映像がありません')
        p = filedialog.asksaveasfilename(defaultextension='.png', initialfile='%s_%d.png' % (s.uid, int(time.time())), filetypes=[('PNG', '*.png')])
        if p:
            with open(p, 'wb') as f:
                f.write(base64.b64decode(s.b64))

    def close(s):
        s.alive = False
        threading.Thread(target=lambda: api_q(op='xwatch', id=s.uid, on=0), daemon=True).start()
        s.w.destroy()


VIEWS = {}


def xd_open(_=None):
    s_ = xl.selection()
    if not s_:
        return messagebox.showinfo('選択', '見る人を選んでください')
    v = VIEWS.get(s_[0])
    if v and v.alive:
        v.w.lift()
    else:
        VIEWS[s_[0]] = XView(s_[0])


xl.bind('<Double-1>', xd_open)
ttk.Button(fx, text='▶ 映像を見る(選んだ人)', command=xd_open).pack(pady=6)

# ---------- バージョン(全ファイルの版 / 動作中の版 / 遊んでいる人の版 / 更新履歴) ----------
fv = ttk.Frame(nb)
nb.insert(2, fv, text='バージョン')
vsum = tk.StringVar(value='確認中…')
ttk.Label(fv, textvariable=vsum, font=('', 12, 'bold'), wraplength=780, justify='left').pack(anchor='w', padx=10, pady=6)
vt = ttk.Treeview(fv, columns=('f', 'disk', 'run', 'st'), show='headings', height=8)
for c, t, w in (('f', 'ファイル', 150), ('disk', 'ディスク上の版', 120), ('run', '動作中の版', 150), ('st', '状態', 330)):
    vt.heading(c, text=t)
    vt.column(c, width=w)
vt.pack(fill='x', padx=8)
vp = ttk.Treeview(fv, columns=('id', 'cv', 'st'), show='headings', height=5)
for c, t, w in (('id', 'いまログイン中の人', 170), ('cv', '画面の版(html/addon)', 200), ('st', '状態', 380)):
    vp.heading(c, text=t)
    vp.column(c, width=w)
vp.pack(fill='x', padx=8, pady=6)
vlog = tk.Text(fv, height=9, state='disabled', font=('', 9))
vlog.pack(fill='both', expand=True, padx=8, pady=2)
VF = ('server.py', 'app_api.py', 'sync_merge.py', 'gamepack.py', 'qrgen.py', 'menmen.py', 'admin_extra.py', 'ext_server.py', 'news_site.py', 'discord_link.py', 'cp_api.py', 'portmux.py', 'tunnel.py', 'cluster.py', 'webadmin.py', 'fg_auth.py', 'admin_tool.py', 'town_plus.py', 'index.html', 'addon.js', 'town_plus.js')
CORE = ('server.py', 'app_api.py', 'sync_merge.py', 'gamepack.py', 'qrgen.py', 'menmen.py', 'admin_extra.py', 'ext_server.py', 'webadmin.py', 'fg_auth.py', 'admin_tool.py', 'town_plus.py', 'index.html', 'addon.js', 'town_plus.js')   # 一緒に更新するファイル(それ以外は古い版のままでも警告しない)
WEBF = ('index.html', 'addon.js', 'town_plus.js')
VRX = {'index.html': r'name="mendako-version" content="([^"]+)"', 'addon.js': r"MENDAKO_ADDON='([^']+)'", 'town_plus.js': r"TP_VERSION='([^']+)'"}


def vparse(f, text):
    mo = re.search(VRX.get(f, r"(?m)^VERSION = '([^']+)'"), text or '')
    return mo.group(1) if mo else None


def vnum(v):
    mo = re.search(r'(\d+)$', v or '')
    return int(mo.group(1)) if mo else -1


def disk_text(f):
    try:
        with open(os.path.join(D, f), encoding='utf-8', errors='ignore') as fh:
            return fh.read()
    except OSError:
        return None


def ver_probe():
    info, _ = api_x(op='version', timeout=3)
    served = {}
    for f in WEBF:
        try:
            served[f] = vparse(f, urllib.request.urlopen('http://127.0.0.1:%d/' % PORTS['game'] + f, timeout=3).read().decode('utf-8', 'ignore'))
        except Exception:
            served[f] = None
    return info, served


def ver_apply(info, served):
    disk = {f: vparse(f, disk_text(f)) for f in VF}
    latest = max([vnum(v) for f, v in disk.items() if f in CORE] + [0])
    vt.delete(*vt.get_children())
    bad = 0
    for f in VF:
        d = disk[f]
        if f in ('admin_tool.py', 'qrgen.py', 'menmen.py', 'admin_extra.py'):      # 管理ツールと いっしょに うごく 部品
            run = VERSION
        elif f in WEBF:
            run = served.get(f) or ('(停止中)' if info is None else '(取得できません)')
        else:
            run = info['mods'].get(f) if info else '(サーバー停止中)'
        if disk_text(f) is None:
            st, bad_ = '❌ ファイルがありません(入れ替えてください)', 1
        elif vnum(d) < latest and f in CORE:
            st, bad_ = '⚠ 古い版です(update%d に入れ替えてください)' % latest, 1
        elif run and run[0] != '(' and run != d:
            st, bad_ = '🔁 動作中は古い版です(%s を再起動してください)' % ('管理ツール' if f == 'admin_tool.py' else 'server.py'), 1
        elif info and f in info.get('stale', []):
            st, bad_ = '🔁 起動後にファイルが変わっています(server.py を再起動してください)', 1
        elif f in WEBF:
            st, bad_ = '✅ 最新(配信中)' if run == d else '— サーバー停止中のため配信は未確認', 0
        else:
            st, bad_ = ('✅ 最新' if run == d else '— サーバー停止中のため動作中は未確認'), 0
        bad += bad_
        vt.insert('', 'end', values=(f, d or '(版なし=古い版)', run or '-', st))
    vsum.set(('✅ すべて最新です(update%d)' % latest if not bad else '⚠ 更新が必要なものがあります(%d件)。最新は update%d です' % (bad, latest)) +
             ('' if info else '\nサーバーが動いていないため、動作中の版は確認できません: ' + (SV.get('apierr') or '')) + (
                 '\n動いているサーバー: %s (PID %s, Python %s, 起動 %s)\n使っているPython: %s' % (info.get('script', info['dir']), info.get('pid', '?'), info['py'],
                                                                                   time.strftime('%m/%d %H:%M', time.localtime(info.get('started', 0))), info.get('exe', '?')) if info else '') + (
                 '\n⚠ 動いているサーバーは、この管理ツールとは別のフォルダのものです!\n   管理ツール: %s\n   サーバー  : %s\n   → サーバーのフォルダにファイルを入れ替えるか、そちらのサーバーを止めてこのフォルダで起動し直してください。' % (D, info['dir'])
                 if info and os.path.normcase(os.path.abspath(info['dir'])) != os.path.normcase(os.path.abspath(D)) else ''))
    try:
        cpv = re.search(r"VER = '([^']+)'", open(os.path.join(D, 'cardputer', 'mapi.py'), encoding='utf-8').read()).group(1)
        vt.insert('', 'end', values=('cardputer/ (アプリ)', cpv, ','.join(sorted({e.get('ver', '') for e in cp_api.keys() if e.get('ver')})) or '-', 'ℹ 端末の版は、端末がつながったときに記録されます'))
    except Exception:
        pass
    vp.delete(*vp.get_children())
    for e in SV.get('sess', []):
        cv = e.get('cv', '')
        want = '%s/%s' % (disk.get('index.html'), disk.get('addon.js'))
        st = '不明(古い版の可能性。再読み込みで直ります)' if not cv else ('✅ 最新' if cv == want else '⚠ 古い版です(ページの再読み込みが必要)')
        vp.insert('', 'end', values=(e['id'], cv or '-', st))
    t_ = disk_text('CHANGELOG.txt') or '(CHANGELOG.txt がありません)'
    vlog.config(state='normal')
    vlog.delete('1.0', 'end')
    vlog.insert('end', t_)
    vlog.config(state='disabled')


def ver_go():
    bg(ver_probe, lambda r: ver_apply(*r) if not isinstance(r, Exception) else None, 'ver')


def ver_tick():
    ver_go()
    root.after(10000, ver_tick)


def ver_reload_all():
    if messagebox.askyesno('確認', 'いまログイン中の全員に「ページを再読み込みしてください」と表示しますか?'):
        api_q(op='say', text='新しい版があります。ページを再読み込みしてください')


bv = ttk.Frame(fv)
bv.pack(pady=4)
ttk.Button(bv, text='🔄 いま確認', command=ver_go).pack(side='left', padx=4)
ttk.Button(bv, text='📢 全員に再読み込みを促す', command=ver_reload_all).pack(side='left', padx=4)
ttk.Button(bv, text='🔄 サーバーを再起動(新しい版を読み込む)', command=srv_restart).pack(side='left', padx=4)
ver_tick()

# ---------- 🌐 サーバー・ポート(ほかのアプリとぶつからない番号 / メンメン・たぬたぬ・SKP) ----------
fpt = ttk.Frame(nb)
nb.insert(2, fpt, text='🌐 サーバー・ポート')
ttk.Label(fpt, text='■ ポート番号(ほかのアプリと ぶつからないようにする)', font=('TkDefaultFont', 11, 'bold')).pack(anchor='w', padx=10, pady=(10, 2))
pt_mode = tk.StringVar(value='fixed')
_pr = ttk.Frame(fpt)
_pr.pack(anchor='w', padx=14)
ttk.Radiobutton(_pr, text='自分で決める(固定)', variable=pt_mode, value='fixed').pack(side='left', padx=4)
ttk.Radiobutton(_pr, text='自動で空いている番号を探す', variable=pt_mode, value='auto').pack(side='left', padx=4)
pt_v = {}
_pg = ttk.Frame(fpt)
_pg.pack(anchor='w', padx=14, pady=4)
for _i, (_k, _lb) in enumerate((('game', 'ゲーム(ブラウザで開く番号)'), ('inner', '内部HTTP'), ('ws', '通信(WebSocket)'), ('admin', '管理API'))):
    pt_v[_k] = tk.StringVar(value=str(PORTS[_k]))
    ttk.Label(_pg, text=_lb).grid(row=_i, column=0, sticky='w', padx=4, pady=2)
    ttk.Entry(_pg, textvariable=pt_v[_k], width=8).grid(row=_i, column=1, padx=4)
pt_now = tk.StringVar(value='')
ttk.Label(fpt, textvariable=pt_now, foreground='#555').pack(anchor='w', padx=14)


def pt_load():
    try:
        with open(os.path.join(D, 'ports.json'), encoding='utf-8') as fh:
            c = json.load(fh)
    except Exception:
        c = {}
    pt_mode.set('auto' if c.get('mode') == 'auto' else 'fixed')
    for k in pt_v:
        pt_v[k].set(str(c.get(k, PORTS[k])))
    try:
        with open(os.path.join(D, 'ports_used.json'), encoding='utf-8') as fh:
            u = json.load(fh)
        pt_now.set('いま サーバーが使っている番号: ゲーム %s / 内部HTTP %s / 通信 %s / 管理 %s' % (u.get('game'), u.get('inner'), u.get('ws'), u.get('admin')))
    except Exception:
        pt_now.set('(サーバーがまだ起動していないか、ports_used.json がありません)')


def pt_save():
    try:
        c = {'mode': pt_mode.get()}
        nums = []
        for k in ('game', 'inner', 'ws', 'admin'):
            n = int(pt_v[k].get().strip())
            if not 1024 <= n <= 65535:
                raise ValueError(k)
            c[k] = n
            nums.append(n)
        if len(set(nums)) != 4:
            messagebox.showerror('ポート', '4つとも ちがう番号にしてください')
            return
        c['note'] = '1024〜65535。mode=auto のときは、ぶつかったら つぎの空き番号を探します。サーバーを再起動すると反映されます。'
        with open(os.path.join(D, 'ports.json'), 'w', encoding='utf-8') as fh:
            json.dump(c, fh, ensure_ascii=False, indent=1)
        messagebox.showinfo('ポート', '保存しました。サーバーを再起動すると反映されます。\n(ルーター・Tailscale・Cloudflare・アプリのアドレスも、新しいゲーム番号に合わせてください)')
        pt_load()
    except ValueError:
        messagebox.showerror('ポート', '1024〜65535 の数字を入れてください')
    except Exception as e:
        messagebox.showerror('ポート', str(e))


ttk.Button(fpt, text='💾 ポートを保存', command=pt_save).pack(anchor='w', padx=14, pady=4)

ttk.Separator(fpt).pack(fill='x', padx=10, pady=8)
ttk.Label(fpt, text='■ サーバーえらび(ゲームを始めるとき、通信が速いサーバーを えらべます)', font=('TkDefaultFont', 11, 'bold')).pack(anchor='w', padx=10)
ttk.Label(fpt, text='3台とも 同じ内容の servers.json を置いてください。URLが空で、このサーバーでもない行は、えらぶ画面に出ません。', foreground='#555').pack(anchor='w', padx=14)
sv_self = tk.StringVar(value='menmen')
sv_name, sv_url = {}, {}
_sg = ttk.Frame(fpt)
_sg.pack(anchor='w', padx=14, pady=4)
ttk.Label(_sg, text='このPC').grid(row=0, column=0)
ttk.Label(_sg, text='なまえ').grid(row=0, column=1)
ttk.Label(_sg, text='アドレス(例 https://xxx.ts.net  または  http://192.168.1.5:24680)').grid(row=0, column=2, sticky='w')
for _i, (_id, _nm) in enumerate((('menmen', 'メンメン'), ('tanu', 'たぬたぬ'), ('skp', 'SKP'))):
    ttk.Radiobutton(_sg, variable=sv_self, value=_id).grid(row=_i + 1, column=0)
    sv_name[_id] = tk.StringVar(value=_nm)
    sv_url[_id] = tk.StringVar(value='')
    ttk.Entry(_sg, textvariable=sv_name[_id], width=12).grid(row=_i + 1, column=1, padx=4, pady=2)
    ttk.Entry(_sg, textvariable=sv_url[_id], width=64).grid(row=_i + 1, column=2, padx=4)


def sv_load():
    try:
        with open(os.path.join(D, 'servers.json'), encoding='utf-8') as fh:
            c = json.load(fh)
    except Exception:
        return
    if c.get('self') in sv_url:
        sv_self.set(c['self'])
    for r in c.get('servers', []):
        if r.get('id') in sv_url:
            sv_name[r['id']].set(r.get('name') or sv_name[r['id']].get())
            sv_url[r['id']].set(r.get('url', ''))


def sv_save():
    rows = []
    for i in ('menmen', 'tanu', 'skp'):
        u = sv_url[i].get().strip().rstrip('/')
        if u and not re.match(r'^https?://', u):
            messagebox.showerror('サーバー', '%s のアドレスは http:// か https:// で始めてください' % sv_name[i].get())
            return
        rows.append({'id': i, 'name': sv_name[i].get().strip() or i, 'url': u})
    try:
        with open(os.path.join(D, 'servers.json'), 'w', encoding='utf-8') as fh:
            json.dump({'self': sv_self.get(), 'servers': rows}, fh, ensure_ascii=False, indent=1)
        messagebox.showinfo('サーバー', '保存しました(再起動なしで、つぎに開いたときから反映されます)。\n3台とも同じ servers.json にしてください(「このPC」の印だけ、台ごとに変えます)。')
    except Exception as e:
        messagebox.showerror('サーバー', str(e))


ttk.Button(fpt, text='💾 サーバーを保存', command=sv_save).pack(anchor='w', padx=14, pady=4)
pt_load()
sv_load()

# ---------- 📦 アプリ用ゲーム一式(1つの ファイルに まとめる) ----------
fpk = ttk.Frame(nb)
nb.insert(3, fpk, text='📦 アプリ用ゲーム一式')
ttk.Label(fpk, text='■ ゲームの ファイルを 1つ(.mdk)に まとめる', font=('TkDefaultFont', 11, 'bold')).pack(anchor='w', padx=10, pady=(10, 2))
ttk.Label(fpk, justify='left', foreground='#555', text=(
    '画面(index.html など)・曲・ジャケット・server.py などを、1つの ファイルに します。\n'
    'ユーザーデータ(users.json)・管理キー(admin.key)・設定ファイルは 入りません。\n'
    '・アプリに入れる:  アプリの「📴 オフライン」→「📥 ファイルから いれる」で この .mdk を えらぶ(1回で ぜんぶ 入ります)\n'
    '・APKの中に入れる:  python3 tools/sync_assets.py  できた.mdk   (APKを ビルドする前に)')).pack(anchor='w', padx=14, pady=(0, 6))
pk_out = tk.StringVar(value=os.path.join(D, 'mendako_game_pack.mdk'))
_po = ttk.Frame(fpk)
_po.pack(anchor='w', padx=14, fill='x')
ttk.Label(_po, text='保存先').pack(side='left')
ttk.Entry(_po, textvariable=pk_out, width=70).pack(side='left', padx=4)
pk_msg = tk.StringVar(value='')
pk_list = tk.Text(fpk, height=14, width=100, state='disabled')


def pk_pick():
    p = filedialog.asksaveasfilename(initialdir=os.path.dirname(pk_out.get()) or D, initialfile='mendako_game_pack.mdk',
                                     defaultextension='.mdk', filetypes=[('メンダコ ゲーム一式', '*.mdk')])
    if p:
        pk_out.set(p)


def pk_show(txt):
    pk_list.config(state='normal')
    pk_list.delete('1.0', 'end')
    pk_list.insert('end', txt)
    pk_list.config(state='disabled')


def pk_work():
    import gamepack
    out = pk_out.get().strip()
    if not out:
        raise ValueError('保存先を 入れてください')
    n, sz = gamepack.build(D, out, VERSION)
    bad = gamepack.verify(out)                # つくった ものを もういちど 読んで たしかめる
    man = gamepack.read_manifest(out)
    lines = ['%-34s %9.1f KB' % (f['n'], f['s'] / 1024) for f in man['files']]
    return n, sz, bad, out, '\n'.join(lines)


def pk_done(r):
    if isinstance(r, Exception):
        pk_msg.set('❌ ' + str(r))
        messagebox.showerror('ゲーム一式', str(r))
        return
    n, sz, bad, out, lines = r
    if bad:
        pk_msg.set('⚠ 作ったあとの かくにんで 問題: ' + ', '.join(bad[:3]))
    else:
        pk_msg.set('✅ %d ファイル / %.1f MB  →  %s   (かくにん OK)' % (n, sz / 1048576, out))
    pk_show(lines)


def pk_go():
    pk_msg.set('作っています…')
    bg(pk_work, pk_done, 'pack')


def pk_open():
    d0 = os.path.dirname(pk_out.get()) or D
    try:
        if os.name == 'nt':
            os.startfile(d0)
        elif sys.platform == 'darwin':
            subprocess.Popen(['open', d0])
        else:
            subprocess.Popen(['xdg-open', d0])
    except Exception as e:
        messagebox.showinfo('フォルダ', d0 + '\n\n(自動では ひらけませんでした: %s)' % e)


_pb = ttk.Frame(fpk)
_pb.pack(anchor='w', padx=14, pady=6)
ttk.Button(_pb, text='📦 ゲーム一式を 作る', command=pk_go).pack(side='left', padx=2)
ttk.Button(_pb, text='保存先を えらぶ…', command=pk_pick).pack(side='left', padx=2)
ttk.Button(_pb, text='📂 フォルダを ひらく', command=pk_open).pack(side='left', padx=2)
ttk.Label(fpk, textvariable=pk_msg, wraplength=900, justify='left').pack(anchor='w', padx=14)
pk_list.pack(anchor='w', padx=14, pady=4)
pk_show('(「作る」を おすと、入る ファイルの 一覧が ここに 出ます)')

# ---------- 📂 読み込み場所(どこのファイルを使っているか) ----------
floc = ttk.Frame(nb)
nb.insert(1, floc, text='📂 読み込み場所')
loc_sum = tk.StringVar(value='確認中…')
ttk.Label(floc, textvariable=loc_sum, wraplength=1100, justify='left', font=('TkDefaultFont', 11, 'bold')).pack(anchor='w', padx=10, pady=6)
loc_t = ttk.Treeview(floc, columns=('item', 'path', 'st'), show='headings', height=24)
for _c, _t, _w in (('item', '項目', 190), ('path', '場所(読み込んでいるファイル)', 760), ('st', '状態', 300)):
    loc_t.heading(_c, text=_t)
    loc_t.column(_c, width=_w, anchor='w')
loc_t.tag_configure('bad', foreground='#c8324a')
loc_t.tag_configure('ok', foreground='#1a7f37')
loc_t.pack(fill='both', expand=True, padx=8, pady=4)


def loc_same(a, b):
    return os.path.normcase(os.path.abspath(a)) == os.path.normcase(os.path.abspath(b))


def loc_apply(info):
    loc_t.delete(*loc_t.get_children())

    def add(item, path, st, tag=''):
        loc_t.insert('', 'end', values=(item, path, st), tags=(tag,) if tag else ())
    add('管理ツール(このアプリ)', os.path.abspath(__file__), 'この管理ツールの フォルダ: ' + D)
    if not info:
        loc_sum.set('🔴 サーバーが動いていない(または つながらない)ため、サーバー側の場所は わかりません\n' + (SV.get('apierr') or ''))
        for f in VF:
            p = os.path.join(D, f)
            add('(ディスク) ' + f, p, '✅ あります' if os.path.exists(p) else '❌ ありません', '' if os.path.exists(p) else 'bad')
        return
    sd = info.get('dir', '')
    same = loc_same(sd, D)
    loc_sum.set(('✅ 管理ツールと サーバーは 同じフォルダです\n' if same else '⚠ 管理ツールと サーバーは ちがうフォルダです!\n') +
                '管理ツール: %s\nサーバー  : %s\n(ゲームの画面・データは、サーバーのフォルダから 読み込まれます)' % (D, sd))
    add('サーバー本体(動作中)', info.get('script', ''), 'PID %s / Python %s' % (info.get('pid', '?'), info.get('py', '?')), '' if same else 'bad')
    add('Python', info.get('exe', ''), '作業フォルダ: ' + str(info.get('cwd', '')))
    add('ゲーム画面を配る フォルダ', info.get('web_root', sd), '%d番ポートで 配信中' % PORTS['game'] if SV.get('state') != 'red' else '配信が 確認できません')
    for nm, p in sorted((info.get('paths') or {}).items()):
        if nm == 'server.py':
            continue
        if not p:
            add('部品 ' + nm, '(読み込まれていません)', '— 必要なら サーバーと同じフォルダに おいてください' if nm != 'websockets' else '❌ 未導入', 'bad' if nm in ('websockets', 'app_api.py', 'webadmin.py', 'fg_auth.py', 'town_plus.py') else '')
        elif nm == 'websockets':
            add('部品 ' + nm, p, '✅ 導入ずみ(ライブラリ)', 'ok')
        elif loc_same(os.path.dirname(p), sd):
            add('部品 ' + nm, p, '✅ サーバーと 同じフォルダ', 'ok')
        else:
            add('部品 ' + nm, p, '⚠ ほかのフォルダから 読み込んでいます', 'bad')
    for e in info.get('data', []):
        if e['size'] < 0:
            add('データ ' + e['name'], e['path'], '❌ ありません', 'bad' if e['name'] == 'users.json' else '')
        else:
            add('データ ' + e['name'], e['path'], '%s バイト / 更新 %s' % (format(e['size'], ','), time.strftime('%m/%d %H:%M', time.localtime(e['mtime']))))
    for e in info.get('web', []):
        if e['size'] < 0:
            add('画面 ' + e['name'], e['path'], '❌ ありません(この場所に おいてください)', 'bad' if e['name'] in ('index.html', 'addon.js', 'town_plus.js') else '')
        else:
            add('画面 ' + e['name'], e['path'], '✅ あります(%s バイト / 更新 %s)' % (format(e['size'], ','), time.strftime('%m/%d %H:%M', time.localtime(e['mtime']))), 'ok')
    if SV.get('httperr'):
        add('ゲーム配信(%d)' % PORTS['game'], 'http://127.0.0.1:%d/' % PORTS['game'], SV['httperr'], 'bad')


def loc_go():
    bg(lambda: api_x(op='version', timeout=3)[0], lambda r: loc_apply(r if not isinstance(r, Exception) else None), 'loc')


def loc_open_folder():
    try:
        if os.name == 'nt':
            os.startfile(D)
        elif sys.platform == 'darwin':
            subprocess.Popen(['open', D])
        else:
            subprocess.Popen(['xdg-open', D])
    except Exception as e:
        messagebox.showinfo('フォルダ', D + '\n\n(自動では ひらけませんでした: %s)' % e)


def loc_copy():
    root.clipboard_clear()
    root.clipboard_append('\n'.join('%s\t%s\t%s' % loc_t.item(i)['values'] for i in loc_t.get_children()))


def loc_tick():
    loc_go()
    root.after(8000, loc_tick)


_bl = ttk.Frame(floc)
_bl.pack(pady=4)
ttk.Button(_bl, text='🔄 いま確認', command=loc_go).pack(side='left', padx=4)
ttk.Button(_bl, text='📂 この管理ツールの フォルダを ひらく', command=loc_open_folder).pack(side='left', padx=4)
ttk.Button(_bl, text='📋 表を コピー(相談用)', command=loc_copy).pack(side='left', padx=4)
loc_tick()

# ---------- Cardputer ADV(端末のペアリング) ----------
fp = ttk.Frame(nb)
nb.insert(3, fp, text='Cardputer')
pcode = tk.StringVar(value='----')
purl = tk.StringVar()
ttk.Label(fp, wraplength=780, justify='left', text='Cardputer ADV から、外のWi-Fiでもこのサーバーを管理したり、ステージを遊んだりできます。\n'
          '1) 下で「ペアリングコードを発行」  2) Cardputer の「管理 > ペアリング / サーバーURL」で、公開URLとコードを入力  → つながると、端末が下の一覧に出ます。').pack(anchor='w', padx=10, pady=6)
ttk.Label(fp, text='Cardputerに入力するURL:').pack(anchor='w', padx=10)
ttk.Entry(fp, textvariable=purl, width=70, state='readonly').pack(anchor='w', padx=10, pady=2)
ttk.Label(fp, textvariable=pcode, font=(MONO, 28, 'bold'), foreground='#c8324a').pack(pady=4)


def cp_newcode():
    pcode.set(cp_api.new_pair(10) + '   (10分間・1回だけ使えます)')


bpc = ttk.Frame(fp)
bpc.pack()
ttk.Button(bpc, text='🔑 ペアリングコードを発行', command=cp_newcode).pack(side='left', padx=4)
cpl = ttk.Treeview(fp, columns=('name', 'id', 'last', 'ver'), show='headings', height=6)
for c, t, w in (('name', '端末の名前', 200), ('id', 'ID', 100), ('last', '最後につながった', 200), ('ver', 'アプリの版', 100)):
    cpl.heading(c, text=t)
    cpl.column(c, width=w)
cpl.pack(fill='x', padx=10, pady=8)
cpinfo = tk.StringVar()
ttk.Label(fp, textvariable=cpinfo, justify='left', foreground='#444', wraplength=780).pack(anchor='w', padx=10)


FF = [0, False]


def cp_refresh():
    sel = cpl.selection()
    cpl.delete(*cpl.get_children())
    now = time.time()
    for e in cp_api.keys():
        last = e.get('last', 0)
        ago = '未接続' if not last else ('%d秒前' % (now - last) if now - last < 120 else '%d分前' % ((now - last) // 60) if now - last < 7200 else time.strftime('%m/%d %H:%M', time.localtime(last)))
        cpl.insert('', 'end', iid=e['id'], values=(e.get('name', ''), e['id'], ago, e.get('ver', '')))
    if sel and cpl.exists(sel[0]):
        cpl.selection_set(sel[0])
    pu = discord_link.cfg()['public_url']
    purl.set(pu or '(公開URLが未設定です。「Discord・Google」タブの公開URLに、外から見えるURL(https://…)を入れてください)')
    if time.time() - FF[0] > 60:                       # PATHの検索は少し重いので、1分に1回だけ
        FF[0], FF[1] = time.time(), bool(__import__('shutil').which('ffmpeg'))
    mp3 = sum(1 for n in cp_api.TRK if os.path.exists(os.path.join(D, n)))
    cpinfo.set('BGM: サーバーにあるmp3 %d/13曲 / ffmpeg %s → %s' % (mp3, '✔ あり' if FF[1] else '✘ なし', 'Cardputerで鳴らせます(自動でWAVに変換)' if FF[1] and mp3 else 'ffmpegを入れると、Cardputerでもゲームの曲が鳴らせます(なくても、ピコピコ音のBGMになります)'))
    root.after(5000, cp_refresh)


def cp_revoke():
    s_ = cpl.selection()
    if s_ and messagebox.askyesno('確認', 'この端末を解除しますか?(その端末は管理できなくなります)'):
        cp_api.revoke(s_[0])
        cp_refresh_once()


def cp_refresh_once():
    cpl.delete(*cpl.get_children())
    for e in cp_api.keys():
        cpl.insert('', 'end', iid=e['id'], values=(e.get('name', ''), e['id'], '', e.get('ver', '')))


ttk.Button(fp, text='選んだ端末を解除', command=cp_revoke).pack(pady=4)
# --- UIFlow2 用ランチャー: URLとWi-Fiを入れた状態でコピーできる ---
lf = ttk.LabelFrame(fp, text=' UIFlow2 で入れる(コピーして UIFlow2 のコード編集に貼り、Run Always) ')
lf.pack(fill='x', padx=10, pady=6)
lurl, lss, lpw = tk.StringVar(), tk.StringVar(), tk.StringVar()
for r_, (lbl, var, sh) in enumerate((('サーバーのURL(空なら上の公開URL)', lurl, ''), ('Wi-Fiの名前(最初のインストール用)', lss, ''), ('Wi-Fiのパスワード', lpw, '*'))):
    ttk.Label(lf, text=lbl).grid(row=r_, column=0, sticky='w', padx=6, pady=2)
    ttk.Entry(lf, textvariable=var, width=46, show=sh).grid(row=r_, column=1, padx=6)


def cp_launcher():
    url = lurl.get().strip() or discord_link.cfg()['public_url']
    if not url:
        return messagebox.showinfo('URLが必要です', 'サーバーのURLを入れるか、「Discord・Google」タブの公開URLを設定してください。\n同じWi-Fi内だけなら http://PCのIP:ゲームのポート でも使えます。')
    try:
        txt = cp_api.build_launcher(url, lss.get().strip(), lpw.get())
    except Exception as e:
        return messagebox.showerror('作れません', str(e))
    root.clipboard_clear()
    root.clipboard_append(txt)
    root.update()
    messagebox.showinfo('コピーしました', 'ランチャーをコピーしました。\nUIFlow2(uiflow2.m5stack.com)でCardputerをつなぎ、コード編集に切り替えて、全部消して貼り付け →「Run Always」。')


def cp_launcher_save():
    url = lurl.get().strip() or discord_link.cfg()['public_url']
    p = filedialog.asksaveasfilename(defaultextension='.py', initialfile='mendako_launcher.py', filetypes=[('Python', '*.py')])
    if p and url:
        with open(p, 'w', encoding='utf-8') as f:
            f.write(cp_api.build_launcher(url, lss.get().strip(), lpw.get()))


bl = ttk.Frame(lf)
bl.grid(row=3, column=0, columnspan=2, pady=4)
ttk.Button(bl, text='📋 UIFlow用ランチャーをコピー', command=cp_launcher).pack(side='left', padx=4)
ttk.Button(bl, text='ファイルに保存', command=cp_launcher_save).pack(side='left', padx=4)
cp_refresh()

# ---------- 外から入る(Tailscale なし: Cloudflare Tunnel) ----------
fo = ttk.Frame(nb)
nb.insert(4, fo, text='外から入る')
ostate, ourl, omsg, oconf = tk.StringVar(), tk.StringVar(), tk.StringVar(), tk.BooleanVar()
ttk.Label(fo, wraplength=800, justify='left', text='Tailscale なしで、いろいろな端末(スマホ・別の場所のPC)からログイン・プレイ・全機能を使えるようにします。\n'
          'Cloudflare Tunnel(無料・アカウント不要)で https の公開URLを作り、ブラウザでそのURLを開くだけで遊べます。3Dルーム・タウン・ライブ・音声もそのまま使えます。').pack(anchor='w', padx=10, pady=8)
ttk.Label(fo, textvariable=ostate, font=('', 12, 'bold')).pack(anchor='w', padx=10)
ttk.Label(fo, text='公開URL(みんなに教えるアドレス):').pack(anchor='w', padx=10, pady=(8, 0))
ttk.Entry(fo, textvariable=ourl, width=70, state='readonly', font=(MONO, 11)).pack(anchor='w', padx=10, pady=2)
ttk.Label(fo, textvariable=omsg, foreground='#a33', wraplength=800, justify='left').pack(anchor='w', padx=10, pady=2)


TURN_LOADED = [False]


def o_refresh():
    bg(lambda: api_q(op='tunnel'), o_apply, 'o_ref')
    root.after(2500, o_refresh)


def o_apply(r):
    if isinstance(r, Exception):
        return
    if r is None:
        ostate.set(SV.get('apierr') or 'サーバーに届きません(server.py を起動してください)')
    else:
        st = {'stopped': '⏹ 停止中', 'starting': '⏳ 準備中…', 'running': '🟢 公開中', 'error': '🔴 エラー'}.get(r['state'], r['state'])
        ostate.set('状態: %s   cloudflared: %s' % (st, 'あり' if r['have'] else 'なし'))
        ourl.set(r['url'] or r.get('public_url', ''))
        dl = r.get('DL', {})
        omsg.set(('ダウンロード中 %d%%' % dl.get('pct', 0)) if dl.get('busy') else (dl.get('err') or r['msg'] or ''))
        oconf.set(r['conf']['tunnel'])
        if not TURN_LOADED[0]:                       # TURNの保存済みの値は、最初の1回だけ入れる
            TURN_LOADED[0] = True
            ice = r['conf'].get('ice') or []
            if ice:
                turn_u.set(ice[0].get('urls', ''))
                turn_n.set(ice[0].get('username', ''))
                turn_p.set(ice[0].get('credential', ''))


def o_dl():
    r_ = api_q(op='tunnel')
    if r_ is None:
        return messagebox.showinfo('サーバー', 'サーバーに届きません')
    if not r_['asset']:
        return messagebox.showinfo('Mac', 'Macは、ターミナルで  brew install cloudflared  を実行してください')
    if messagebox.askyesno('確認', 'Cloudflare公式(GitHub)から cloudflared をダウンロードします。よろしいですか?'):
        api_q(op='tunnel_dl')


def o_start():
    r, err = api_x(op='tunnel_start')
    if err:
        messagebox.showwarning('開始できません', err)


def o_auto():
    api_q(op='netconf', tunnel=oconf.get())


def o_copy():
    if ourl.get():
        root.clipboard_clear()
        root.clipboard_append(ourl.get())


bo = ttk.Frame(fo)
bo.pack(pady=6)
for t, cmd in (('⬇ cloudflared をダウンロード', o_dl), ('▶ 公開を開始', o_start), ('⏹ 停止', lambda: api_q(op='tunnel_stop')), ('📋 URLをコピー', o_copy)):
    ttk.Button(bo, text=t, command=cmd).pack(side='left', padx=4)
ttk.Checkbutton(fo, text='server.py を起動したら、自動で公開を開始する', variable=oconf, command=o_auto).pack(anchor='w', padx=10, pady=4)
ttk.Label(fo, wraplength=800, justify='left', foreground='#444', text=(
    '【知っておくこと】\n'
    '・無料のクイックトンネルのURLは、開始するたびに変わります(稼働の保証もありません)。ずっと同じURLにしたいときは、自分のドメインを使う Cloudflare Tunnel(名前つき)か、'
    'ルーターのポート開放 + DDNS を使い、そのURLを「Discord・Google」タブの公開URLに入れてください。\n'
    '・公開すると、URLを知っている人は誰でもゲームを開けます。管理者のWEB管理画面は管理キーが必要で、失敗が続くと一時的にロックされます。\n'
    '・別のネットワーク同士のビデオ/音声(P2P)は、通信環境によってつながらないことがあります(TURNサーバーを使うと改善します)。')).pack(anchor='w', padx=10, pady=6)
turn_u, turn_n, turn_p = tk.StringVar(), tk.StringVar(), tk.StringVar()
tf = ttk.LabelFrame(fo, text=' TURNサーバー(任意): 別のネットワーク同士の音声・ビデオ中継がつながらないときに ')
tf.pack(fill='x', padx=10, pady=6)
for r_, (lbl, var, sh) in enumerate((('TURNのURL (turn:…)', turn_u, ''), ('ユーザー名', turn_n, ''), ('パスワード', turn_p, '*'))):
    ttk.Label(tf, text=lbl).grid(row=r_, column=0, sticky='w', padx=6, pady=2)
    ttk.Entry(tf, textvariable=var, width=50, show=sh).grid(row=r_, column=1, padx=6)


def turn_save():
    ice = [{'urls': turn_u.get().strip(), 'username': turn_n.get().strip(), 'credential': turn_p.get()}] if turn_u.get().strip() else []
    r, err = api_x(op='netconf', ice=ice)
    messagebox.showinfo('保存', '保存しました(開いているゲームの画面は、読み込み直すと反映されます)') if not err else messagebox.showerror('保存できません', err)


ttk.Button(tf, text='保存', command=turn_save).grid(row=3, column=1, sticky='w', padx=6, pady=4)
o_refresh()

# ---------- メイン/サブの同期 ----------
fc2 = ttk.Frame(nb)
nb.insert(5, fc2, text='同期(メイン/サブ)')
crole, cname, curl, ckey = tk.StringVar(value='main'), tk.StringVar(), tk.StringVar(), tk.StringVar()
cint, cfail = tk.StringVar(value='30'), tk.StringVar(value='180')
cauto, crec, cstand = tk.BooleanVar(), tk.BooleanVar(value=True), tk.BooleanVar()
cstat = tk.StringVar()
ttk.Label(fc2, wraplength=800, justify='left', text='メイン機器のデータ(ユーザー・記録・ステージ・お知らせ・録画など)を、サブサーバーへ自動で同期します(メイン→サブの一方向・差分だけ)。\n'
          'メインが止まったら、サブをメインに昇格できます(自動も可)。待機中のサブは、ログインを受け付けず、トップページをメインへ案内します。').pack(anchor='w', padx=10, pady=6)
rf = ttk.Frame(fc2)
rf.pack(anchor='w', padx=10)
ttk.Label(rf, text='この機器の役割:').pack(side='left')
ttk.Radiobutton(rf, text='メイン(データの本体)', variable=crole, value='main').pack(side='left', padx=6)
ttk.Radiobutton(rf, text='サブ(メインのコピー・待機)', variable=crole, value='sub').pack(side='left', padx=6)
gf = ttk.Frame(fc2)
gf.pack(anchor='w', padx=10, pady=6)
for r_, (lbl, var, sh) in enumerate((('この機器の名前', cname, ''), ('メインのURL(サブのとき)', curl, ''), ('同期キー(メインと同じ)', ckey, ''), ('同期の間隔(秒)', cint, ''), ('メインが止まって何秒で自動昇格', cfail, ''))):
    ttk.Label(gf, text=lbl).grid(row=r_, column=0, sticky='w', pady=2)
    ttk.Entry(gf, textvariable=var, width=52, show=sh).grid(row=r_, column=1, padx=6)
ttk.Checkbutton(fc2, text='メインが止まったら、サブを自動でメインにする(自動昇格)', variable=cauto).pack(anchor='w', padx=10)
ttk.Checkbutton(fc2, text='録画(rec フォルダ)も同期する(大きいので、不要ならOFF)', variable=crec).pack(anchor='w', padx=10)
ttk.Checkbutton(fc2, text='待機中のサブでも、ログイン・プレイを受け付ける(同期で上書きされる変更があります)', variable=cstand).pack(anchor='w', padx=10)
ttk.Label(fc2, textvariable=cstat, justify='left', wraplength=800, foreground='#064').pack(anchor='w', padx=10, pady=6)
c_loaded = [False]


def c_refresh():
    bg(lambda: api_q(op='cluster'), c_apply, 'c_ref')
    root.after(3000, c_refresh)


def c_apply(r):
    if isinstance(r, Exception):
        return
    if r is None:
        cstat.set(SV.get('apierr') or 'サーバーに届きません')
    else:
        cf, st = r['conf'], r['status']
        if not c_loaded[0]:
            c_loaded[0] = True
            crole.set(cf['role'])
            cname.set(cf['name'])
            curl.set(cf['main_url'])
            ckey.set(cf['key'])
            cint.set(str(cf['interval']))
            cfail.set(str(cf['fail_after']))
            cauto.set(cf['auto_failover'])
            crec.set(cf['sync_rec'])
            cstand.set(cf['standby_login'])
        ago = lambda t: ('%d秒前' % (time.time() - t)) if t else 'まだ'
        L = ['現在: ' + ('メイン' if cf['role'] == 'main' else 'サブ(待機中)')]
        if cf['role'] == 'sub':
            L.append('最後の同期: %s / 取り込んだ数 %d(計%d) / %s' % (ago(st['last_ok']), st['changed'], st['total'], '⚠ ' + st['err'] if st['err'] else '正常'))
        else:
            L.append('つながっているサブ: ' + (', '.join('%s(%d秒前・%s)' % (p['name'], p['ago'], p['ver']) for p in r['peers']) or 'なし'))
            if r['conflict']:
                L.append('⚠ 他にもメインがいます(両方がメインになっています)。片方をサブにしてください')
        cstat.set('\n'.join(L))


def c_save():
    try:
        iv, fa = int(cint.get()), int(cfail.get())
    except ValueError:
        return messagebox.showinfo('入力', '秒数は数字で入れてください')
    if crole.get() == 'sub' and (not curl.get().strip() or not ckey.get().strip()):
        return messagebox.showinfo('入力', 'サブにするには、メインのURLと同期キーが必要です(メインの画面で「キーを作る」→コピー)')
    if crole.get() == 'sub' and not messagebox.askyesno('確認', 'この機器をサブにします。メインのデータで上書きされます(古い版は cluster_backup に3つまで残ります)。よろしいですか?'):
        return
    r, err = api_x(op='cluster_set', role=crole.get(), name=cname.get().strip()[:30], main_url=curl.get().strip(), key=ckey.get().strip(), interval=iv, fail_after=fa,
                   auto_failover=cauto.get(), sync_rec=crec.get(), standby_login=cstand.get())
    messagebox.showinfo('保存', '保存しました') if not err else messagebox.showerror('保存できません', err)


def c_newkey():
    r, err = api_x(op='cluster_newkey')
    if err:
        return messagebox.showerror('作れません', err)
    ckey.set(r)
    root.clipboard_clear()
    root.clipboard_append(r)
    messagebox.showinfo('同期キー', 'キーを作ってコピーしました。サブの「同期キー」に貼ってください。\n(以前のキーでは同期できなくなります)')


def c_promote():
    if messagebox.askyesno('確認', 'この機器をメインにします。元のメインがまだ動いているなら、そちらを止めるかサブにしてください(両方メインだとデータが食い違います)。'):
        api_q(op='cluster_promote')
        c_loaded[0] = False


bc = ttk.Frame(fc2)
bc.pack(pady=4)
for t, cmd in (('💾 保存', c_save), ('🔑 キーを作る(メイン用)', c_newkey), ('🔄 いますぐ同期', lambda: api_q(op='cluster_sync')), ('⬆ この機器をメインにする', c_promote)):
    ttk.Button(bc, text=t, command=cmd).pack(side='left', padx=4)
c_refresh()

# ---------- AIアシスタント(Gemini など) ----------
fa = ttk.Frame(nb)
nb.add(fa, text='AI(Gemini等)')
AIF = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'admin_ai.json')   # APIキーはこのPCのこのファイルにだけ保存(サーバーには送りません)
try:
    AIC = json.load(open(AIF, encoding='utf-8'))
except Exception:
    AIC = {}
AIH = []   # 会話の履歴 [(role, text)]
ai_prov = tk.StringVar(value=AIC.get('prov', 'Gemini'))
ai_key = tk.StringVar(value=AIC.get('key', ''))
ai_model = tk.StringVar(value=AIC.get('model', 'gemini-2.5-flash'))
ai_url = tk.StringVar(value=AIC.get('url', 'https://api.openai.com/v1/chat/completions'))
r0 = ttk.Frame(fa); r0.pack(fill='x', padx=8, pady=4)
ttk.Label(r0, text='AI').pack(side='left'); ttk.Combobox(r0, textvariable=ai_prov, values=('Gemini', 'OpenAI互換'), width=11, state='readonly').pack(side='left', padx=4)
ttk.Label(r0, text='モデル').pack(side='left'); ttk.Entry(r0, textvariable=ai_model, width=22).pack(side='left', padx=4)
ttk.Label(r0, text='APIキー').pack(side='left'); ttk.Entry(r0, textvariable=ai_key, width=34, show='*').pack(side='left', padx=4)
r1 = ttk.Frame(fa); r1.pack(fill='x', padx=8)
ttk.Label(r1, text='OpenAI互換のURL').pack(side='left'); ttk.Entry(r1, textvariable=ai_url, width=60).pack(side='left', padx=4)


def ai_save():
    AIC.update(prov=ai_prov.get(), key=ai_key.get().strip(), model=ai_model.get().strip(), url=ai_url.get().strip())
    try:
        json.dump(AIC, open(AIF, 'w', encoding='utf-8'), ensure_ascii=False)
        try:
            os.chmod(AIF, 0o600)
        except Exception:
            pass
    except Exception as e:
        messagebox.showerror('AI', '保存できません: %s' % e)


ttk.Button(r1, text='設定を保存', command=ai_save).pack(side='left', padx=6)
ai_out = tk.Text(fa, height=20, wrap='word', state='disabled'); ai_out.pack(fill='both', expand=True, padx=8, pady=6)
ai_in = tk.Text(fa, height=4, wrap='word'); ai_in.pack(fill='x', padx=8)


def ai_show(who, txt):
    ai_out.config(state='normal'); ai_out.insert('end', '【%s】\n%s\n\n' % (who, txt)); ai_out.see('end'); ai_out.config(state='disabled')


def ai_call(hist, prov, key, model, url):
    """AIに聞く(待つ仕事なので bg から呼ぶ)。返り値: 返事の文字列"""
    if prov == 'Gemini':
        body = {'contents': [{'role': 'user' if r == 'u' else 'model', 'parts': [{'text': t}]} for r, t in hist]}
        rq = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent' % model,
                                    data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': key})
        d = json.load(urllib.request.urlopen(rq, timeout=60))
        return ''.join(p.get('text', '') for p in d['candidates'][0]['content']['parts'])
    body = {'model': model, 'messages': [{'role': 'user' if r == 'u' else 'assistant', 'content': t} for r, t in hist]}
    rq = urllib.request.Request(url, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key})
    return json.load(urllib.request.urlopen(rq, timeout=60))['choices'][0]['message']['content']


def ai_ask(text, show=None):
    if not ai_key.get().strip():
        return messagebox.showinfo('AI', 'APIキーを入れて「設定を保存」を押してください。\nGeminiのキーは https://aistudio.google.com/apikey で作れます')
    ai_save()
    AIH.append(('u', text)); ai_show('あなた', show or text); ai_show('AI', '…考え中')
    snap = list(AIH)

    def done(r):
        ai_out.config(state='normal'); ai_out.delete('end-4l', 'end'); ai_out.config(state='disabled')
        if isinstance(r, Exception):
            AIH.pop()
            msg = str(r)
            if hasattr(r, 'read'):
                try:
                    msg += ' ' + r.read().decode('utf-8', 'replace')[:300]
                except Exception:
                    pass
            return ai_show('エラー', msg.replace(ai_key.get().strip(), '***'))
        AIH.append(('a', r)); ai_show('AI', r)
    bg(lambda: ai_call(snap[-12:], ai_prov.get(), ai_key.get().strip(), ai_model.get().strip(), ai_url.get().strip()), done)


def ai_send():
    t = ai_in.get('1.0', 'end').strip()
    if t:
        ai_in.delete('1.0', 'end'); ai_ask(t)


def ai_with(op, ask, label):
    def got(r):
        d, e = r if isinstance(r, tuple) else (None, str(r))
        if e or d is None:
            return messagebox.showerror('AI', e or '取得できません')
        ai_ask(ask + '\n\n' + json.dumps(d, ensure_ascii=False)[:12000], show=label)
    bg(lambda: api_x(timeout=8, op=op), got)


r2 = ttk.Frame(fa); r2.pack(fill='x', padx=8, pady=6)
ttk.Button(r2, text='送信', command=ai_send).pack(side='left')
ttk.Button(r2, text='ご意見箱を要約して返信案', command=lambda: ai_with('fb_list', '次はゲームのご意見箱のデータです(id=ユーザー, text=意見, rep=返信済み)。内容を3〜5点に要約し、未返信の意見ごとに、子どもにも優しい丁寧な日本語で返信案を作ってください。', '(ご意見箱を要約して返信案)')).pack(side='left', padx=4)
ttk.Button(r2, text='ユーザー状況を要約', command=lambda: ai_with('users', '次はゲームのユーザー一覧です。ログイン中の人数、★の多い人、最近の様子を短く日本語でまとめてください。', '(ユーザー状況を要約)')).pack(side='left', padx=4)
ttk.Button(r2, text='会話をリセット', command=lambda: (AIH.clear(), ai_out.config(state='normal'), ai_out.delete('1.0', 'end'), ai_out.config(state='disabled'))).pack(side='left', padx=4)
ai_in.bind('<Control-Return>', lambda e: (ai_send(), 'break')[1])


# ---------- 更新ファイル適用 ----------
f4 = ttk.Frame(nb)
nb.add(f4, text='アップデート適用')
mode = tk.StringVar(value='all')
for v, t in (('all', '全体アップデート(コード・画像・曲などを置き換え。ユーザー/スコア/ステージ/お知らせは保持)'),
             ('shop', 'ショップのみ追加(shop*.json や shop/ 内のファイルだけ追加)'),
             ('stage', 'ステージのみ追加(stages.json を現在のステージにマージ)')):
    ttk.Radiobutton(f4, text=t, variable=mode, value=v).pack(anchor='w', padx=10, pady=3)
path = tk.StringVar()
drop = tk.Label(f4, text='ここに更新ファイル(ZIP / JSON / .py / .html)をドラッグ&ドロップ' if DND else '「ファイルを選ぶ」で更新ファイルを選択\n(ドラッグ&ドロップは pip install tkinterdnd2 で有効)',
                relief='groove', height=6, bg='#eef')
drop.pack(fill='x', padx=10, pady=8)
ttk.Label(f4, textvariable=path).pack(anchor='w', padx=10)
if DND:
    drop.drop_target_register(DND_FILES)
    drop.dnd_bind('<<Drop>>', lambda e: path.set(root.tk.splitlist(e.data)[0]))
ttk.Button(f4, text='ファイルを選ぶ', command=lambda: path.set(filedialog.askopenfilename() or path.get())).pack(pady=2)


def files_of(p):
    """更新ファイルを {相対パス: bytes} にする"""
    if p.lower().endswith('.zip'):
        with zipfile.ZipFile(p) as z:
            return {n: z.read(n) for n in z.namelist() if not n.endswith('/') and '..' not in n and not os.path.isabs(n)}
    return {os.path.basename(p): open(p, 'rb').read()}


def apply():
    p = path.get()
    if not p or not os.path.exists(p):
        return messagebox.showinfo('選択', '更新ファイルを選んでください')
    fl, m = files_of(p), mode.get()
    bk = os.path.join(D, 'backup_' + time.strftime('%Y%m%d_%H%M%S'))
    os.makedirs(bk)
    for n in DATA:                                  # 念のためデータをバックアップ
        if os.path.exists(os.path.join(D, n)):
            shutil.copy2(os.path.join(D, n), bk)
    if os.path.isdir(os.path.join(D, 'news')):
        shutil.copytree(os.path.join(D, 'news'), os.path.join(bk, 'news'), dirs_exist_ok=True)
    done = []
    if m == 'all':
        for n, b in fl.items():
            if os.path.basename(n) in DATA or n.replace('\\', '/').startswith('news/'):
                continue
            q = os.path.join(D, n)
            os.makedirs(os.path.dirname(q), exist_ok=True)
            open(q, 'wb').write(b)
            done.append(n)
    elif m == 'shop':
        for n, b in fl.items():
            if os.path.basename(n).startswith('shop') or n.startswith('shop/'):
                q = os.path.join(D, n)
                os.makedirs(os.path.dirname(q), exist_ok=True)
                open(q, 'wb').write(b)
                done.append(n)
        api(op='reload')
    else:
        src = next((b for n, b in fl.items() if os.path.basename(n) in ('stages.json',) or n.endswith('.json')), None)
        if src:
            cur = json.load(open(os.path.join(D, 'stages.json'), encoding='utf-8')) if os.path.exists(os.path.join(D, 'stages.json')) else {}
            for k, v in json.loads(src).items():
                nk = k
                while nk in cur:                    # IDがぶつかるときは付け替え(既存は壊さない)
                    nk = str(int(nk) + 1)
                v['id'] = nk
                cur[nk] = v
                done.append(v.get('name', nk))
            json.dump(cur, open(os.path.join(D, 'stages.json'), 'w', encoding='utf-8'), ensure_ascii=False)
            api(op='reload')
    if not done:
        return messagebox.showwarning('適用なし', '選んだ方式に当てはまるファイルがありませんでした')
    messagebox.showinfo('完了', f'{len(done)}件を適用しました。\nバックアップ: {os.path.basename(bk)}\n' +
                        ('※ server.py を更新した場合は、server.py を再起動してください' if m == 'all' else ''))


ttk.Button(f4, text='適用する', command=apply).pack(pady=8)


# ---------- コピー&ペースト(右クリックメニュー / Ctrl+C・V・X・A / 一覧のコピー) ----------
def _rows(w):
    if isinstance(w, ttk.Treeview):
        return [w.item(i, 'values') for i in w.selection()]
    if isinstance(w, tk.Listbox):
        return [(w.get(i),) for i in w.curselection()]
    return []


def copy_rows(w, first_only=False):
    r = _rows(w)
    if r:
        root.clipboard_clear()
        root.clipboard_append('\n'.join(str(x[0]) if first_only else '\t'.join(str(c) for c in x) for x in r))


def sel_all(e):
    w = e.widget
    if isinstance(w, tk.Text):
        w.tag_add('sel', '1.0', 'end-1c')
    elif isinstance(w, (tk.Entry, ttk.Entry)):
        w.select_range(0, 'end')
        w.icursor('end')
    elif isinstance(w, (ttk.Treeview,)):
        w.selection_set(w.get_children())
    return 'break'


def ctx(e):
    w = e.widget
    m = tk.Menu(root, tearoff=0)
    if isinstance(w, (tk.Text, tk.Entry, ttk.Entry)):
        for t, ev in (('切り取り', '<<Cut>>'), ('コピー', '<<Copy>>'), ('貼り付け', '<<Paste>>')):
            m.add_command(label=t, command=lambda ev=ev: w.event_generate(ev))
        m.add_command(label='すべて選択', command=lambda: sel_all(type('E', (), {'widget': w})()))
    else:
        if isinstance(w, ttk.Treeview):
            row = w.identify_row(e.y)
            if row and row not in w.selection():
                w.selection_set(row)
        m.add_command(label='選んだ行をコピー', command=lambda: copy_rows(w))
        m.add_command(label='選んだ行の1列目(ID)だけコピー', command=lambda: copy_rows(w, True))
    m.tk_popup(e.x_root, e.y_root)
    return 'break'


for cls in ('Text', 'Entry', 'TEntry', 'Treeview', 'Listbox'):
    for seq in ('<Button-3>', '<Button-2>', '<Control-Button-1>'):
        root.bind_class(cls, seq, ctx)
    for mod in ('Control', 'Command'):
        try:
            root.bind_class(cls, '<%s-a>' % mod, sel_all)
        except tk.TclError:
            pass
        if cls in ('Treeview', 'Listbox'):
            for k in ('c', 'C'):
                try:
                    root.bind_class(cls, '<%s-%s>' % (mod, k), lambda e: (copy_rows(e.widget), 'break')[1])
                except tk.TclError:
                    pass
        else:
            for k, ev in (('x', '<<Cut>>'), ('c', '<<Copy>>'), ('v', '<<Paste>>')):   # 環境によって効かない場合の補強
                try:
                    root.bind_class(cls, '<%s-%s>' % (mod, k), lambda e, ev=ev: (e.widget.event_generate(ev), 'break')[1])
                except tk.TclError:
                    pass


try:
    import gh_publish
    gh_publish.start_auto()      # users/scores/stages/news が変わったら GitHub へ自動同期
    def _gh_iv():
        n = simpledialog.askinteger('GitHub自動反映', '何秒ごとに反映しますか?(10以上 / 0で自動反映しない)\n今: %s秒' % gh_publish.get_every(), parent=root, minvalue=0, maxvalue=86400, initialvalue=gh_publish.get_every())
        if n is not None:
            messagebox.showinfo('GitHub自動反映', '自動反映しない' if gh_publish.set_every(n) == 0 else '%s秒ごとに反映します' % gh_publish.set_every(n))
    def _gh_now():
        threading.Thread(target=gh_publish.publish, daemon=True).start()
        messagebox.showinfo('GitHub', '反映を始めました')
    _mb = tk.Menu(root); _gm = tk.Menu(_mb, tearoff=0)
    _gm.add_command(label='反映する間隔を決める…', command=_gh_iv); _gm.add_command(label='今すぐ反映', command=_gh_now)
    _mb.add_cascade(label='GitHub', menu=_gm); root.config(menu=_mb)
except Exception as _e:
    print('GitHub自動同期は無効:', _e)
try:
    admin_extra.install(globals())
except Exception as _e:        # おまけ機能が こけても 管理ツールは ひらく
    import traceback
    traceback.print_exc()
    messagebox.showwarning('おまけ機能', 'MENMEN などの 読み込みに しっぱい: %s\n(管理ツールは ふつうに つかえます)' % _e)
refresh(True)
nrefresh()
refst(True)
refvid(True)
root.mainloop()
