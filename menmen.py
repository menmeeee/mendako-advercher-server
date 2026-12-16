"""MENMEN(めんめん): 管理ツールで「めんだこ」と 話して、サーバーを あやつる 機能(会話の コマンド処理)。
 - AI(インターネット)は つかいません。ことばの パターンで コマンドを みつけます(オフラインで うごく)。
 - 組みこみコマンド 100こ以上 + 自分で つくる コマンド(おぼえて / 管理ツールの エディター)。
 - あぶない もの(BAN・パスワード・再起動・全員への へんこう など)は、かならず「いいですか?」と 聞きます。
 - 標準ライブラリだけ。画面(Tk)には さわらない。画面の 操作は ctx(管理ツールが わたす)を 通す。
ctx に 必要なもの: api(**kw)->(結果,エラー) / D / ports / urls()->{lan,local,ext} / show_qr(text,title) / open_url(url) /
  open_folder(path) / copy(text) / tabs()->[名前] / open_tab(名前) / lock() / clear_log() / timer(分,文) /
  http_check() / ws_check() / version
"""
import datetime, json, math, os, random, re, secrets, shutil, time, unicodedata

VERSION = 'update35'
CMDS = []
CATS = {'user': '👤 ユーザー', 'star': '★ ほし', 'stage': '🏁 ステージ', 'server': '🖥 サーバー', 'tool': '🛠 ツール・QR',
        'data': '📦 ゲームの データ', 'fun': '🎲 あそび', 'custom': '✨ じぶんの コマンド'}


class MenError(Exception):
    pass


class A:
    """ことばから 取りだした 材料"""
    def __init__(self):
        self.u = None; self.ns = []; self.text = None; self.raw = ''; self.norm = ''; self.pron = False

    @property
    def n(self):
        return self.ns[0] if self.ns else None


def cmd(cid, cat, title, pats, needs=(), confirm=False, ex=''):
    def deco(fn):
        CMDS.append(dict(id=cid, cat=cat, title=title, pats=[re.compile(p, re.I) for p in pats], needs=tuple(needs),
                         confirm=confirm, fn=fn, ex=ex or title))
        return fn
    return deco


# ---------- ことばの 下ごしらえ ----------
_K = {'〇': 0, '零': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9}
_U = {'十': 10, '百': 100, '千': 1000}


def kan2int(s):
    total, cur = 0, 0
    big = 0
    for ch in s:
        if ch in _K:
            cur = cur * 10 + _K[ch] if not any(c in _U for c in s) else _K[ch]
        elif ch in _U:
            total += (cur or 1) * _U[ch]
            cur = 0
        elif ch == '万':
            big += (total + cur or 1) * 10000
            total = cur = 0
    return big + total + cur


_KRX = re.compile(r'[〇零一二三四五六七八九十百千万]+')


def norm(t):
    t = unicodedata.normalize('NFKC', t or '').lower().replace('☆', '★').strip()

    def sub(m):
        s = m.group(0)
        tail = t[m.end():m.end() + 1]
        if any(c in s for c in '十百千万') or tail in ('個', 'こ', '★', '星', '点', '人', '面', 'ま', 'に', 'ス', 'つ', 'ぶ', '分'):
            if len(s) == 1 and s in _K and not tail:
                return s
            return str(kan2int(s))
        return s
    return _KRX.sub(sub, t)


def _ints(t):
    return [int(x) for x in re.findall(r'(?<![\w.])\d+(?![\w])|(?<=[^\d])\d+(?=[^\d])|^\d+|\d+$', t)] or [int(x) for x in re.findall(r'\d+', t)]


_QRX = re.compile(r'[「『"“](.+?)[」』"”]')
_PRON = re.compile(r'(その|この|さっきの|同じ|あの|彼女|彼|あいつ|そいつ)(人|ひと|子|ユーザー|やつ|アカウント)?')


# ---------- エンジン ----------
class Engine:
    def __init__(self, ctx):
        self.ctx = ctx
        self.pending = None          # {'kind':'confirm'|'need', ...}
        self.undo = None
        self.last_user = None
        self._ucache = (0, [])
        self.notes_path = os.path.join(ctx.D, 'menmen_notes.json')
        self.custom_path = os.path.join(ctx.D, 'menmen_custom.json')
        self.custom = self._load(self.custom_path, [])

    # --- 保存 ---
    @staticmethod
    def _load(p, d):
        try:
            with open(p, encoding='utf-8') as fh:
                return json.load(fh)
        except (OSError, ValueError):
            return d

    def save_custom(self):
        tmp = self.custom_path + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as fh:
            json.dump(self.custom, fh, ensure_ascii=False, indent=1)
        os.replace(tmp, self.custom_path)

    # --- サーバー ---
    def api(self, **kw):
        r, err = self.ctx.api(**kw)
        if err:
            raise MenError(err)
        return r

    def users(self, fresh=False):
        t, l = self._ucache
        if fresh or time.time() - t > 3:
            l = self.api(op='users') or []
            self._ucache = (time.time(), l)
        return l

    def user_rec(self, uid):
        for u in self.users(True):
            if u['id'] == uid:
                return u
        raise MenError('「%s」という ユーザーは いません' % uid)

    # --- ユーザー名さがし ---
    def find_users(self, t):
        ids = [u['id'] for u in self.users()]
        low = {i.lower(): i for i in ids}
        found, rest = [], t
        for q in _QRX.findall(t):
            if q.lower() in low:
                found.append(low[q.lower()])
                rest = rest.replace(q, '〇')
        for i in sorted(ids, key=len, reverse=True):
            il = i.lower()
            if len(il) >= 2 and il in rest:
                found.append(i)
                rest = rest.replace(il, '〇')
        if not found:                       # 1文字・まぎらわしい名前は 「」か 前後が 英数字でない ときだけ
            for i in ids:
                m = re.search(r'(?<![a-z0-9])%s(?![a-z0-9])' % re.escape(i.lower()), rest)
                if m and len(i) == 1:
                    found.append(i)
                    rest = rest[:m.start()] + '〇' + rest[m.end():]
        return found, rest

    def parse(self, text):
        a = A()
        a.raw = text
        t = norm(text)
        found, rest = self.find_users(t)
        a.u = found[0] if found else None
        a.pron = bool(_PRON.search(rest))
        q = _QRX.findall(rest)
        a.text = q[0] if q else None
        a.ns = _ints(re.sub(r'[「『"“].+?[」』"”]', ' ', rest)) if q else _ints(rest)
        a.norm = rest
        return a

    # --- メイン ---
    def handle(self, text, force=False):
        """1つの ことばを 処理して、返事の 文字(リスト)を 返す"""
        text = (text or '').strip()
        if not text:
            return []
        try:
            return self._handle(text, force)
        except MenError as e:
            return ['❌ ' + str(e)]
        except Exception as e:                      # どんな ミスでも 画面を 止めない
            return ['❌ うまく いきませんでした: %s: %s' % (type(e).__name__, e)]

    def _yes(self, t):
        return bool(re.fullmatch(r'(はい|うん|ok|おk|おけ|いいよ|いいです|お願い|おねがい|やって|実行|yes|y|どうぞ|頼む|たのむ|お願いします|はい。?|いいですよ)[!。！\s]*', t))

    def _no(self, t):
        return bool(re.fullmatch(r'(いいえ|いや|だめ|ダメ|やめ|やめて|やめる|キャンセル|中止|no|n|やっぱり.*やめ.*|やめとく|なし)[!。！\s]*', t))

    def _handle(self, text, force):
        t = norm(text)
        p = self.pending
        if p and not force:
            self.pending = None
            if p['kind'] == 'confirm':
                if self._yes(t):
                    return p['run']()
                if self._no(t):
                    return ['やめました 🐙']
            elif p['kind'] == 'need':
                a = self.parse(text)
                if self._looks_like_cmd(a):
                    p = None
            if p and p['kind'] == 'need':
                if a.u is None and p['need'] == 'user' and a.pron and self.last_user:
                    a.u = self.last_user
                if p['need'] == 'user' and a.u:
                    p['a'].u = a.u
                    return self.run(p['cmd'], p['a'], force)
                if p['need'] == 'n' and a.n is not None:
                    p['a'].ns = a.ns
                    return self.run(p['cmd'], p['a'], force)
                if p['need'] == 'text' and text:
                    p['a'].text = text
                    return self.run(p['cmd'], p['a'], force)
                if self._no(t):
                    return ['やめました 🐙']
        a = self.parse(text)
        # じぶんの コマンドが 先
        for c in self.custom:
            for ph in c.get('phrases', []):
                if norm(ph) and norm(ph) in t:
                    return self.run_custom(c, a, force)
        best, score = None, 0
        for c in CMDS:
            for rx in c['pats']:
                m = rx.search(a.norm)
                if m:
                    s = (m.end() - m.start()) + len(rx.pattern) * 0.01 + (3 if 'user' in c['needs'] and a.u else 0)
                    if 'n' in c['needs'] and a.n is None:
                        s -= 2
                    if s > score:
                        best, score = c, s
        if best is None:
            return self.fallback(a)
        return self.run(best, a, force)

    def _looks_like_cmd(self, a):
        return any(rx.search(a.norm) for c in CMDS for rx in c['pats'])

    def fallback(self, a):
        if a.u:
            return ['「%s」さんの ことかな? 🐙\n  ・「%sの詳しい情報」  ・「%sの★を100にして」  ・「%sをBAN」\n(「ヘルプ」で ぜんぶの コマンドが 見られるよ)' % ((a.u,) * 4)]
        ex = random.sample([c['ex'] for c in CMDS if c['cat'] != 'fun'], 3)
        return ['うーん、よく わからなかったよ 🐙\nたとえば: ' + ' / '.join('「%s」' % e for e in ex) + '\n(「ヘルプ」で 一覧)']

    def run(self, c, a, force=False):
        if 'user' in c['needs'] and not a.u:
            if a.pron and self.last_user:
                a.u = self.last_user
            else:
                self.pending = {'kind': 'need', 'need': 'user', 'cmd': c, 'a': a}
                names = [u['id'] for u in self.users()][:8]
                return ['だれの ことかな? 🐙 ユーザーIDを 教えてね' + ('\n  (' + '、'.join(names) + ' …)' if names else '')]
        if 'n' in c['needs'] and a.n is None:
            self.pending = {'kind': 'need', 'need': 'n', 'cmd': c, 'a': a}
            return ['いくつに するのかな? 数字を 教えてね 🐙']
        if 'text' in c['needs'] and not a.text:
            self.pending = {'kind': 'need', 'need': 'text', 'cmd': c, 'a': a}
            return ['どんな ないよう? 「」で かこって 教えてね 🐙']
        if a.u:
            self.last_user = a.u
        if c['confirm'] and not force:
            what = c['title'] + (' → %s' % a.u if a.u else '') + (' (%s)' % a.n if a.n is not None and 'n' in c['needs'] else '')
            self.pending = {'kind': 'confirm', 'run': lambda: self._exec(c, a)}
            return ['⚠ 「%s」を 実行します。いいですか? (はい / いいえ)' % what]
        return self._exec(c, a)

    def _exec(self, c, a):
        try:
            r = c['fn'](self, a)
        except MenError as e:
            return ['❌ ' + str(e)]
        except Exception as e:
            return ['❌ うまく いきませんでした: %s: %s' % (type(e).__name__, e)]
        self._ucache = (0, [])
        return [r] if isinstance(r, str) else list(r or [])

    def run_custom(self, c, a, force):
        steps = c.get('steps', [])
        danger = any(any(rx.search(norm(self._sub(s, a))) for rx in k['pats']) and k['confirm'] for s in steps for k in CMDS)
        if danger and not force:
            self.pending = {'kind': 'confirm', 'run': lambda: self._macro(c, a)}
            return ['⚠ 「%s」には あぶない 操作が ふくまれます。ぜんぶ 実行して いいですか? (はい / いいえ)\n  %s' % (c['name'], ' → '.join(steps))]
        return self._macro(c, a)

    def _sub(self, s, a):
        return s.replace('{user}', a.u or '').replace('{n}', str(a.n if a.n is not None else '')).replace('{text}', a.text or '')

    def _macro(self, c, a):
        out = ['✨ 「%s」を 実行します' % c['name']]
        for s in c.get('steps', []):
            out += ['・' + r for r in self.handle(self._sub(s, a), force=True)]
        return out

    # --- 会話の 小道具 ---
    def desc_stages(self, uid):
        cl = self.api(op='stageclears', id=uid)
        ns = [x[0] + 1 for x in cl]
        if not ns:
            return 'まだ 1つも クリアして いません'
        runs, s = [], ns[0]
        for p, q in zip(ns, ns[1:] + [None]):
            if q != p + 1:
                runs.append('%d' % s if s == p else '%d〜%d' % (s, p))
                s = q
        return '%d こ クリア済み(%s)' % (len(ns), ', '.join(runs))


