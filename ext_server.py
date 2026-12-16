# メンダコ拡張サーバー: 3Dタウン / BGM購入 / 録画 / ライブ中継。server.py の h() から呼ばれます
VERSION = 'update35'
import asyncio, json, os, re, time, secrets
import __main__ as sv
import town_plus

RD = os.path.join(sv.D, 'rec')
RF = os.path.join(sv.D, 'recs.json')
os.makedirs(RD, exist_ok=True)
RECS = json.load(open(RF, encoding='utf-8')) if os.path.exists(RF) else []
TOK = {}
TV = {}  # 町ごとの在室者 {オーナー: {id: ws}}
NPLOT = 16


def town(u):
    t = u.setdefault('town', {})
    t.setdefault('p', [0] * NPLOT)
    t.setdefault('f', {})
    return t


async def upd(ws, i):
    await sv.tx(ws, {'t': 'user', 'u': sv.full(i), 'up': 1})


def save_recs():
    json.dump(RECS, open(RF, 'w', encoding='utf-8'), ensure_ascii=False)


def admin(m):  # 管理ツール: 録画の一覧 / BAN(非表示) / 削除
    op, f = m.get('op'), os.path.basename(str(m.get('f', '')))
    if op == 'recs':
        return [dict(r, ban=bool(r.get('ban'))) for r in RECS[::-1]]
    r = next((x for x in RECS if x['f'] == f), None)
    if not r:
        return 'ng'
    if op == 'recban':
        r['ban'] = bool(m.get('v'))
    elif op == 'recdel':
        RECS.remove(r)
        try:
            os.remove(os.path.join(RD, f))
        except OSError:
            pass
    save_recs()
    return 'ok'


def blocked(path):  # BANされた録画ファイルは配信しない
    mm = re.search(r'/rec/([^/?#]+)', path)
    if not mm:
        return False
    import urllib.parse
    n = urllib.parse.unquote(mm.group(1))
    return any(x['f'] == n and x.get('ban') for x in RECS)


async def tv_leave(s):
    o, i = s.pop('tv', None), s.get('id')
    if o and o in TV:
        TV[o].pop(i, None)
        for w in list(TV[o].values()):
            await sv.tx(w, {'t': 'tbye', 'id': i})
        if not TV[o]:
            del TV[o]


async def drop(ws, s):
    await tv_leave(s)


async def push_town(i):  # 持ち主の町が変わったら在室中の招待客へ送る
    for j, w in list(TV.get(i, {}).items()):
        if j != i:
            await sv.tx(w, {'t': 'ttown', 'o': i, 'town': town(sv.U[i])})


def add_rec(i, title, fn):
    RECS.append({'f': fn, 'ti': title, 'u': i, 'ts': int(time.time())})
    del RECS[:-200]
    json.dump(RECS, open(RF, 'w', encoding='utf-8'), ensure_ascii=False)


def upload(tok, title, body):
    i = TOK.pop(tok, None)
    if not i or len(body) > 80 * 1024 * 1024 or len(body) < 100:
        return False
    fn = '%d_%s.webm' % (int(time.time()), secrets.token_hex(3))
    open(os.path.join(RD, fn), 'wb').write(body)
    add_rec(i, re.sub(r'[<>&"\'`]', '', title)[:30] or '無題', fn)
    return True


def fr(u):
    f = u.setdefault('fr', {})
    for k in ('f', 'in', 'out'):
        f.setdefault(k, [])
    return f


def isfr(a, b):
    return a in sv.U and b in fr(sv.U[a])['f']


def fview(j):
    w = sv.wsof(j)
    x = sv.S.get(w) if w else None
    d = {'id': j, 'icon': sv.U[j].get('icon', '🐙'), 'on': bool(x)}
    if x:
        d.update(where=sv.where(x), room=x.get('room') or '', town=x.get('tv') or '')
    return d


async def fsend(ws, i):
    f = fr(sv.U[i])
    await sv.tx(ws, {'t': 'fl', 'f': [fview(j) for j in f['f'] if j in sv.U],
                     'inn': [{'id': j, 'icon': sv.U[j].get('icon', '🐙')} for j in f['in'] if j in sv.U], 'out': f['out']})


async def fmsg(ws, text):
    await sv.tx(ws, {'t': 'fmsg', 'm': text})


PAD = {}   # スマホコントローラー: 6桁コード -> {'h': ホスト(ゲーム画面)のws, 'p': スマホのws, 't': 作成時刻}


