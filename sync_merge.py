"""メンダコ: アプリの「ユーザー連携」で使う、ユーザーデータの まぜ合わせ(サーバーと、スマホの中のサーバーで 同じものを使う)
 - サーバー(app_api.py)と、スマホ(local_boot.py)の どちらからも import される。標準ライブラリだけ。
"""
import hashlib, json, copy

VERSION = 'update35'

# スマホから受け取らない(サーバーがわの本物だけを 正とする)もの: ログイン・BAN・権限・外部連携
DENY = ('pw', 'appk', 'ban', 'tester', 'fg', 'uid', '_v', 'admin', 'mod', 'role', 'dc', 'google', 'disc')
# ハッシュ(「変わったか」の目印)に入れないもの
VOLATILE = DENY + ('seen', 'last', 'ls')
MAX_STAR_GAIN = 3000      # 1回の連携で ふえてよい ★(スマホの なかみを ごまかした ずるを 防ぐ)


def rec_hash(rec):
    r = {k: v for k, v in (rec or {}).items() if k not in VOLATILE}
    return hashlib.sha1(json.dumps(r, sort_keys=True, ensure_ascii=False, default=str).encode('utf-8')).hexdigest()[:16]


def _isnum(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def _lkey(x):
    return json.dumps(x, sort_keys=True, ensure_ascii=False, default=str)


def merge(a, b):
    """a=スマホ(こちらを優先)、b=サーバー。数字は大きい方、リストは和集合、辞書は中まで、そのほかは a"""
    if isinstance(a, dict) and isinstance(b, dict):
        out = {}
        for k in list(b.keys()) + [k for k in a.keys() if k not in b]:
            if k in a and k in b:
                out[k] = merge(a[k], b[k])
            else:
                out[k] = copy.deepcopy(a[k] if k in a else b[k])
        return out
    if _isnum(a) and _isnum(b):
        return max(a, b)
    if isinstance(a, list) and isinstance(b, list):
        seen, out = set(), []
        for x in b + a:
            k = _lkey(x)
            if k not in seen:
                seen.add(k)
                out.append(copy.deepcopy(x))
        return out
    return copy.deepcopy(a)


def for_phone(rec, key_hash=None):
    """スマホに渡す記録。パスワードは渡さない。端末キーは「この端末の分だけ」(オフラインでも キーでログインできるように)"""
    r = copy.deepcopy(rec)
    r.pop('pw', None)
    keys = [e for e in r.get('appk', []) if key_hash and e.get('h') == key_hash]
    if keys:
        r['appk'] = keys
    else:
        r.pop('appk', None)
    for k in ('ban', 'tester'):
        r.pop(k, None)
    return r


def push(server_rec, phone_rec, base_v, base_h):
    """スマホの記録(phone_rec)を サーバーの記録(server_rec)に まぜる。server_rec を書きかえ、(結果, 方法)を返す
    方法: 'take-server'(スマホは前回から変わっていない) / 'take-phone'(サーバーは前回から変わっていない) / 'merge'(両方かわった)"""
    sv = int(server_rec.get('_v', 0) or 0)
    ph = {k: v for k, v in phone_rec.items() if k not in DENY}
    old_stars = server_rec.get('stars', 0) if _isnum(server_rec.get('stars', 0)) else 0
    if base_h and rec_hash(phone_rec) == base_h:
        mode = 'take-server'                  # スマホは変わっていない → サーバーのまま
        return server_rec, mode
    keep = {k: server_rec[k] for k in DENY if k in server_rec}
    if base_v is not None and int(base_v) == sv:
        mode = 'take-phone'                   # サーバーは変わっていない → スマホの変更をそのまま
        new = ph
    else:
        mode = 'merge'
        new = merge(ph, {k: v for k, v in server_rec.items() if k not in DENY})
    if _isnum(new.get('stars')) and new['stars'] > old_stars + MAX_STAR_GAIN:
        new['stars'] = old_stars + MAX_STAR_GAIN          # 一度に ふえすぎた ぶんは 切る
    new.update(keep)
    new['_v'] = sv + 1
    server_rec.clear()
    server_rec.update(new)
    return server_rec, mode
