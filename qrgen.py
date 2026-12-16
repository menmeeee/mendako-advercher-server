"""QRコードを つくる(標準ライブラリだけ。バイトモード・誤り訂正M・バージョン1〜20)。
  make(text) → 真(くろ)/偽(しろ)の 2次元リスト。  to_ascii(m) → 文字で 表示。
管理ツールの MENMEN「QRコードを 表示して」で つかう。"""

VERSION = 'update35'
_ECC = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26]
_BLK = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16]
_EXP, _LOG = [0] * 512, [0] * 256
_x = 1
for _i in range(255):
    _EXP[_i] = _x
    _LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    _EXP[_i] = _EXP[_i - 255]


def _mul(a, b):
    return 0 if a == 0 or b == 0 else _EXP[_LOG[a] + _LOG[b]]


def _gen(deg):
    res = [1]
    for i in range(deg):
        new = [0] * (len(res) + 1)
        for j, c in enumerate(res):
            new[j] ^= c
            new[j + 1] ^= _mul(c, _EXP[i])
        res = new
    return res


def _rem(data, gen):
    deg = len(gen) - 1
    rem = [0] * deg
    for b in data:
        f = b ^ rem[0]
        rem = rem[1:] + [0]
        if f:
            for j in range(deg):
                rem[j] ^= _mul(gen[j + 1], f)
    return rem


def _align(ver):
    if ver == 1:
        return []
    n = ver // 7 + 2
    step = (ver * 4 + n * 2 + 1) // (n * 2 - 2) * 2
    size = ver * 4 + 17
    r = [6] + [0] * (n - 1)
    pos = size - 7
    for i in range(n - 1, 0, -1):
        r[i] = pos
        pos -= step
    return r


def _raw_modules(ver):
    size = ver * 4 + 17
    r = size * size - 8 * 8 * 3 - 15 * 2 - 1 - (size - 16) * 2
    if ver >= 2:
        n = ver // 7 + 2
        r -= (n - 1) * (n - 1) * 25 + (n - 2) * 20 * 2
    if ver >= 7:
        r -= 6 * 3 * 2
    return r


def _data_cap(ver):
    return _raw_modules(ver) // 8 - _ECC[ver] * _BLK[ver]