def pad_gc():
    now = time.time()
    for c in [c for c, v in PAD.items() if now - v['t'] > 6 * 3600 or v['h'] not in sv.S]:
        PAD.pop(c, None)


async def pad(ws, s, m, t):
    if t == 'pad_host':                       # ゲーム側: コードを作る(ログイン必要)
        if not s.get('id'):
            return True
        pad_gc()
        for c in [c for c, v in PAD.items() if v['h'] is ws]:
            PAD.pop(c, None)
        import random
        c = '%06d' % random.SystemRandom().randrange(1000000)
        while c in PAD:
            c = '%06d' % random.SystemRandom().randrange(1000000)
        PAD[c] = {'h': ws, 'p': None, 't': time.time()}
        s['padc'] = c
        await sv.tx(ws, {'t': 'pad_code', 'code': c})
        return True
    if t == 'pad_join':                       # スマホ側: コードで接続(ログイン不要)
        if s.get('pf', 0) >= 8:
            await sv.tx(ws, {'t': 'pad_err', 'm': '間違いが多すぎます。ページを読みこみ直してください'})
            return True
        v = PAD.get(str(m.get('code', ''))[:6])
        if not v or v['h'] not in sv.S:
            s['pf'] = s.get('pf', 0) + 1
            await sv.tx(ws, {'t': 'pad_err', 'm': 'コードが違うか、期限切れです'})
            return True
        v['p'] = ws
        s['padc'] = str(m.get('code'))[:6]
        s['padp'] = 1
        await sv.tx(ws, {'t': 'pad_ok'})
        await sv.tx(v['h'], {'t': 'pad_state', 'on': 1})
        return True
    c = s.get('padc')
    v = PAD.get(c) if c else None
    if not v:
        return False
    if t == 'pad_in' and s.get('padp'):       # スマホ -> ゲーム
        if v['h'] in sv.S and v['p'] is ws:
            d = {k: m[k] for k in ('k', 'x', 'y', 'd', 'i', 'id') if k in m}
            d['t'] = 'pad_in'
            await sv.tx(v['h'], d)
        return True
    if t == 'pad_ui' and v['h'] is ws:        # ゲーム -> スマホ
        if v['p'] in sv.S and len(json.dumps(m)) < 20000:
            await sv.tx(v['p'], dict(m))
        return True
    if t == 'pad_off':
        if v['h'] is ws:
            PAD.pop(c, None)
            if v['p'] in sv.S:
                await sv.tx(v['p'], {'t': 'pad_err', 'm': 'ゲーム側が接続を切りました'})
        elif v['p'] is ws:
            v['p'] = None
            if v['h'] in sv.S:
                await sv.tx(v['h'], {'t': 'pad_state', 'on': 0})
        return True
    return False



# ---------- めんチューブ(みんなの動画 / UID / 名前変更 / コメント / 保存) ----------
MTF = os.path.join(sv.D, 'mtube.json')
try:
    MT = json.load(open(MTF, encoding='utf-8'))
except Exception:
    MT = {'v': {}, 'n': 0}
MT.setdefault('v', {}); MT.setdefault('n', 0)
_B64J = re.compile(r'^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')


def mt_save():
    try:
        json.dump(MT, open(MTF, 'w', encoding='utf-8'), ensure_ascii=False)
    except Exception:
        pass


def ensure_uid(u):
    """登録した人・アップデート後に入った人に、重ならない8桁のUIDを自動で割り当てる"""
    if u.get('uid'):
        return u['uid']
    import random
    used = {x.get('uid') for x in sv.U.values()}
    while True:
        c = '%08d' % random.SystemRandom().randrange(10 ** 7, 10 ** 8)
        if c not in used:
            u['uid'] = c
            sv.save()
            return c


def mt_name(i):
    u = sv.U.get(i) or {}
    return u.get('mtn') or i


def mt_brief(v):
    return {'vid': v['vid'], 'uid': v['uid'], 'name': mt_name(v['by']), 'title': v['title'], 'icon': v.get('icon', ''), 'peak': v['peak'], 'dur': v['dur'],
            'views': v.get('views', 0), 'likes': len(v.get('lk', [])), 'cm': len(v.get('cm', [])), 't': v['t']}