def reg_count():
    return len(CMDS)


# ======================================================================
#  コマンド(ここから 100こ以上)
# ======================================================================
ST = r'(★|星|スター|ほし|ポイント)'
STG = r'(ステージ|クリア|面|めん)'
ON = r'(にして|にする|に変更|へ変更|にセット|にしたい|にかえて|に変えて|にしてね|にしてください|にしろ)'


def _setstars(e, uid, v, label=''):
    old = e.user_rec(uid)['stars']
    e.api(op='stars', id=uid, v=max(0, int(v)))
    e.undo = lambda: e.api(op='stars', id=uid, v=old) and '↩ %s の ★を %d に もどしました' % (uid, old)
    return '★ %s の ★: %d → %d %s' % (uid, old, max(0, int(v)), label)


# ---------- 👤 ユーザー ----------
@cmd('ban', 'user', 'BANする', [r'(ban|バン|ばん|追放|出禁|出入り禁止|使えなく|アクセス禁止)', r'(ログイン|入れ)(できなく|させない|禁止)'], ('user',), True, 'natをBANして')
def c_ban(e, a):
    if re.search(r'解除|はずし|外し|といて|解いて|取り消|許して|ゆるして|戻して', a.norm):
        return c_unban(e, a)
    e.api(op='ban', id=a.u, v=True)
    uid = a.u
    e.undo = lambda: e.api(op='ban', id=uid, v=False) and '↩ %s の BANを 解除しました' % uid
    return '🔨 %s を BAN しました(ログイン中なら 切断されます)' % a.u


@cmd('unban', 'user', 'BANを解除する', [r'(ban|バン|ばん).{0,6}(解除|はずし|外し|といて|解いて|取り消|許して|ゆるして)', r'(アンバン|unban|ban解除|禁止.{0,3}(解除|はずし))'], ('user',), False, 'natのBANを解除して')
def c_unban(e, a):
    e.api(op='ban', id=a.u, v=False)
    return '🕊 %s の BANを 解除しました' % a.u


@cmd('kick', 'user', '切断(キック)する', [r'(切断|キック|kick|追い出|おいだ|落として|ログアウトさせ|つなげなく|切って)'], ('user',), False, 'natを切断して')
def c_kick(e, a):
    r = e.api(op='kick', id=a.u)
    return '👢 %s を 切断しました' % a.u if r == 'ok' else '%s は いま オンラインでは ないみたい' % a.u


@cmd('stars_set', 'star', '★を〇〇にする', [ST + r'.{0,12}' + ON, ST + r'(を|は)?\d+(個|こ)?(に|へ)(して|する|変更|セット)', r'\d+(個|こ)?.{0,3}' + ST + r'.{0,4}(にして|にする|に変更|にセット|で)'], ('user', 'n'), False, 'natの★を100にして')
def c_stars_set(e, a):
    if re.search(r'(増や|ふやし|足し|たし|あげ|追加|プレゼント)', a.norm) and not re.search(ON, a.norm):
        return c_stars_add(e, a)
    return _setstars(e, a.u, a.n)


@cmd('stars_add', 'star', '★をふやす', [ST + r'.{0,10}(増や|ふやし|足し|たし|あげ|追加|プレゼント|付与|あたえ|渡し)', r'\d+(個|こ)?.{0,4}(増や|ふやし|足し|たし|あげて|追加|プレゼント|付与|あたえ|渡し)', r'(増や|ふやし|足し|あげ|追加|プレゼント).{0,4}\d+'], ('user', 'n'), False, 'natに★を50あげて')
def c_stars_add(e, a):
    old = e.user_rec(a.u)['stars']
    return _setstars(e, a.u, old + a.n, '(+%d)' % a.n)


@cmd('stars_sub', 'star', '★をへらす', [ST + r'.{0,10}(減ら|へら|引い|ひい|とって|取って|没収|ぼっしゅう|取り上げ|とりあげ|マイナス)', r'\d+(個|こ)?.{0,4}(減ら|へら|引い|ひい|没収|取り上げ|とりあげ|マイナス|とって|取って)'], ('user', 'n'), False, 'natの★を30へらして')
def c_stars_sub(e, a):
    old = e.user_rec(a.u)['stars']
    return _setstars(e, a.u, max(0, old - a.n), '(-%d)' % a.n)


