"""WEB版管理画面(ブラウザの /admin/)の権限とログインの仕組み(server.py が使います)
 ・管理者        : 管理キー(admin.key)でログイン → ほぼ全部の操作ができる(サーバーの停止などは除く)
 ・テストユーザー: 管理ツールの「ユーザー」でテストユーザーにした人が、ゲームの せってい →「🛠 WEB管理画面」から入る → 見るだけ(変更はできない)
操作できるかどうかの判定は、必ずサーバー側で行います(画面のボタンを隠すだけではありません)。
"""
VERSION = 'update35'
import secrets, time

ADMIN_OPS = {'status', 'users', 'userinfo', 'ban', 'kick', 'say', 'sayto', 'mt_vlist', 'mt_vdel', 'poster_list', 'poster_del', 'fb_list', 'fb_reply', 'fb_del', 'version', 'log', 'events', 'recs', 'recban', 'recdel', 'stagesum', 'stage',
             'getnews', 'newspush', 'tester', 'stars', 'cluster', 'cluster_set', 'cluster_sync', 'cluster_promote', 'cluster_newkey',
             'tunnel', 'tunnel_start', 'tunnel_stop', 'tunnel_dl', 'netconf',
             'fg_status', 'fg_conf', 'fg_unlink', 'fg_link', 'fg_users', 'fg_user_add', 'fg_user_pw', 'fg_user_del', 'fg_userlink', 'fg_apps', 'fg_app_save', 'fg_app_del', 'fg_urls'}
TESTER_OPS = {'status', 'users', 'userinfo', 'version', 'log', 'events', 'recs', 'stagesum', 'stage', 'getnews'}
SESS, TOK = {}, {}


def _gc():
    now = time.time()
    for d in (SESS, TOK):
        for k in [k for k, v in d.items() if v[2] < now]:
            d.pop(k, None)


def new_token(uid):
    """ゲームの画面から開くときの、2分・1回だけ使えるリンク用"""
    _gc()
    t = secrets.token_urlsafe(18)
    TOK[t] = ('tester', uid, time.time() + 120)
    return t


def use_token(t):
    v = TOK.pop(str(t), None)
    return v if v and v[2] > time.time() else None


def new_session(role, uid=''):
    _gc()
    s = secrets.token_urlsafe(24)
    SESS[s] = (role, uid, time.time() + 12 * 3600)
    return s


def get(s):
    v = SESS.get(str(s))
    return (v[0], v[1]) if v and v[2] > time.time() else None


def allowed(role, op):
    return op in (ADMIN_OPS if role == 'admin' else TESTER_OPS if role == 'tester' else ())