async def mt(ws, s, m, t, i, u):
    uid = ensure_uid(u)
    sv_ = u.setdefault('mt_save', [])
    if t == 'mt_me':
        await sv.tx(ws, {'t': 'mt_me', 'uid': uid, 'name': mt_name(i), 'saved': sv_, 'my': [v['vid'] for v in MT['v'].values() if v['by'] == i]})
    elif t == 'mt_name':
        nm = re.sub(r'[\x00-\x1f<>&"\']', '', str(m.get('name', ''))).strip()[:16]
        if len(nm) < 1:
            await sv.tx(ws, {'t': 'tp_msg', 'm': '名前を入れてください'})
        else:
            u['mtn'] = nm
            sv.save()
            await sv.tx(ws, {'t': 'mt_me', 'uid': uid, 'name': nm, 'saved': sv_, 'my': [v['vid'] for v in MT['v'].values() if v['by'] == i], 'ok': '名前を「%s」にしました' % nm})
    elif t == 'mt_pub':
        mine = [v for v in MT['v'].values() if v['by'] == i]
        if len(mine) >= 20:
            await sv.tx(ws, {'t': 'tp_msg', 'm': '公開できるのは20本までです。古いのを消してね'})
            return True
        title = re.sub(r'[\x00-\x1f<>]', '', str(m.get('title', ''))).strip()[:30]
        icon = m.get('icon') if isinstance(m.get('icon'), str) and len(m.get('icon')) < 16000 and _B64J.match(m.get('icon')) else ''
        log = []
        for r in (m.get('log') if isinstance(m.get('log'), list) else [])[:80]:
            try:
                log.append([re.sub(r'[\x00-\x1f<>]', '', str(r[0]))[:12], re.sub(r'[\x00-\x1f<>]', '', str(r[1]))[:60], int(r[2])])
            except Exception:
                pass
        if not title:
            return True
        MT['n'] += 1
        vid = 'v%d' % MT['n']
        MT['v'][vid] = {'vid': vid, 'by': i, 'uid': uid, 'title': title, 'icon': icon, 'peak': max(0, min(99999, int(m.get('peak', 0) or 0))), 'dur': max(0, min(86400, int(m.get('dur', 0) or 0))),
                        'log': log, 'cm': [], 'lk': [], 'views': 0, 't': int(time.time() * 1000), 'seen': []}
        mt_save()
        await sv.tx(ws, {'t': 'mt_pubok', 'vid': vid})
    elif t == 'mt_list':
        q = str(m.get('q', '')).strip().lower()[:30]
        vs = [v for v in MT['v'].values() if not q or q in v['title'].lower() or q in mt_name(v['by']).lower() or q == v['uid']]
        vs.sort(key=lambda v: -v['t'])
        if m.get('saved'):
            vs = [v for v in vs if v['vid'] in sv_]
        elif m.get('mine'):
            vs = [v for v in vs if v['by'] == i]
        await sv.tx(ws, {'t': 'mt_list', 'l': [mt_brief(v) for v in vs[:30]], 'q': q, 'saved': bool(m.get('saved')), 'mine': bool(m.get('mine'))})
    elif t in ('mt_get', 'mt_cm', 'mt_save', 'mt_like', 'mt_del'):
        v = MT['v'].get(str(m.get('vid', '')))
        if not v:
            await sv.tx(ws, {'t': 'tp_msg', 'm': 'この動画は ありません'})
            return True
        if t == 'mt_cm':
            tx_ = re.sub(r'[\x00-\x1f<>]', '', str(m.get('text', ''))).strip()[:100]
            now = time.time()
            if tx_ and now - s.get('mtc', 0) > 2:
                s['mtc'] = now
                v['cm'].append({'uid': uid, 'name': mt_name(i), 'text': tx_, 't': int(now * 1000)})
                v['cm'] = v['cm'][-200:]
                mt_save()
        elif t == 'mt_save':
            if v['vid'] in sv_:
                sv_.remove(v['vid'])
            elif len(sv_) < 100:
                sv_.append(v['vid'])
            sv.save()
        elif t == 'mt_like':
            (v['lk'].remove(uid) if uid in v['lk'] else v['lk'].append(uid))
            mt_save()
        elif t == 'mt_del':
            if v['by'] == i:
                MT['v'].pop(v['vid'], None)
                mt_save()
                await sv.tx(ws, {'t': 'mt_gone', 'vid': v['vid']})
                return True
        elif uid not in v['seen']:
            v['seen'] = (v['seen'] + [uid])[-500:]
            v['views'] = v.get('views', 0) + 1
            mt_save()
        d = mt_brief(v)
        d.update(t='mt_get', log=v['log'], cmts=v['cm'][-60:], liked=uid in v['lk'], saved=v['vid'] in sv_, mine=v['by'] == i)
        await sv.tx(ws, d)
    return True