@cmd('stars_zero', 'star', '★を0にする', [ST + r'.{0,8}(0|ゼロ|ぜろ|空|リセット|なくして|ゼロに)(にして|にする|に|して)?', ST + r'.{0,6}(全部|ぜんぶ).{0,4}(没収|消して|けして|とって|取って)'], ('user',), False, 'natの★をリセット')
def c_stars_zero(e, a):
    return _setstars(e, a.u, 0)


@cmd('stars_show', 'star', '★を見る', [ST + r'.{0,14}(いくつ|どのくらい|どれくらい|どれぐらい|何個|なんこ|いくら|ある|持って|もって|教えて|みせて|見せて|確認|は\?|は$)', r'(今|いま).{0,6}(どのくらい|どれくらい|いくつ|何個)', r'(いくつ|どのくらい|どれくらい|どれぐらい).{0,6}(ある|持って|もって)'], (), False, 'natの★はいくつ?')
def c_stars_show(e, a):
    if a.u:
        r = e.user_rec(a.u)
        return '★ %s の ★は %d こ です' % (a.u, r['stars'])
    us = e.users(True)
    top = sorted(us, key=lambda u: -u['stars'])[:3]
    return '★ みんなの ★は ぜんぶで %d こ(%d人)。いちばん多いのは %s' % (sum(u['stars'] for u in us), len(us), '、'.join('%s(%d)' % (u['id'], u['stars']) for u in top))


@cmd('play_set', 'user', 'プレイ時間をかえる', [r'(プレイ時間|あそんだ時間|play).{0,10}' + ON, r'(プレイ時間|あそんだ時間).{0,8}\d+(分|ふん)'], ('user', 'n'), False, 'natのプレイ時間を60分にして')
def c_play_set(e, a):
    e.api(op='play', id=a.u, v=a.n * 60)
    return '⏱ %s の プレイ時間を %d 分に しました' % (a.u, a.n)