def _codewords(data, ver):
    cap = _data_cap(ver)
    bits = [0, 1, 0, 0]
    cc = 8 if ver < 10 else 16
    bits += [(len(data) >> (cc - 1 - i)) & 1 for i in range(cc)]
    for b in data:
        bits += [(b >> (7 - i)) & 1 for i in range(8)]
    bits += [0] * min(4, cap * 8 - len(bits))
    bits += [0] * (-len(bits) % 8)
    cw = [int(''.join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]
    pad = 0xEC
    while len(cw) < cap:
        cw.append(pad)
        pad ^= 0xEC ^ 0x11
    nb, eb = _BLK[ver], _ECC[ver]
    raw = _raw_modules(ver) // 8
    nshort = nb - raw % nb
    slen = raw // nb
    gen = _gen(eb)
    blocks, k = [], 0
    for i in range(nb):
        dl = slen - eb + (0 if i < nshort else 1)
        d = cw[k:k + dl]
        k += dl
        e = _rem(d, gen)
        if i < nshort:
            d = d + [0]
        blocks.append(d + e)
    out = []
    for i in range(len(blocks[0])):
        for j, b in enumerate(blocks):
            if i != slen - eb or j >= nshort:
                out.append(b[i])
    return out


def _mask_fn(m):
    return [lambda x, y: (x + y) % 2 == 0, lambda x, y: y % 2 == 0, lambda x, y: x % 3 == 0, lambda x, y: (x + y) % 3 == 0,
            lambda x, y: (x // 3 + y // 2) % 2 == 0, lambda x, y: x * y % 2 + x * y % 3 == 0,
            lambda x, y: (x * y % 2 + x * y % 3) % 2 == 0, lambda x, y: ((x + y) % 2 + x * y % 3) % 2 == 0][m]


def _build(ver, cws, mask):
    size = ver * 4 + 17
    M = [[False] * size for _ in range(size)]
    F = [[False] * size for _ in range(size)]

    def put(x, y, v):
        M[y][x] = bool(v)
        F[y][x] = True
    for i in range(size):
        put(6, i, i % 2 == 0)
        put(i, 6, i % 2 == 0)
    for cx, cy in ((3, 3), (size - 4, 3), (3, size - 4)):
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                x, y = cx + dx, cy + dy
                if 0 <= x < size and 0 <= y < size:
                    put(x, y, max(abs(dx), abs(dy)) not in (2, 4))
    ap = _align(ver)
    for i, ax in enumerate(ap):
        for j, ay in enumerate(ap):
            if (i == 0 and j == 0) or (i == 0 and j == len(ap) - 1) or (i == len(ap) - 1 and j == 0):
                continue
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    put(ax + dx, ay + dy, max(abs(dx), abs(dy)) != 1)
    # 形式情報(M=00)
    data = mask
    r = data
    for _ in range(10):
        r = (r << 1) ^ ((r >> 9) * 0x537)
    fb = ((data << 10) | r) ^ 0x5412
    bit = lambda v, i: (v >> i) & 1
    for i in range(6):
        put(8, i, bit(fb, i))
    put(8, 7, bit(fb, 6))
    put(8, 8, bit(fb, 7))
    put(7, 8, bit(fb, 8))
    for i in range(9, 15):
        put(14 - i, 8, bit(fb, i))
    for i in range(8):
        put(size - 1 - i, 8, bit(fb, i))
    for i in range(8, 15):
        put(8, size - 15 + i, bit(fb, i))
    put(8, size - 8, True)
    if ver >= 7:
        r = ver
        for _ in range(12):
            r = (r << 1) ^ ((r >> 11) * 0x1F25)
        vb = (ver << 12) | r
        for i in range(18):
            a, b = size - 11 + i % 3, i // 3
            put(a, b, bit(vb, i))
            put(b, a, bit(vb, i))
    # データ
    bits = [(c >> (7 - i)) & 1 for c in cws for i in range(8)]
    k = 0
    fn = _mask_fn(mask)
    for right in range(size - 1, 0, -2):
        if right == 6:
            right = 5
        for vert in range(size):
            for j in range(2):
                x = right - j
                up = ((right + 1) & 2) == 0
                y = size - 1 - vert if up else vert
                if not F[y][x]:
                    v = bits[k] if k < len(bits) else 0
                    k += 1
                    M[y][x] = bool(v) ^ fn(x, y)
    return M


def _penalty(M):
    n = len(M)
    p = 0
    for grid in (M, [list(c) for c in zip(*M)]):
        for row in grid:
            run, c = 1, row[0]
            for v in row[1:]:
                if v == c:
                    run += 1
                else:
                    if run >= 5:
                        p += run - 2
                    run, c = 1, v
            if run >= 5:
                p += run - 2
            s = ''.join('1' if v else '0' for v in row)
            for pat in ('10111010000', '00001011101'):
                i = s.find(pat)
                while i >= 0:
                    p += 40
                    i = s.find(pat, i + 1)
    for y in range(n - 1):
        for x in range(n - 1):
            if M[y][x] == M[y][x + 1] == M[y + 1][x] == M[y + 1][x + 1]:
                p += 3
    dark = sum(sum(r) for r in M)
    p += (abs(dark * 20 - n * n * 10) + n * n - 1) // (n * n) * 10 - 10 if n else 0
    return p


def make(text):
    data = text.encode('utf-8')
    for ver in range(1, 21):
        if len(data) <= _data_cap(ver) - 2 - (1 if ver >= 10 else 0):
            break
    else:
        raise ValueError('長すぎて QRコードに できません(%d バイト)' % len(data))
    cws = _codewords(data, ver)
    best = None
    for mk in range(8):
        M = _build(ver, cws, mk)
        pn = _penalty(M)
        if best is None or pn < best[0]:
            best = (pn, M)
    return best[1]


def to_ascii(M, quiet=2):
    n = len(M)
    out = []
    for y in range(-quiet, n + quiet, 2):
        line = ''
        for x in range(-quiet, n + quiet):
            top = 0 <= y < n and 0 <= x < n and M[y][x]
            bot = 0 <= y + 1 < n and 0 <= x < n and M[y + 1][x]
            line += '█' if top and bot else '▀' if top else '▄' if bot else ' '
        out.append(line)
    return '\n'.join(out)