async def ext(ws, s, m, t):
    if t and t.startswith('pad_') and await pad(ws, s, m, t):
        return True
    i = s.get('id')
    if not i or i not in sv.U:
        return False
    u = sv.U[i]
    if t.startswith('mt_'):  # めんチューブ
        return await mt(ws, s, m, t, i, u)
    if t.startswith('tp_'):  # 商店街・遊園地・公園・学校(town_plus.py)
        return await town_plus.handle(ws, s, m, t)
    if t in ('fb_send', 'fb_list'):  # ご意見箱
        fl = u.setdefault('fb', [])
        if t == 'fb_send':
            txt = str(m.get('text', '')).strip()[:500]
            now = time.time()
            if len(txt) < 2:
                await sv.tx(ws, {'t': 'err', 'm': 'ご意見を書いてください'})
                return True
            if len([f for f in fl if now - f['n'] / 1000 < 3600]) >= 5:
                await sv.tx(ws, {'t': 'err', 'm': '送りすぎです。しばらくしてからまた送ってください'})
                return True
            n = int(now * 1000)
            while any(f['n'] == n for f in fl):
                n += 1
            fl.append({'n': n, 'text': txt, 'rep': [], 'ur': False})
            if len(fl) > 30:
                del fl[0]
            sv.save()
            try:
                sv.EV.append((sv.EVN[0] + 1, '📮 ご意見 %s: %s' % (i, txt[:40])))
                sv.EVN[0] += 1
            except Exception:
                pass
            await sv.tx(ws, {'t': 'msg', 'm': '📮 ご意見を送りました。ありがとう!'})
        elif m.get('read'):
            for f in fl:
                f['ur'] = False
            sv.save()
        await sv.tx(ws, {'t': 'fbl', 'l': [{'n': f['n'], 'text': f['text'], 'rep': f.get('rep', []), 'ur': bool(f.get('ur'))} for f in fl][::-1]})
        return True
    if t == 'bgmbuy':  # BGM変更 (初回★250、買った曲は無料で切替)
        n = m.get('n')
        if not isinstance(n, int) or not 0 <= n <= 30:
            return True
        own = u.setdefault('mbo', [])
        if n and n not in own:
            if u.get('stars', 0) < 250:
                await sv.tx(ws, {'t': 'err', 'm': 'ほしが足りません(★250)'})
                return True
            u['stars'] -= 250
            own.append(n)
        u['mbgm'] = n
        sv.save()
        await upd(ws, i)
        return True
    if t == 'ver':  # クライアントの版(管理ツールのバージョン表示用)
        s['cv'] = '%s/%s' % (re.sub(r'[^\w.\-?]', '', str(m.get('html', '')))[:20], re.sub(r'[^\w.\-?]', '', str(m.get('addon', '')))[:20])
        return True
    if t == 'xframe':  # Xデバッグ: 管理ツールが見ている間だけ、自分のプレイ画面(小さなPNG)と状態を送る
        if sv.XW.get(i, 0) < time.time():
            await sv.tx(ws, {'t': 'xd', 'on': 0})
            return True
        im, inf = str(m.get('img', '')), m.get('info') if isinstance(m.get('info'), dict) else {}
        if im and not (im.startswith('data:image/png;base64,') and len(im) <= 700000):
            return True
        ok = {}
        for k, v in inf.items():
            if k == 'err' and isinstance(v, list):
                ok[k] = [str(x)[:140] for x in v[:6]]
            elif isinstance(v, (int, float, bool)) or (isinstance(v, str) and len(v) <= 140):
                ok[str(k)[:12]] = v
        sv.XF[i] = {'img': im.split(',', 1)[1] if im else '', 'ts': time.time(), 'info': ok}
        return True
    if t == 'pst':  # クライアントが「ゲームをプレイ中」かどうか(管理ツールの状態表示用)
        s['playing'] = bool(m.get('v'))
        return True
    if t == 'fl':
        await fsend(ws, i)
        return True
    if t in ('fadd', 'fac', 'fno', 'fdel'):  # フレンド: 申請 / 承認 / 断る・取り消し / 削除
        to = str(m.get('to', '')).strip()
        f = fr(u)
        if to not in sv.U or to == i:
            await fmsg(ws, 'そのIDは見つかりません')
            return True
        g = fr(sv.U[to])
        if t == 'fadd':
            if to in f['f']:
                await fmsg(ws, 'すでにフレンドです')
            elif to in f['in']:
                t = 'fac'
            elif to in f['out']:
                await fmsg(ws, 'すでに申請中です')
            elif len(f['f']) >= 100 or len(f['out']) >= 50:
                await fmsg(ws, 'これ以上は申請できません')
            else:
                f['out'].append(to)
                if i not in g['in']:
                    g['in'].append(i)
                sv.save()
                await fmsg(ws, to + ' さんにフレンド申請しました')
                w = sv.wsof(to)
                if w:
                    await sv.tx(w, {'t': 'fmsg', 'm': '👥 %s さんからフレンド申請が届きました' % i, 'refresh': 1})
        if t == 'fac':
            if to in f['in']:
                f['in'].remove(to)
                if to in g['out']:
                    g['out'].remove(to)
                for a, b in ((f, to), (g, i)):
                    if b not in a['f']:
                        a['f'].append(b)
                sv.save()
                await fmsg(ws, to + ' さんとフレンドになりました')
                w = sv.wsof(to)
                if w:
                    await sv.tx(w, {'t': 'fmsg', 'm': '👥 %s さんとフレンドになりました' % i, 'refresh': 1})
        elif t == 'fno':
            for a, b in ((f['in'], to), (f['out'], to), (g['in'], i), (g['out'], i)):
                if b in a:
                    a.remove(b)
            sv.save()
        elif t == 'fdel':
            for a, b in ((f['f'], to), (g['f'], i)):
                if b in a:
                    a.remove(b)
            sv.save()
        await fsend(ws, i)
        return True
    if t == 'finv':  # フレンドを今いる3Dルーム/ロビー、または自分の町へ招待
        to = str(m.get('to', ''))
        w = sv.wsof(to)
        if not isfr(i, to):
            await fmsg(ws, 'フレンドではありません')
        elif not w:
            await fmsg(ws, to + ' さんはオフラインです')
        elif m.get('k') == 'room':
            r = sv.rooms.get(s.get('room'))
            if not r or r['state'] not in ('hub', 'lobby'):
                await fmsg(ws, '先に3Dルームに入るか、みんなでスタートの部屋を作ってください')
            else:
                await sv.tx(w, {'t': 'finv', 'from': i, 'k': r['state'], 'room': s['room']})
                await fmsg(ws, to + ' さんを招待しました')
        else:
            await sv.tx(w, {'t': 'finv', 'from': i, 'k': 'town', 'o': i})
            await fmsg(ws, to + ' さんを自分の町に招待しました')
        return True
    if t == 'dpost':  # Discordの公式チャンネルへ「一緒にやりませんか?」を投稿
        r = sv.rooms.get(s.get('room'))
        if not r or r['state'] != 'lobby':
            await fmsg(ws, '先に「みんなでスタート」の部屋を作ってください')
        elif time.time() - u.get('dpt', 0) < 300:
            await fmsg(ws, '投稿は5分に1回までです')
        else:
            u['dpt'] = time.time()
            ok, msg = await asyncio.get_running_loop().run_in_executor(None, sv.discord_link.post_recruit, i, s['room'])
            await fmsg(ws, 'Discordに投稿しました' if ok else 'Discordに投稿できませんでした(管理者に確認してください)')
        return True
    if t == 'tbuild':  # 家/ビル建築・階増築
        T = town(u)
        p, k = m.get('p'), m.get('k')
        if not isinstance(p, int) or not 0 <= p < NPLOT:
            return True
        cur, cost = T['p'][p], 0
        if k in ('h', 'b', 'c') and not cur:
            cost, T['p'][p] = {'h': 50, 'b': 100, 'c': 80}[k], [k, 1]
        elif k == 'up' and cur and cur[0] == 'b' and cur[1] < 20:
            cost = 40 + 10 * cur[1]
            T['p'][p] = ['b', cur[1] + 1]
        else:
            return True
        if u.get('stars', 0) < cost:
            T['p'][p] = cur
            await sv.tx(ws, {'t': 'err', 'm': 'ほしが足りません(★%d)' % cost})
            return True
        u['stars'] -= cost
        sv.save()
        await upd(ws, i)
        await push_town(i)
        return True
    if t == 'tfur':  # 家具配置の保存 key="区画:階"
        T = town(u)
        key, L = str(m.get('key', '')), m.get('l')
        mm = re.match(r'^(\d+):(\d+)$', key)
        if not mm or not isinstance(L, list) or int(mm.group(1)) >= NPLOT:
            return True
        ok = []
        for q in L[:80]:
            try:
                a, x, z, r = int(q[0]), float(q[1]), float(q[2]), float(q[3])
            except Exception:
                continue
            if 0 <= a < 320 and abs(x) <= 5 and abs(z) <= 5:
                ok.append([a, round(x, 2), round(z, 2), round(r, 2)])
        T['f'][key] = ok
        sv.save()
        await push_town(i)
        return True
    if t == 'tinv':  # 町への招待 / 取り消し
        to = str(m.get('to', '')).strip()
        g = town(u).setdefault('g', [])
        if to not in sv.U or to == i:
            await sv.tx(ws, {'t': 'tmsg', 'm': 'そのIDは見つかりません'})
        elif m.get('rm'):
            if to in g:
                g.remove(to)
            sv.save()
            await upd(ws, i)
            await sv.tx(ws, {'t': 'tmsg', 'm': to + ' さんの招待を取り消しました'})
        elif len(g) >= 30 and to not in g:
            await sv.tx(ws, {'t': 'tmsg', 'm': '招待できるのは30人までです'})
        else:
            if to not in g:
                g.append(to)
            sv.save()
            await upd(ws, i)
            await sv.tx(ws, {'t': 'tmsg', 'm': to + ' さんを町に招待しました'})
            w = sv.wsof(to)
            if w:
                await sv.tx(w, {'t': 'tinvite', 'from': i})
        return True
    if t == 'tinvlist':
        await sv.tx(ws, {'t': 'tinvl', 'l': [k for k, v in sv.U.items() if i in v.get('town', {}).get('g', [])]})
        return True
    if t == 'tenter':  # 町に入る(自分の町 or 招待された町)
        o = str(m.get('o', ''))
        if o not in sv.U or not (o == i or i in town(sv.U[o]).get('g', []) or isfr(o, i)):
            await sv.tx(ws, {'t': 'tmsg', 'm': 'この町には入れません(招待されていません)'})
            return True
        await tv_leave(s)
        room = TV.setdefault(o, {})
        us = {j: sv.pub(j) for j in room if j != i}
        room[i] = ws
        s['tv'] = o
        await sv.tx(ws, {'t': 'tdata', 'o': o, 'town': town(sv.U[o]), 'us': us})
        for j, w in list(room.items()):
            if j != i:
                await sv.tx(w, {'t': 'tjoin', 'u': sv.pub(i)})
        return True
    if t == 'tleave':
        await tv_leave(s)
        return True
    if t == 'tpos':
        o = s.get('tv')
        try:
            x, z, r = float(m['x']), float(m['z']), float(m['r'])
        except Exception:
            return True
        ex = {'y': 0, 'v': '', 'h': '', 'f': ['', '', '']}      # 高さ(乗り物) / 乗っている車 / 手に持っているもの / ふく(3か所)
        try:
            ex['y'] = max(0.0, min(1500.0, float(m.get('y', 0))))
        except (TypeError, ValueError):
            pass
        for k in ('v', 'h'):
            ex[k] = re.sub(r'[^A-Za-z0-9_]', '', str(m.get(k, '')))[:16]
        if isinstance(m.get('f'), list):
            ex['f'] = [re.sub(r'[^A-Za-z0-9_]', '', str(q))[:12] for q in (m['f'] + ['', '', ''])[:3]]
        inn = m.get('in')
        inn = [int(inn[0]), int(inn[1])] if isinstance(inn, list) and len(inn) == 2 else None
        for j, w in list(TV.get(o, {}).items()):
            if j != i:
                await sv.tx(w, {'t': 'tpos', 'id': i, 'x': x, 'z': z, 'r': r, 'in': inn, 'y': ex['y'], 'v': ex['v'], 'h': ex['h'], 'f': ex['f']})
        return True
    if t == 'rtok':
        tk = secrets.token_hex(8)
        TOK[tk] = i
        await sv.tx(ws, {'t': 'rtok', 'tok': tk})
        return True
    if t == 'rlist':
        await sv.tx(ws, {'t': 'rlist', 'l': [r for r in RECS[::-1] if not r.get('ban')][:60]})
        return True
    if t == 'lframe':  # ライブ映像の中継(WebRTCが通らない回線用)
        v, im = sv.LIVE.get(i), str(m.get('img', ''))
        if v and im.startswith('data:image/jpeg;base64,') and len(im) <= 40000:
            for j in list(v['v']):
                w = sv.wsof(j)
                if w:
                    await sv.tx(w, {'t': 'sframe', 'id': i, 'img': im})
        return True
    return False