@cmd('userinfo', 'user', 'くわしい情報', [r'(詳しく|くわしく|詳細|情報|プロフィール|どんな人|どんなひと|について|info|のこと教えて|見せて|みせて|調べて|しらべて|確認)'], ('user',), False, 'natの詳しい情報')
def c_userinfo(e, a):
    r = e.api(op='userinfo', id=a.u)
    top = ('%d-%d' % (r['top'] // 10 + 1, r['top'] % 10 + 1)) if r['top'] >= 0 else '-'
    lines = ['👤 %s %s' % (r['id'], r.get('icon', '')),
             '  ★%d / プレイ %d分 / クリア %d こ(最高 %s)' % (r['stars'], r['play'] // 60, r['clear'], top),
             '  いま: %s' % (('オンライン ' + r.get('where', '')) if r['online'] else 'オフライン'),
             '  フレンド %d人 / %s%s%s' % (r['friends'], 'BAN中 ' if r['ban'] else '', 'テストユーザー ' if r['tester'] else '', 'FGID:' + r['fg'] if r.get('fg') else '')]
    if r.get('best'):
        lines.append('  ベスト: ' + ', '.join('ステージ%d %.1f秒' % (s + 1, t) for s, t in r['best'][:3]))
    return '\n'.join(lines)


@cmd('setpw', 'user', 'パスワードをリセット', [r'(パスワード|ぱすわーど|pw|暗証).{0,8}(変えて|変更|再設定|リセット|かえて|設定|直して|忘れた|わすれた)'], ('user',), True, 'natのパスワードをリセット')
def c_setpw(e, a):
    pw = a.text or ''.join(secrets.choice('abcdefghjkmnpqrstuvwxyz23456789') for _ in range(8))
    e.api(op='setpw', id=a.u, v=pw)
    return '🔑 %s の 仮パスワードを 「%s」に しました(本人に 伝えて、設定で 変えてもらってね)' % (a.u, pw)


@cmd('tester_on', 'user', 'テストユーザーにする', [r'テスト.{0,6}(にして|にする|追加|付けて|つけて|権限|させて|任命|登録)'], ('user',), False, 'natをテストユーザーにして')
def c_tester_on(e, a):
    if re.search(r'解除|外して|はずして|やめ|取り消|消して', a.norm):
        return c_tester_off(e, a)
    e.api(op='tester', id=a.u, v=1)
    return '🧪 %s を テストユーザーに しました' % a.u


@cmd('tester_off', 'user', 'テストユーザーをやめる', [r'テスト.{0,6}(解除|外して|はずして|やめ|取り消|消して|剥奪)'], ('user',), False, 'natのテストユーザーを解除')
def c_tester_off(e, a):
    e.api(op='tester', id=a.u, v=0)
    return '🧪 %s の テストユーザーを 解除しました' % a.u


@cmd('clrimg', 'user', 'アイコン画像を消す', [r'(アイコン|画像|写真|プロフ画).{0,8}(消して|けして|削除|クリア|リセット|はがして|外して)'], ('user',), False, 'natの画像を消して')
def c_clrimg(e, a):
    e.api(op='clrimg', id=a.u)
    return '🖼 %s の 画像を 消しました' % a.u


@cmd('fg_unlink', 'user', 'FGID連携をはずす', [r'(fg|fgid|fglogin|連携).{0,8}(解除|外して|はずして)'], ('user',), True, 'natのFG連携を解除')
def c_fg_unlink(e, a):
    return '🔗 FG連携を 解除しました' if e.api(op='fg_unlink', id=a.u) == 'ok' else '連携は ありませんでした'


@cmd('say_to', 'user', '1人にメッセージ', [r'(メッセージ|伝えて|つたえて|送って|おくって|言って|いって|知らせて|しらせて).{0,12}$', r'(メッセージ|伝えて|つたえて).{0,4}(を)?(送|おく)'], ('user', 'text'), False, 'natに「こんにちは」と伝えて')
def c_say_to(e, a):
    r = e.api(op='sayto', id=a.u, text=a.text)
    return '💬 %s に 送りました' % a.u if r == 'ok' else '%s は いま オフラインです(送れませんでした)' % a.u


@cmd('is_online', 'user', 'オンラインか', [r'(オンライン|ログイン|いる|居る|来て|きて|ログイン中|遊んで|あそんで).{0,6}(\?|か|かな|？|$)'], ('user',), False, 'natは今オンライン?')
def c_is_online(e, a):
    r = e.user_rec(a.u)
    return '🟢 %s は オンラインです' % a.u if r['online'] else '⚫ %s は オフラインです' % a.u


@cmd('where', 'user', 'いまどこ?', [r'(どこ|何してる|なにしてる|場所|どんな状態|where)'], ('user',), False, 'natはどこにいる?')
def c_where(e, a):
    r = e.api(op='userinfo', id=a.u)
    return '📍 %s: %s' % (a.u, ('オンライン(%s)' % r.get('where', '?')) if r['online'] else 'オフラインです')


@cmd('best_times', 'user', 'ベストタイム', [r'(ベスト|最速|自己ベスト|タイム|記録|ベストタイム)'], ('user',), False, 'natのベストタイム')
def c_best(e, a):
    r = e.api(op='userinfo', id=a.u)
    b = r.get('best') or []
    return ('🏅 %s の ベスト: ' % a.u + ', '.join('ステージ%d … %.2f秒' % (s + 1, t) for s, t in b)) if b else '%s は まだ 記録が ありません' % a.u


@cmd('friends', 'user', 'フレンドの数', [r'(フレンド|友達|ともだち).{0,6}(何人|なんにん|数|いくつ)'], ('user',), False, 'natのフレンドは何人?')
def c_friends(e, a):
    return '👥 %s の フレンドは %d人' % (a.u, e.api(op='userinfo', id=a.u)['friends'])


# ---------- 🏁 ステージ ----------
@cmd('clear_set', 'stage', 'クリア数をきめる', [STG + r'.{0,10}\d+.{0,6}(まで|に|にして|にする|に変更|セット)', r'\d+(個|こ|面|つ)?(まで|に).{0,4}' + STG + r'.{0,6}(して|にする|セット)'], ('user', 'n'), False, 'natのステージ数を50にして')
def c_clear_set(e, a):
    n = max(0, min(120, a.n))
    before = e.api(op='stageclears', id=a.u)
    e.api(op='stageset', id=a.u, n=n)
    e.undo = lambda: _restore_stages(e, a.u, before)
    return '🏁 %s の クリア数を %d こ(1〜%d面)に しました' % (a.u, n, n)


def _restore_stages(e, uid, before):
    e.api(op='stagerange', id=uid, a=1, b=120, v=0)
    for s, t in before:
        e.api(op='stagerange', id=uid, a=s + 1, b=s + 1, v=1, t=t)
    return '↩ %s の ステージを もとに もどしました' % uid


@cmd('clear_all', 'stage', '全ステージをクリア済みに', [STG + r'.{0,8}(全部|ぜんぶ|すべて|全て|コンプ|オール|(?<![0-9])120)', r'(全部|ぜんぶ|すべて|全て|コンプ|オール).{0,6}' + STG], ('user',), False, 'natの全ステージをクリア')
def c_clear_all(e, a):
    if re.search(r'(リセット|ゼロ|消して|けして|初期化|未クリア)', a.norm):
        return c_clear_reset(e, a)
    a.ns = [120]
    return c_clear_set(e, a)


@cmd('clear_reset', 'stage', 'クリアをリセット', [STG + r'.{0,8}(リセット|(?<![0-9])0に|ゼロ|消して|けして|初期化|やりなおし|はじめから)'], ('user',), True, 'natのステージをリセット')
def c_clear_reset(e, a):
    a.ns = [0]
    return c_clear_set(e, a)


def _range(a):
    ns = a.ns
    if len(ns) < 2:
        raise MenError('はんいを 「10〜20」のように 教えてね')
    return min(ns[0], ns[1]), max(ns[0], ns[1])


@cmd('clear_range', 'stage', 'はんいをクリア済みに', [r'\d+\s*(〜|~|から|-|ー|～)\s*\d+.{0,8}(クリア|ステージ|面).{0,6}(にして|にする|済み|あげて|開放)', r'\d+\s*(〜|~|から|-|ー|～)\s*\d+.{0,6}(クリア)'], ('user',), False, 'natの10〜20面をクリア済みに')
def c_clear_range(e, a):
    if re.search(r'(未クリア|クリア.{0,3}(取り消|消し|外し|はずし|リセット)|消して)', a.norm):
        return c_unclear_range(e, a)
    lo, hi = _range(a)
    e.api(op='stagerange', id=a.u, a=lo, b=hi, v=1)
    return '🏁 %s の ステージ %d〜%d を クリア済みに しました' % (a.u, lo, hi)


@cmd('unclear_range', 'stage', 'はんいを未クリアに', [r'\d+\s*(〜|~|から|-|ー|～)\s*\d+.{0,8}(未クリア|クリア.{0,3}(取り消|消し|外し|はずし|リセット)|消して)'], ('user',), False, 'natの10〜20面を未クリアに')
def c_unclear_range(e, a):
    lo, hi = _range(a)
    e.api(op='stagerange', id=a.u, a=lo, b=hi, v=0)
    return '🏁 %s の ステージ %d〜%d を 未クリアに しました' % (a.u, lo, hi)


@cmd('stages_show', 'stage', 'クリアしたステージを見る', [STG + r'.{0,12}(いくつ|何個|なんこ|どのくらい|どれくらい|何面|数|状況|教えて|みせて|見せて|進み|どこまで)', r'(どこまで|何面).{0,6}(進|クリア)'], ('user',), False, 'natのステージ数は?')
def c_stages_show(e, a):
    return '🏁 %s: %s' % (a.u, e.desc_stages(a.u))


@cmd('stagesum', 'stage', 'ステージ全体のまとめ', [r'(ステージ|面).{0,8}(まとめ|統計|サマリ|全体|みんな|何人クリア|クリア人数)'], (), False, 'ステージのまとめ')
def c_stagesum(e, a):
    r = e.api(op='stagesum')
    cnt = r['cnt']
    cl = sum(1 for x in cnt if x)
    return '🏁 クリアされた ステージは %d/120 面。クリア人数が いちばん多いのは ステージ%d(%d人)' % (cl, cnt.index(max(cnt)) + 1, max(cnt)) if cl else '🏁 まだ だれも クリアしていません'


@cmd('hardest', 'stage', 'いちばん難しいステージ', [r'(難しい|むずかしい|ムズい|きびしい|クリア.{0,3}(少ない|してない|されてない)).{0,8}(ステージ|面)', r'(ステージ|面).{0,6}(難しい|むずかしい|クリア.{0,3}(少ない|されてない))'], (), False, '一番難しいステージは?')
def c_hardest(e, a):
    cnt = e.api(op='stagesum')['cnt']
    cl = [(c, i + 1) for i, c in enumerate(cnt) if c > 0]
    if not cl:
        return 'まだ 記録が ありません'
    lo = sorted(cl)[:3]
    return '🔥 クリアした人が 少ない ステージ: ' + ', '.join('ステージ%d(%d人)' % (i, c) for c, i in lo)


@cmd('stage_rank', 'stage', 'ステージのランキング', [r'(ステージ|面)\s*\d+.{0,8}(ランキング|ベスト|最速|1位|上位|記録|トップ)', r'\d+\s*(面|ステージ).{0,6}(ランキング|ベスト|最速|記録)'], ('n',), False, 'ステージ10のランキング')
def c_stage_rank(e, a):
    k = max(1, min(120, a.n))
    r = e.api(op='stage', n=k - 1)
    return ('🏆 ステージ%d: ' % k + ', '.join('%d位 %s(%.2f秒)' % (i + 1, u, t) for i, (u, t) in enumerate(r[:5]))) if r else 'ステージ%d は まだ 記録が ありません' % k


# ---------- ユーザーぜんいん・ランキング ----------
@cmd('give_all', 'star', '全員に★をあげる', [r'(全員|みんな|皆|全ユーザー|ぜんいん).{0,10}(\d+).{0,8}(あげ|増や|配|プレゼント|付与|足し)', r'(全員|みんな|皆|全ユーザー).{0,8}' + ST + r'.{0,8}(あげ|増や|配|プレゼント|付与|足し)'], ('n',), True, '全員に★を100あげて')
def c_give_all(e, a):
    n = 0
    for u in e.users(True):
        e.api(op='stars', id=u['id'], v=u['stars'] + a.n)
        n += 1
    return '🎁 %d人に ★を %d こずつ あげました' % (n, a.n)


@cmd('set_all', 'star', '全員の★をそろえる', [r'(全員|みんな|皆|全ユーザー).{0,10}' + ST + r'.{0,8}' + ON, r'(全員|みんな|皆|全ユーザー).{0,10}\d+.{0,3}(に|で)(して|する|そろえ)'], ('n',), True, '全員の★を0にして')
def c_set_all(e, a):
    us = e.users(True)
    for u in us:
        e.api(op='stars', id=u['id'], v=a.n)
    return '★ %d人の ★を %d こに しました' % (len(us), a.n)


@cmd('ban_list', 'user', 'BANされている人', [r'(ban|バン).{0,8}(してる|されてる|一覧|リスト|だれ|誰|いる|何人|中)'], (), False, 'BANされている人は?')
def c_ban_list(e, a):
    b = [u['id'] for u in e.users(True) if u['ban']]
    return '🔨 BAN中: ' + '、'.join(b) if b else '🔨 BANされている人は いません'


@cmd('top_stars', 'star', '★ランキング', [ST + r'.{0,8}(ランキング|多い|一番|いちばん|トップ|上位|ベスト|持ち)', r'(ランキング|一番|いちばん|トップ|上位).{0,6}' + ST], (), False, '★ランキング')
def c_top_stars(e, a):
    us = sorted(e.users(True), key=lambda u: -u['stars'])[:5]
    return '🏆 ★ランキング\n' + '\n'.join('  %d位 %s  ★%d' % (i + 1, u['id'], u['stars']) for i, u in enumerate(us))


@cmd('top_clear', 'stage', 'クリア数ランキング', [STG + r'.{0,8}(ランキング|多い|一番|いちばん|トップ|上位)', r'(進んで|すすんで).{0,4}(る|いる).{0,4}(人|ひと)'], (), False, 'クリア数ランキング')
def c_top_clear(e, a):
    us = sorted(e.users(True), key=lambda u: -u['clear'])[:5]
    return '🏆 クリア数ランキング\n' + '\n'.join('  %d位 %s  %d面' % (i + 1, u['id'], u['clear']) for i, u in enumerate(us))


@cmd('users_list', 'user', 'ユーザー一覧', [r'(ユーザー|人|アカウント).{0,8}(一覧|リスト|全員|何人|数|いる|だれ|誰)', r'(登録|ユーザー).{0,4}(何人|数)'], (), False, 'ユーザー一覧')
def c_users_list(e, a):
    us = e.users(True)
    return '👥 ユーザー %d人: ' % len(us) + '、'.join(u['id'] for u in us[:40]) + (' …' if len(us) > 40 else '')


@cmd('online_list', 'user', 'いまオンラインの人', [r'(オンライン|ログイン中|今|いま).{0,8}(だれ|誰|何人|一覧|リスト|いる|ひと|人)', r'(だれ|誰).{0,4}(オンライン|ログイン|いる)'], (), False, '今オンラインの人は?')
def c_online_list(e, a):
    o = [u['id'] for u in e.users(True) if u['online']]
    return '🟢 オンライン %d人: %s' % (len(o), '、'.join(o)) if o else '⚫ いま オンラインの人は いません'


@cmd('testers_list', 'user', 'テストユーザー一覧', [r'テスト.{0,6}(一覧|だれ|誰|リスト|いる|何人)'], (), False, 'テストユーザーは誰?')
def c_testers(e, a):
    t = [u['id'] for u in e.users(True) if u.get('tester')]
    return '🧪 テストユーザー: ' + '、'.join(t) if t else '🧪 テストユーザーは いません'


@cmd('zero_stars', 'star', '★が0の人', [ST + r'.{0,8}(0|ゼロ|ない|持ってない|もってない).{0,6}(人|ユーザー|だれ|誰)'], (), False, '★が0の人は?')
def c_zero_stars(e, a):
    z = [u['id'] for u in e.users(True) if u['stars'] == 0]
    return '★0の人(%d人): ' % len(z) + '、'.join(z[:30]) if z else '★0の人は いません'


@cmd('never_played', 'user', 'まだ遊んでない人', [r'(プレイ|あそんで).{0,6}(してない|ゼロ|0|少ない|ない).{0,6}(人|ユーザー|だれ|誰)', r'(まだ|ぜんぜん|全然).{0,6}(遊んで|あそんで|プレイ).{0,4}(ない|ません).{0,4}(人|ユーザー)?'], (), False, 'まだ遊んでない人は?')
def c_never(e, a):
    z = [u['id'] for u in e.users(True) if u['play'] == 0 and u['clear'] == 0]
    return '🌱 まだ 遊んでいない人(%d人): ' % len(z) + '、'.join(z[:30]) if z else '🌱 みんな 遊んでいます'


@cmd('total_stars', 'star', '★の合計', [ST + r'.{0,6}(合計|ぜんぶで|全部で|総|トータル)'], (), False, '★の合計は?')
def c_total_stars(e, a):
    us = e.users(True)
    return '★ ぜんぶで %d こ(%d人)' % (sum(u['stars'] for u in us), len(us))


@cmd('total_play', 'user', 'プレイ時間の合計', [r'(プレイ時間|あそんだ時間).{0,6}(合計|ぜんぶで|全部で|総|トータル)'], (), False, 'プレイ時間の合計は?')
def c_total_play(e, a):
    s = sum(u['play'] for u in e.users(True))
    return '⏱ みんなの プレイ時間は 合計 %d時間%d分' % (s // 3600, s % 3600 // 60)


# ---------- 🖥 サーバー ----------
@cmd('status', 'server', 'サーバーの状況', [r'(サーバー|ゲーム).{0,6}(状況|ステータス|状態|様子|どう|元気|生きてる|いきてる|大丈夫|だいじょうぶ)', r'(状況|ステータス|status)', r'(今|いま).{0,3}の?(サーバー)'], (), False, '今のサーバー状況は?')
def c_status(e, a):
    s = e.api(op='status')
    up = s['up']
    t0 = time.time()
    e.api(op='status')
    ms = int((time.time() - t0) * 1000)
    return ('🖥 サーバーは 元気です 🟢\n  オンライン %d人(あそび中 %d人) / 接続 %d / ルーム %d\n  稼働 %d時間%d分 / 応答 %dms'
            % (s['online'], s['playing'], s['conn'], s['rooms'], up // 3600, up % 3600 // 60, ms))


@cmd('uptime', 'server', '稼働時間', [r'(稼働|起動.{0,3}(時間|から)|uptime|何時間.{0,4}(動|稼働)|どれくらい動)'], (), False, 'サーバーの稼働時間は?')
def c_uptime(e, a):
    up = e.api(op='status')['up']
    return '⏳ 起動してから %d日 %d時間 %d分' % (up // 86400, up % 86400 // 3600, up % 3600 // 60)


@cmd('online_count', 'server', 'オンライン人数', [r'(何人|なんにん|人数).{0,8}(オンライン|ログイン|いる|遊んで|あそんで)', r'(オンライン|ログイン).{0,6}(何人|人数|数)'], (), False, '今何人オンライン?')
def c_online_count(e, a):
    s = e.api(op='status')
    return '🟢 オンライン %d人(あそび中 %d人 / 接続 %d)' % (s['online'], s['playing'], s['conn'])


@cmd('rooms', 'server', 'ルームの数', [r'(ルーム|部屋|へや).{0,6}(何|数|いくつ)'], (), False, 'ルームはいくつ?')
def c_rooms(e, a):
    return '🚪 ルームは %d こ あります' % e.api(op='status')['rooms']


@cmd('version', 'server', 'バージョン', [r'(バージョン|版|ばーじょん|ver)'], (), False, 'バージョンは?')
def c_version(e, a):
    r = e.api(op='version')
    sv = ((r.get('mods') or {}).get('server.py') if isinstance(r, dict) else None) or '?'
    return '🔖 管理ツール %s / サーバー %s' % (getattr(e.ctx, 'version', '?'), sv)


@cmd('versions_detail', 'server', 'ぶひんごとのバージョン', [r'(バージョン|版).{0,6}(詳しく|詳細|ぜんぶ|全部|一覧|部品|ごと)'], (), False, 'バージョンを詳しく')
def c_versions(e, a):
    r = e.api(op='version')
    mods = r.get('mods') if isinstance(r, dict) else None
    return '🔖 ' + '、'.join('%s=%s' % (k, v) for k, v in (mods or {}).items()) if mods else '🔖 ' + json.dumps(r, ensure_ascii=False)[:300]


@cmd('ports', 'server', 'ポート番号', [r'(ポート|port)'], (), False, 'ポート番号は?')
def c_ports(e, a):
    p = e.ctx.ports
    return '🔌 ゲーム %d / 内部HTTP %d / 通信 %d / 管理 %d' % (p['game'], p['inner'], p['ws'], p['admin'])


@cmd('broadcast', 'server', '全員にお知らせ', [r'(全員|みんな|皆|ぜんいん).{0,10}(お知らせ|メッセージ|伝えて|つたえて|送って|放送|アナウンス|言って)', r'(アナウンス|放送|一斉)'], ('text',), False, '全員に「5分後に再起動します」と伝えて')
def c_broadcast(e, a):
    e.api(op='say', text=a.text)
    return '📢 全員に 送りました: ' + a.text


@cmd('newspush', 'server', 'お知らせを再送', [r'(お知らせ|ニュース).{0,8}(再送|プッシュ|送り直|送りなお|更新して|push|配信)'], (), False, 'お知らせを再送して')
def c_newspush(e, a):
    e.api(op='newspush')
    return '📰 お知らせを ログイン中の みんなに 送りました'


@cmd('restart', 'server', 'サーバー再起動', [r'(再起動|リスタート|restart|再スタート|起動しなおし)'], (), True, 'サーバーを再起動して')
def c_restart(e, a):
    e.api(op='restart')
    return '🔄 再起動を 頼みました(数秒で もどります)'


@cmd('stop', 'server', 'サーバー停止', [r'(サーバー).{0,6}(停止|止めて|とめて|シャットダウン|落として|終了|おとして)', r'(停止|シャットダウン).{0,4}(して|お願い)'], (), True, 'サーバーを停止して')
def c_stop(e, a):
    e.api(op='stop')
    return '⏹ サーバーを 止めました(データは 保存済み)'


@cmd('reload', 'server', 'ステージ再読み込み', [r'(再読み込み|リロード|reload|読み直|読みなお)'], (), False, '再読み込みして')
def c_reload(e, a):
    e.api(op='reload')
    return '♻ 読みなおしました'


@cmd('tunnel_status', 'server', '外から入る状態', [r'(トンネル|外から|公開|cloudflare|クラウドフレア|tailscale).{0,8}(状態|どう|状況|url|アドレス|教えて|つながって)'], (), False, '外から入れる状態は?')
def c_tunnel(e, a):
    r = e.api(op='tunnel')
    u = e.ctx.urls().get('ext') or ''
    return '🌐 外から入る: ' + (u if u else (json.dumps(r, ensure_ascii=False)[:200] if r else '設定なし'))


@cmd('tunnel_start', 'server', 'トンネル開始', [r'(トンネル|外に|公開).{0,6}(開始|始めて|はじめて|スタート|つけて|オン|開いて|ひらいて)'], (), False, 'トンネルを開始して')
def c_tunnel_start(e, a):
    e.api(op='tunnel_start')
    return '🌐 トンネルを 開始しました(URLが 出るまで 少し まってね)'


@cmd('tunnel_stop', 'server', 'トンネル停止', [r'(トンネル|外に|公開).{0,6}(停止|止めて|とめて|やめ|オフ|閉じて|とじて)'], (), True, 'トンネルを止めて')
def c_tunnel_stop(e, a):
    e.api(op='tunnel_stop')
    return '🌐 トンネルを 止めました'


@cmd('cluster_status', 'server', '同期の状態', [r'(同期|クラスタ|サブ|メイン).{0,6}(状態|どう|状況|ステータス)'], (), False, '同期の状態は?')
def c_cluster(e, a):
    return '🔁 ' + json.dumps(e.api(op='cluster'), ensure_ascii=False)[:300]


@cmd('cluster_sync', 'server', '今すぐ同期', [r'(同期).{0,6}(して|実行|いますぐ|今すぐ|開始)'], (), False, '今すぐ同期して')
def c_sync(e, a):
    e.api(op='cluster_sync')
    return '🔁 同期を 頼みました'


@cmd('log', 'server', 'ログを見る', [r'(ログ|log).{0,8}(見せて|みせて|教えて|最近|直近|最新|確認|出して)'], (), False, '最近のログを見せて')
def c_log(e, a):
    n = min(a.n or 8, 30)
    r = e.api(op='log', n=n) or []
    return '📜 ログ(新しい %d行)\n' % len(r) + '\n'.join(str(x)[:120] for x in r[-n:])


def _data_files(e):
    return [os.path.join(e.ctx.D, f) for f in ('users.json', 'scores.json', 'stages.json') if os.path.exists(os.path.join(e.ctx.D, f))]


@cmd('backup_now', 'server', 'バックアップをとる', [r'(バックアップ|backup).{0,8}(して|とって|取って|作って|今すぐ|お願い|保存)'], (), False, '今すぐバックアップして')
def c_backup(e, a):
    d = os.path.join(e.ctx.D, 'backup_menmen', time.strftime('%Y%m%d_%H%M%S'))
    os.makedirs(d, exist_ok=True)
    fs = _data_files(e)
    for p in fs:
        shutil.copy2(p, d)
    return '💾 バックアップしました(%d ファイル)→ %s' % (len(fs), d)


@cmd('backups_list', 'server', 'バックアップ一覧', [r'(バックアップ).{0,6}(一覧|いつ|ある|リスト|何個|どれ)'], (), False, 'バックアップ一覧')
def c_backups(e, a):
    d = os.path.join(e.ctx.D, 'backup_menmen')
    l = sorted(os.listdir(d)) if os.path.isdir(d) else []
    return '💾 バックアップ %d こ: %s' % (len(l), ', '.join(l[-5:])) if l else '💾 まだ バックアップは ありません(「バックアップして」で とれるよ)'


@cmd('data_size', 'server', 'データの大きさ', [r'(データ|ファイル|users).{0,6}(サイズ|大きさ|重さ|容量|どのくらい)'], (), False, 'データの大きさは?')
def c_size(e, a):
    return '📏 ' + '、'.join('%s %.1fKB' % (os.path.basename(p), os.path.getsize(p) / 1024) for p in _data_files(e))


@cmd('http_check', 'server', 'ゲーム画面の確認', [r'(配信|ゲーム画面|http|画面).{0,6}(確認|チェック|ok|大丈夫|生きて|見れる|みれる)'], (), False, 'ゲーム画面は見れる?')
def c_http(e, a):
    ms = e.ctx.http_check()
    return '🟢 ゲーム画面は 見られます(%dms)' % ms if ms is not None else '🔴 ゲーム画面に つながりません'


@cmd('ws_check', 'server', '通信の確認', [r'(通信|websocket|ws).{0,6}(確認|チェック|ok|大丈夫|生きて)'], (), False, '通信は大丈夫?')
def c_ws(e, a):
    ms = e.ctx.ws_check()
    return '🟢 通信は つながります(%dms)' % ms if ms is not None else '🔴 通信に つながりません'


@cmd('health', 'server', 'ぜんぶ診断', [r'(全部|ぜんぶ|総合|ヘルス|一通り|ひととおり).{0,6}(確認|チェック|診断|しらべて|調べて)', r'(診断|ヘルスチェック)'], (), False, 'ぜんぶ診断して')
def c_health(e, a):
    out = []
    t0 = time.time()
    try:
        e.api(op='status')
        out.append('管理API 🟢 %dms' % int((time.time() - t0) * 1000))
    except MenError as ex:
        out.append('管理API 🔴 ' + str(ex)[:40])
    for nm, f in (('ゲーム画面', e.ctx.http_check), ('通信', e.ctx.ws_check)):
        ms = f()
        out.append('%s %s' % (nm, '🟢 %dms' % ms if ms is not None else '🔴'))
    return '🩺 ' + ' / '.join(out)


@cmd('lan_ip', 'server', 'このPCのIP', [r'(ip|アドレス).{0,8}(教えて|何|いくつ|は\?|は$)', r'(このpc|うちの).{0,4}(ip)'], (), False, 'このPCのIPは?')
def c_ip(e, a):
    return '🏠 このPCの IP: %s' % (e.ctx.urls().get('lan') or '?')


@cmd('game_url', 'server', 'ゲームのURL', [r'(ゲーム|遊ぶ|あそぶ).{0,6}(url|リンク|アドレス)', r'(url|リンク).{0,6}(教えて|何|は\?)'], (), False, 'ゲームのURLは?')
def c_url(e, a):
    u = e.ctx.urls()
    return '🔗 家の中: %s\n   外から: %s' % (u.get('lan') or '?', u.get('ext') or '(なし)')


@cmd('external_url', 'server', '外からのURL', [r'(外|公開|外部|インターネット).{0,6}(url|アドレス|リンク)'], (), False, '外からのURLは?')
def c_ext(e, a):
    return '🌐 ' + (e.ctx.urls().get('ext') or '外からの URLは まだ ありません(トンネルを 開始して)')


# ---------- 🛠 ツール・QR ----------
def _qr(e, text, title):
    e.ctx.show_qr(text, title)
    return '📱 QRコードを 出しました(%s)\n   %s' % (title, text)


@cmd('qr_text', 'tool', '好きな文字のQR', [r'(qr|きゅーあーる|キューアール|二次元コード|2次元コード).{0,12}[「『"“]', r'[「『"“].+[」』"”].{0,8}(の|を|で).{0,4}(qr|キューアール|二次元コード)'], ('text',), False, 'QRコードを「https://example.com」で出して')
def c_qr_text(e, a):
    return _qr(e, a.text, '好きな文字')


@cmd('qr_ext', 'tool', '外から入るQR', [r'(qr|キューアール|二次元コード).{0,10}(外|公開|外部|インターネット|トンネル)', r'(外|公開|外部|インターネット|トンネル).{0,10}(qr|キューアール|二次元コード)'], (), False, '外から入るQRを出して')
def c_qr_ext(e, a):
    u = e.ctx.urls().get('ext')
    if not u:
        raise MenError('外からの URLが ありません(「トンネルを開始して」を 先に)')
    return _qr(e, u, '外から入る')


@cmd('qr_lan', 'tool', '家で入るQR', [r'(qr|キューアール|二次元コード).{0,10}(lan|家|うち|同じwi|ローカル|wifi|wi-fi)', r'(lan|家|うち|同じwi|ローカル|wifi).{0,10}(qr|キューアール|二次元コード)'], (), False, '家のWi-Fi用のQRを出して')
def c_qr_lan(e, a):
    return _qr(e, e.ctx.urls().get('lan') or '', '家のWi-Fi')


@cmd('qr', 'tool', 'QRコードを出す', [r'(qr|きゅーあーる|キューアール|二次元コード|2次元コード)'], (), False, 'QRコードを表示して')
def c_qr(e, a):
    u = e.ctx.urls()
    t = u.get('ext') or u.get('lan')
    if not t:
        raise MenError('ゲームの アドレスが わかりません')
    return _qr(e, t, '外から入る' if u.get('ext') else '家のWi-Fi')


@cmd('open_game', 'tool', 'ゲームを開く', [r'(ゲーム).{0,6}(開いて|ひらいて|起動|あそぶ|遊ぶ|プレイ|見せて)'], (), False, 'ゲームを開いて')
def c_open_game(e, a):
    e.ctx.open_url(e.ctx.urls().get('local'))
    return '🎮 ブラウザで ゲームを 開きました'


@cmd('open_webadmin', 'tool', 'WEB管理画面を開く', [r'(web|ウェブ|ブラウザ).{0,4}(管理).{0,6}(開いて|ひらいて|出して)', r'管理画面.{0,4}(開いて|ひらいて|出して)'], (), False, 'WEB管理画面を開いて')
def c_open_web(e, a):
    e.ctx.open_url(e.ctx.urls().get('local', '').rstrip('/') + '/admin/')
    return '🌐 WEB管理画面を 開きました'


@cmd('open_folder', 'tool', 'フォルダを開く', [r'(フォルダ).{0,6}(開いて|ひらいて|出して)'], (), False, 'フォルダを開いて')
def c_open_folder(e, a):
    e.ctx.open_folder(e.ctx.D)
    return '📂 フォルダを 開きました'


@cmd('copy_url', 'tool', 'URLをコピー', [r'(url|リンク|アドレス).{0,6}(コピー)', r'コピー.{0,6}(url|リンク|アドレス)'], (), False, 'URLをコピーして')
def c_copy(e, a):
    u = e.ctx.urls()
    t = u.get('ext') or u.get('lan')
    e.ctx.copy(t)
    return '📋 コピーしました: %s' % t


@cmd('open_tab', 'tool', 'タブを開く', [r'(タブ|画面|ページ).{0,8}(開いて|ひらいて|移動|見せて|みせて|行って|表示)', r'[「『"“].+[」』"”].{0,4}(を|の)?(開いて|ひらいて|表示)', r'(ユーザー|お知らせ|バージョン|ポート|公開|外から|同期|メンメン|パスワード|ステージ).{0,6}(タブ|画面).{0,4}(開|出|見)'], (), False, 'お知らせのタブを開いて')
def c_open_tab(e, a):
    tabs = e.ctx.tabs()
    q = (a.text or a.norm)
    q = re.sub(r'(タブ|画面|ページ|を|の|に|へ|開いて|ひらいて|移動|見せて|みせて|行って|表示|して|ください)', '', q).strip()
    for t in tabs:
        if q and (q in norm(t) or norm(t) in q):
            e.ctx.open_tab(t)
            return '📑 「%s」を 開きました' % t
    raise MenError('その名前の タブが ありません。いま あるのは: ' + '、'.join(tabs))


@cmd('lock', 'tool', '管理ツールをロック', [r'(ロック|lock|鍵かけて|画面を隠して|席を離れる|離席)'], (), False, '管理ツールをロックして')
def c_lock(e, a):
    e.ctx.lock()
    return '🔒 ロックしました'


@cmd('clear_chat', 'tool', '会話を消す', [r'(会話|チャット|画面).{0,6}(消して|けして|クリア|リセット|きれいに)'], (), False, '会話を消して')
def c_clear_chat(e, a):
    e.ctx.clear_log()
    return ''


@cmd('help', 'tool', 'ヘルプ', [r'(ヘルプ|help|使い方|つかいかた|何ができる|なにができる|できること|コマンド.{0,4}(一覧|リスト|教えて)|^\?$)'], (), False, 'ヘルプ')
def c_help(e, a):
    q = (a.text or '')
    by = {}
    for c in CMDS:
        by.setdefault(c['cat'], []).append(c)
    out = ['🐙 めんだこに 話しかけてね。コマンドは %d こ + じぶんの コマンド %d こ' % (len(CMDS), len(e.custom))]
    for k, name in CATS.items():
        if k in by:
            out.append('%s: ' % name + ' / '.join('「%s」' % c['ex'] for c in by[k][:6]) + (' …ほか %d' % (len(by[k]) - 6) if len(by[k]) > 6 else ''))
    out.append('✨ じぶんの コマンド: 「「あいさつ」と言ったら「全員に「こんにちは」と伝えて」 おぼえて」')
    out.append('(ぜんぶ見るには「コマンド一覧」 / さがすには「コマンドを探して ban」)')
    return '\n'.join(out)


@cmd('list_cmds', 'tool', 'コマンド一覧', [r'コマンド.{0,4}(一覧|リスト|ぜんぶ|全部|いくつ|何個)'], (), False, 'コマンド一覧')
def c_list(e, a):
    return '📚 コマンド一覧\n' + '\n'.join('  ・%s … 「%s」' % (c['title'], c['ex']) for c in CMDS)


@cmd('search_cmds', 'tool', 'コマンドをさがす', [r'コマンド.{0,6}(探して|さがして|検索|ある\?|あるかな)'], ('text',), False, 'コマンドを探して「ban」')
def c_search(e, a):
    q = norm(a.text)
    hit = [c for c in CMDS if q in norm(c['title']) or q in norm(c['ex'])]
    return '🔍 ' + ('\n'.join('  ・%s … 「%s」' % (c['title'], c['ex']) for c in hit[:12]) if hit else '「%s」に あう コマンドは ありません' % a.text)


# ---------- 🎲 あそび・ちょっとした 道具 ----------
@cmd('time', 'fun', '今何時?', [r'(今|いま).{0,6}(何時|なんじ|時間|時刻)|時刻|なんじ'], (), False, '今何時?')
def c_time(e, a):
    return '🕒 いまは %s です' % time.strftime('%H時%M分')


@cmd('date', 'fun', '今日は何日?', [r'(今日|きょう).{0,6}(何日|なんにち|日付|曜日|いつ)|日付|曜日'], (), False, '今日は何日?')
def c_date(e, a):
    d = datetime.date.today()
    return '📅 今日は %d年%d月%d日(%s)' % (d.year, d.month, d.day, '月火水木金土日'[d.weekday()])


@cmd('hello', 'fun', 'あいさつ', [r'^(こんにちは|こんばんは|おはよう|やあ|ハロー|hello|hi|ただいま|はじめまして|よろしく)'], (), False, 'こんにちは')
def c_hello(e, a):
    h = datetime.datetime.now().hour
    g = 'おはよう' if h < 11 else 'こんにちは' if h < 18 else 'こんばんは'
    return '%s！ 管理者さん 🐙 きょうは なにを する?(「ヘルプ」で できること)' % g


@cmd('thanks', 'fun', 'ありがとう', [r'(ありがとう|サンキュー|thanks|助かった|感謝|さんきゅ)'], (), False, 'ありがとう')
def c_thanks(e, a):
    return random.choice(['どういたしまして 🐙', 'えへへ、おやくに たてて うれしい 🐙', 'また よんでね 🐙'])


@cmd('bye', 'fun', 'おやすみ', [r'(おやすみ|さようなら|ばいばい|またね|bye|お疲れ|おつかれ)'], (), False, 'おやすみ')
def c_bye(e, a):
    return random.choice(['おつかれさま！ ゆっくり やすんでね 🐙', 'またね〜 🐙💤'])


@cmd('who', 'fun', '自己紹介', [r'(誰|だれ|何者|なにもの|名前|自己紹介).{0,6}(あなた|君|きみ|お前)|あなたは|君は|きみは|自己紹介'], (), False, 'あなたは誰?')
def c_who(e, a):
    return '🐙 ぼくは 「めんだこ」。管理ツールの MENMEN だよ。ユーザーの BANや ★の へんこう、サーバーの ようす、QRコードなど %d この コマンドを おぼえているよ。' % len(CMDS)


@cmd('omikuji', 'fun', 'おみくじ', [r'(おみくじ|運勢|占って|うらなって|今日の運)'], (), False, 'おみくじ')
def c_omikuji(e, a):
    return '🎴 ' + random.choice(['大吉！ サーバーも 絶好調', '中吉。バックアップを とると もっと いいよ', '小吉。ログを ちらっと 見てみよう', '吉。ふつうが いちばん', '末吉。こまめに 保存しよう'])


@cmd('dice', 'fun', 'サイコロ', [r'(サイコロ|ダイス|dice)'], (), False, 'サイコロをふって')
def c_dice(e, a):
    n = a.n if a.n and 2 <= a.n <= 1000 else 6
    return '🎲 %d面ダイス: %d' % (n, random.randint(1, n))


@cmd('coin', 'fun', 'コイントス', [r'(コイン|表か裏|おもてかうら|コイントス)'], (), False, 'コイントス')
def c_coin(e, a):
    return '🪙 ' + random.choice(['表', '裏'])


@cmd('pick_user', 'fun', 'ユーザーを抽選', [r'(ランダム|くじ|抽選|ガチャ|ちゅうせん).{0,8}(ユーザー|人|だれ|誰|ひとり|1人)', r'(ユーザー|人|だれ|誰).{0,6}(ランダム|抽選|くじ|えらんで|選んで)'], (), False, 'ランダムにユーザーを選んで')
def c_pick(e, a):
    us = e.users(True)
    n = min(max(a.n or 1, 1), len(us)) if us else 0
    return '🎯 当選: ' + '、'.join(u['id'] for u in random.sample(us, n)) if n else 'ユーザーが いません'


@cmd('calc', 'fun', '計算', [r'(計算|けいさん|いくつ|は\?|=).{0,2}$|^[\d\s+\-*/().×÷％%]+[=は]?\??$|\d\s*[+\-*/×÷]\s*\d'], (), False, '12*5+3は?')
def c_calc(e, a):
    ex = a.norm.replace('×', '*').replace('÷', '/').replace('x', '*')
    ex = re.sub(r'[^0-9+\-*/(). ]', '', ex).strip()
    if not ex or not re.search(r'\d', ex) or len(ex) > 60:
        raise MenError('式が よく わかりません(れい: 12*5+3)')
    if re.search(r'\*\*|//', ex):
        raise MenError('その式は つかえません')
    v = eval(compile(ex, '<calc>', 'eval'), {'__builtins__': {}}, {})        # 数字と + - * / () だけ
    return '🧮 %s = %s' % (ex, round(v, 6) if isinstance(v, float) else v)


@cmd('timer', 'fun', 'タイマー', [r'\d+\s*(分|ふん|びょう|秒|時間).{0,6}(後|あと|たったら|経ったら).{0,10}(教えて|知らせて|おしえて|通知|タイマー)', r'タイマー'], ('n',), False, '5分後に教えて')
def c_timer(e, a):
    mult = 1 / 60 if re.search(r'(秒|びょう)', a.norm) else 60 if re.search(r'時間', a.norm) else 1
    m = a.n * mult
    e.ctx.timer(m, a.text or 'じかんだよ！')
    return '⏰ %s後に おしらせします' % ('%d秒' % a.n if mult < 1 else '%d分' % m)


def _notes(e):
    return e._load(e.notes_path, [])


@cmd('memo_add', 'fun', 'メモする', [r'^(メモ|めも|覚えといて|おぼえといて|memo)[:：、 ]', r'(メモして|めもして|メモに残して)'], ('text',), False, 'メモ「バックアップを忘れない」')
def c_memo(e, a):
    l = _notes(e)
    l.append({'t': a.text, 'at': time.strftime('%m/%d %H:%M')})
    with open(e.notes_path, 'w', encoding='utf-8') as fh:
        json.dump(l, fh, ensure_ascii=False)
    return '📝 メモしました(ぜんぶで %d こ)' % len(l)


@cmd('memo_show', 'fun', 'メモを見る', [r'(メモ|めも).{0,6}(見せて|みせて|一覧|教えて|読んで|ある)'], (), False, 'メモを見せて')
def c_memo_show(e, a):
    l = _notes(e)
    return '📝 メモ\n' + '\n'.join('  %d. %s (%s)' % (i + 1, x['t'], x['at']) for i, x in enumerate(l[-10:])) if l else '📝 メモは ありません'


@cmd('memo_clear', 'fun', 'メモを消す', [r'(メモ|めも).{0,6}(消して|けして|クリア|全部消|削除)'], (), True, 'メモを消して')
def c_memo_clear(e, a):
    with open(e.notes_path, 'w', encoding='utf-8') as fh:
        json.dump([], fh)
    return '📝 メモを ぜんぶ 消しました'


# ---------- 📦 ゲームの データ ----------
@cmd('poster_list', 'data', 'ポスター一覧', [r'ポスター.{0,8}(一覧|見せて|みせて|何枚|数|ある|確認)'], (), False, 'ポスター一覧')
def c_poster_list(e, a):
    r = e.api(op='poster_list') or []
    return '🖼 ポスター %d まい: ' % len(r) + '、'.join(str((p.get('id') or p.get('u') or p) if isinstance(p, dict) else p)[:14] for p in r[:12]) if r else '🖼 ポスターは ありません'


@cmd('poster_del', 'data', 'ポスターを消す', [r'ポスター.{0,8}(消して|けして|削除|はがして|外して)'], ('user',), True, 'natのポスターを消して')
def c_poster_del(e, a):
    r = e.api(op='poster_list') or []
    n = 0
    for p in r:
        if isinstance(p, dict) and (p.get('u') == a.u or p.get('uid') == a.u or p.get('owner') == a.u):
            e.api(op='poster_del', id=a.u, pid=p.get('id') or p.get('pid'))
            n += 1
    return '🖼 %s の ポスターを %d まい はがしました' % (a.u, n)


@cmd('feedback_list', 'data', 'ご意見箱を見る', [r'(ご意見|意見|フィードバック|要望|ご要望).{0,8}(見せて|みせて|一覧|ある|届いて|何件|新着|確認|読んで)'], (), False, 'ご意見箱を見せて')
def c_feedback(e, a):
    r = e.api(op='fb_list') or []
    if not r:
        return '📮 ご意見は まだ ありません'
    return '📮 ご意見 %d 件(新しい順)\n' % len(r) + '\n'.join('  ・%s: %s' % (x.get('u') or x.get('id') or '?', str(x.get('t') or x.get('text') or x.get('m') or '')[:50]) for x in r[:5] if isinstance(x, dict))


@cmd('mt_list', 'data', 'めんチューブの動画', [r'(めんちゅーぶ|めんチューブ|メンチューブ|動画).{0,8}(一覧|見せて|みせて|何本|ある|確認)'], (), False, 'めんチューブの動画一覧')
def c_mt(e, a):
    r = e.api(op='mt_vlist') or []
    return '📺 動画 %d 本: ' % len(r) + '、'.join(str(x.get('title') or x.get('id') or '?')[:14] for x in r[:8] if isinstance(x, dict)) if r else '📺 動画は ありません'


@cmd('mt_del', 'data', '動画を消す', [r'(動画).{0,6}(消して|けして|削除|非公開)'], ('text',), True, '動画を消して「動画のID」')
def c_mt_del(e, a):
    e.api(op='mt_vdel', id=a.text)
    return '📺 動画を 消しました'


# ---------- ✨ じぶんの コマンド・取り消し ----------
@cmd('teach', 'custom', 'コマンドをおぼえる', [r'[「『"“].+[」』"”]\s*(と|って)\s*(言ったら|いったら|言われたら|入力したら|打ったら|言うと).{0,6}[「『"“]'], (), False, '「あいさつ」と言ったら「全員に「こんにちは」と伝えて」おぼえて')
def c_teach(e, a):
    m = re.search(r'[「『"“](.+?)[」』"”]\s*(?:と|って)\s*(?:言ったら|いったら|言われたら|入力したら|打ったら|言うと)\s*[、,]?\s*[「『"“](.+)[」』"”]', a.raw)
    if not m:
        raise MenError('「AAA」と言ったら「BBB」 の かたちで 教えてね')
    name, body = m.group(1).strip(), m.group(2).strip()
    steps = [s.strip() for s in re.split(r'→|＞＞|;|；', body) if s.strip()]
    e.custom = [c for c in e.custom if c['name'] != name]
    e.custom.append({'name': name, 'phrases': [name], 'steps': steps})
    e.save_custom()
    return '✨ おぼえました! 「%s」と 言うと → %s' % (name, ' → '.join(steps))


@cmd('custom_list', 'custom', 'じぶんのコマンド一覧', [r'(自分|じぶん|カスタム|オリジナル|おぼえた).{0,6}(コマンド).{0,6}(一覧|見せて|リスト|ある)', r'おぼえた.{0,4}(こと|コマンド)'], (), False, 'じぶんのコマンド一覧')
def c_custom_list(e, a):
    return ('✨ じぶんの コマンド %d こ\n' % len(e.custom) + '\n'.join('  ・「%s」→ %s' % (c['name'], ' → '.join(c['steps'])) for c in e.custom)) if e.custom else '✨ まだ ありません(「「A」と言ったら「B」」で おぼえさせてね)'


@cmd('custom_del', 'custom', 'コマンドをわすれる', [r'(コマンド|おぼえた).{0,8}(忘れて|わすれて|削除|消して)', r'[「『"“].+[」』"”].{0,6}(忘れて|わすれて)'], ('text',), False, 'コマンドを忘れて「あいさつ」')
def c_custom_del(e, a):
    n = len(e.custom)
    e.custom = [c for c in e.custom if c['name'] != a.text]
    e.save_custom()
    return '✨ 「%s」を わすれました' % a.text if len(e.custom) < n else '「%s」という コマンドは ありません' % a.text


@cmd('undo', 'tool', 'さっきの取り消し', [r'(さっき|今の|いまの|直前).{0,6}(取り消|取消|戻して|もどして|やっぱり|なかったこと)', r'^(元に戻して|もとにもどして|アンドゥ|undo|やっぱり戻して)'], (), False, 'さっきのを取り消して')
def c_undo(e, a):
    if not e.undo:
        raise MenError('取り消せる 操作は ありません(★・BAN・ステージの 直前の 1回だけ もどせます)')
    f, e.undo = e.undo, None
    return f()
