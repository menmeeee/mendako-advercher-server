"""メンダコアドベンチャー 3Dタウン拡張(商店街・遊園地・公園・学校)のサーバー側(ext_server.py が呼びます)
 ・ショップ: ポップコーン / ジュース / チュロス / やおや / ケーキ / だがしや / ふく / くるま / かぐ(★で買う。値段はここで決まる)
 ・もちもの: 買った食べものを持てる。食べると「元気」(0〜100)が回復する
 ・くるま: 買った車に乗って、町を運転できる(ミニカーは最初から使える)
 ・かぐ: 家の中に置ける特別な家具(id 300〜)
 ・学校: 小学1〜6年生のテスト(問題の答えはサーバーだけが持っていて、採点もサーバー)。合格すると★がもらえる
データはユーザーごとに users.json の 'tp' に保存されます。
"""
VERSION = 'update35'
import random, re, secrets, time
import __main__ as sv

# ---------- ショップの商品 ----------
# 食べもの: id: (名前, 絵文字, 値段★, 元気の回復, お店)
FOOD = {
    'pop_plain': ('ポップコーン プレーン', '🍿', 5, 15, 'pop'), 'pop_straw': ('ポップコーン イチゴ', '🍿', 6, 18, 'pop'),
    'pop_choco': ('ポップコーン チョコ', '🍿', 6, 18, 'pop'), 'pop_cara': ('ポップコーン キャラメル', '🍿', 6, 18, 'pop'),
    'jc_cola': ('ジュース コーラ', '🥤', 5, 15, 'jc'), 'jc_melon': ('ジュース メロン', '🍈', 5, 15, 'jc'), 'jc_orange': ('ジュース オレンジ', '🍊', 5, 15, 'jc'),
    'churros': ('チュロス', '🥖', 8, 25, 'jc'),
    'on_milk': ('コーヒー牛乳', '🥛', 15, 25, 'ons'), 'on_fruit': ('フルーツ牛乳', '🍼', 15, 25, 'ons'), 'on_egg': ('おんせんたまご', '🥚', 20, 22, 'ons'),
    'on_ramune': ('ラムネ', '🥤', 12, 15, 'ons'), 'on_manju': ('ほかほかおまんじゅう', '🍡', 25, 32, 'ons'),
    'v_apple': ('りんご', '🍎', 4, 12, 'veg'), 'v_banana': ('バナナ', '🍌', 4, 12, 'veg'), 'v_tomato': ('トマト', '🍅', 4, 12, 'veg'),
    'v_carrot': ('にんじん', '🥕', 3, 10, 'veg'), 'v_straw': ('いちご', '🍓', 6, 15, 'veg'), 'v_corn': ('とうもろこし', '🌽', 5, 14, 'veg'),
    'k_straw': ('いちごケーキ', '🍰', 12, 35, 'cake'), 'k_choco': ('チョコケーキ', '🎂', 12, 35, 'cake'), 'k_pudding': ('プリン', '🍮', 8, 22, 'cake'),
    'k_donut': ('ドーナツ', '🍩', 8, 22, 'cake'), 'k_cookie': ('クッキー', '🍪', 5, 14, 'cake'),
    'd_candy': ('あめ', '🍭', 2, 6, 'dag'), 'd_gum': ('ガム', '🍬', 2, 6, 'dag'), 'd_ramune': ('ラムネ', '🥛', 3, 8, 'dag'),
    'd_choco': ('チョコ', '🍫', 3, 9, 'dag'), 'd_senbei': ('せんべい', '🍘', 3, 9, 'dag'), 'd_stick': ('スティックスナック', '🌭', 3, 9, 'dag'),
    # 学校食堂
    'c_curry': ('カレーライス', '🍛', 10, 40, 'cafe'), 'c_udon': ('うどん', '🍜', 9, 35, 'cafe'), 'c_tonkatsu': ('とんかつ定食', '🍱', 14, 50, 'cafe'),
    'c_salad': ('サラダ', '🥗', 6, 18, 'cafe'), 'c_milk': ('きゅうにゅう', '🥛', 3, 10, 'cafe'), 'c_onigiri': ('おにぎり', '🍙', 4, 14, 'cafe'), 'c_pudding': ('プリン', '🍮', 5, 15, 'cafe'),
    # おしゃれカフェ
    'x_latte': ('カフェラテ', '☕', 8, 28, 'sbx'), 'x_mocha': ('モカ', '🍫', 9, 30, 'sbx'), 'x_frap': ('フラペ', '🥤', 10, 34, 'sbx'),
    'x_tea': ('ティー', '🍵', 7, 24, 'sbx'), 'x_cookie': ('クッキー', '🍪', 5, 15, 'sbx'), 'x_sand': ('サンドイッチ', '🥪', 9, 32, 'sbx'), 'x_cake': ('チーズケーキ', '🍰', 10, 30, 'sbx'),
    # 夏祭りの屋台
    'm_tako': ('たこやき', '🐙', 8, 26, 'fest'), 'm_wata': ('わたあめ', '🍭', 5, 14, 'fest'), 'm_kaki': ('かき氷', '🍧', 5, 16, 'fest'),
    'm_choco': ('チョコバナナ', '🍌', 6, 18, 'fest'), 'm_ika': ('やきいか', '🦑', 8, 26, 'fest'), 'm_ramune': ('ラムネ', '🥛', 4, 12, 'fest'),
    'm_yoyo': ('ヨーヨー', '🎈', 6, 0, 'fest'), 'm_kin': ('きんぎょ', '🐟', 10, 0, 'fest'),
    # フードコート
    'fa_ramen': ('ラーメン', '🍜', 11, 42, 'fcA'), 'fa_udon': ('きつねうどん', '🍲', 9, 34, 'fcA'), 'fa_curry': ('カツカレー', '🍛', 13, 48, 'fcA'),
    'fb_burger': ('ハンバーガー', '🍔', 9, 34, 'fcB'), 'fb_fries': ('ポテト', '🍟', 5, 16, 'fcB'), 'fb_pizza': ('ピザ', '🍕', 12, 42, 'fcB'), 'fb_dog': ('ホットドッグ', '🌭', 7, 24, 'fcB'),
    'fc_ice': ('アイスクリーム', '🍨', 6, 20, 'fcC'), 'fc_crepe': ('クレープ', '🥞', 8, 28, 'fcC'), 'fc_taco': ('たこやき', '🐙', 8, 26, 'fcC'), 'fc_shave': ('かき氷', '🍧', 5, 16, 'fcC'),
}
# ふく: id: (名前, 絵文字, 値段, 場所 head/face/body)
CLOTH = {
    'h_cap': ('キャップ', '🧢', 20, 'head'), 'h_top': ('シルクハット', '🎩', 40, 'head'), 'h_crown': ('おうかん', '👑', 120, 'head'), 'h_ribbon': ('リボン', '🎀', 25, 'head'),
    'h_kc_plain': ('カチューシャ(ピンク)', '🎀', 30, 'head'), 'h_kc_neko': ('ねこみみカチューシャ', '🐱', 45, 'head'), 'h_kc_usa': ('うさみみカチューシャ', '🐰', 45, 'head'),
    'h_kc_kuma': ('くまみみカチューシャ', '🐻', 45, 'head'), 'h_kc_heart': ('ハートカチューシャ', '💖', 40, 'head'), 'h_kc_star': ('おほしさまカチューシャ', '⭐', 40, 'head'),
    'h_kc_flower': ('おはなカチューシャ', '🌸', 40, 'head'), 'h_kc_horn': ('こあくまの ツノカチューシャ', '😈', 50, 'head'),
    'f_glass': ('めがね', '👓', 30, 'face'), 'f_sun': ('サングラス', '🕶️', 35, 'face'),
    'b_scarf_r': ('マフラー(赤)', '🧣', 25, 'body'), 'b_scarf_b': ('マフラー(青)', '🧣', 25, 'body'),
    'b_cape_r': ('マント(赤)', '🦸', 60, 'body'), 'b_cape_b': ('マント(青)', '🦸', 60, 'body'), 'b_pack': ('リュック', '🎒', 40, 'body'),
}
# くるま: id: (名前, 絵文字, 値段, 速さ)
CARS = {
    'mini': ('ミニカー', '🚗', 0, 9), 'jeep': ('ジープ', '🚙', 200, 11), 'sports': ('スポーツカー', '🏎️', 300, 15),
    'bus': ('バス', '🚌', 250, 8), 'police': ('パトカー', '🚓', 350, 13),
}
# バイク(バイク屋で売る。くるまと同じようにのれる)
BIKES = {
    'bike_sc': ('スクーター', '🛵', 150, 10), 'bike_cr': ('クルーザー', '🏍️', 320, 12),
    'bike_mt': ('オートバイ', '🏍️', 260, 14), 'bike_sp': ('スポーツバイク', '🏍️', 400, 18),
}
CARS.update(BIKES)
TICKET = 10          # 電車のきっぷ(★)
CRANE, GACHA = 3, 10  # ゲームセンター(★)
# とくべつな家具: id(300〜): (名前, 絵文字, 値段)
FUR = {
    300: ('レジカウンター', '🧾', 40), 301: ('しょうひん棚', '🛒', 35), 302: ('ショーケース', '🍰', 50), 303: ('ドリンク冷蔵庫', '🧊', 45),
    304: ('ポップコーンマシン', '🍿', 55), 305: ('ピアノ', '🎹', 80), 306: ('すいそう', '🐠', 60), 307: ('かんようしょくぶつ', '🪴', 20),
    308: ('シャンデリア', '💡', 70), 309: ('テレビ', '📺', 50), 310: ('ゲームきかい', '🕹️', 65), 311: ('ぬいぐるみ', '🧸', 25),
    312: ('ほんだな', '📚', 35), 313: ('ミニ噴水', '⛲', 75), 314: ('だんろ', '🔥', 60), 315: ('かんばん', '🪧', 20), 316: ('パソコン', '💻', 60),
}
SHOPS = {
    'ons': ('おんせんの ばいてん', '♨'),
    'pop': ('ポップコーン屋', '🍿'), 'jc': ('ジュース・チュロス屋', '🥤'), 'veg': ('八百屋', '🥕'), 'cake': ('ケーキ屋', '🍰'), 'dag': ('駄菓子屋', '🍬'),
    'fuku': ('服屋', '👕'), 'car': ('車屋', '🚗'), 'fur': ('家具屋', '🛋️'), 'amu': ('遊園地売店', '🎡'), 'con': ('コンビニ', '🏪'), 'sup': ('スーパー', '🛒'), 'bike': ('バイク屋', '🏍️'),
    'book': ('本屋', '📚'), 'cafe': ('学校の食堂', '🍱'), 'fcA': ('フードコート めん・カレー', '🍜'), 'fcB': ('フードコート バーガー', '🍔'), 'fcC': ('フードコート スイーツ', '🍨'), 'sbx': ('MENDA COFFEE', '☕'), 'fest': ('夏祭りの屋台', '🏮'),
}
# 本: id: (名前, 絵文字, 値段★, ひとこと)
BOOKS = {
    'bk_mendako': ('メンダコのひみつ', '📘', 8, 'ふわふわの深海のなかま。耳みたいなヒレでおよぐよ。'),
    'bk_sea': ('うみのいきものずかん', '📗', 10, '30しゅるいの海の生き物をしょうかい。'),
    'bk_space': ('うちゅうのえほん', '📙', 8, 'ほしぞらを旅するおはなし。'),
    'bk_train': ('でんしゃのえほん', '📕', 8, 'ごうごう走る電車のひみつ。'),
    'bk_cook': ('おりょうりブック', '📒', 9, 'カレーやケーキの作りかた。'),
    'bk_math': ('さんすうドリル', '📓', 6, 'たのしく計算れんしゅう。'),
    'bk_nov1': ('ふしぎな森のぼうけん', '📖', 12, '森の奥のふしぎな扉をひらくと…'),
    'bk_nov2': ('ケロケロ城のなぞ', '📔', 12, 'おおきな緑の塔にまつわるおはなし。'),
    'bk_manga': ('まんが メンダコ日記', '📚', 7, 'メンダコの毎日をえがいた四コマ。'),
    'bk_art': ('おえかきのほん', '🎨', 7, 'いろんな絵のかきかた。'),
}
SALE_SHOPS = ('pop', 'jc', 'veg', 'cake', 'dag', 'fuku', 'fur', 'car', 'book')   # 商店街セール(ゲーム内12〜15時は2割引)
WORK_SHOPS = ('pop', 'jc', 'veg', 'cake', 'dag', 'fuku', 'fur', 'car', 'bike', 'book')
WORK_MIN, WORK_COOL = 20, 40
ERR_SHOPS = ('veg', 'cake', 'dag', 'pop', 'jc')
ERR_DEST = {'school': '🏫 小学校', 'park': '🌳 公園', 'tower': '🗼 東京タワー', 'station': '🚉 駅', 'plaza': '⛲ 広場', 'amu': '🎡 遊園地', 'mall': '🏬 モール',
            'aqua': '🐠 水族館', 'castle': '🏰 けろっぴの塔', 'cafe': '🍱 学校の食堂', 'book': '📚 本屋', 'jan': '✊ メンジャン屋', 'sbx': '☕ MENDA COFFEE', 'fest': '🏮 夏祭り'}
GAME_DAY = 1440.0   # 現実の1440秒(24分)=ゲーム内1日。現実1秒=ゲーム内1分


def game_hour(now=None):
    return ((now if now is not None else time.time()) % GAME_DAY) / 60.0


def on_sale(sh, now=None):
    return sh in SALE_SHOPS and 12 <= game_hour(now) < 15


AMU = ('pop_plain', 'pop_straw', 'pop_choco', 'pop_cara', 'jc_cola', 'jc_melon', 'jc_orange', 'churros')


def catalog():
    """クライアントに渡す商品一覧(値段はここが正)"""
    shops = {}
    for k, (nm, em) in SHOPS.items():
        shops[k] = {'name': nm, 'icon': em, 'items': []}
    for i, (nm, em, pr, hl, sh) in FOOD.items():
        shops[sh]['items'].append({'id': i, 'name': nm, 'icon': em, 'price': pr, 'heal': hl})
        if i in AMU:
            shops['amu']['items'].append({'id': i, 'name': nm, 'icon': em, 'price': pr, 'heal': hl})
        shops['con']['items'].append({'id': i, 'name': nm, 'icon': em, 'price': pr, 'heal': hl})   # コンビニ・スーパーは全部そろう
        shops['sup']['items'].append({'id': i, 'name': nm, 'icon': em, 'price': pr, 'heal': hl})
    for i, (nm, em, pr, sl) in CLOTH.items():
        shops['amu' if i.startswith('h_kc_') else 'fuku']['items'].append({'id': i, 'name': nm, 'icon': em, 'price': pr, 'slot': sl})
    for i, (nm, em, pr, sp) in CARS.items():
        if pr:
            shops['bike' if i in BIKES else 'car']['items'].append({'id': i, 'name': nm, 'icon': em, 'price': pr, 'speed': sp})
    for i, (nm, em, pr) in FUR.items():
        shops['fur']['items'].append({'id': 'f%d' % i, 'name': nm, 'icon': em, 'price': pr, 'fid': i})
    for i, (nm, em, pr, ds) in BOOKS.items():
        shops['book']['items'].append({'id': i, 'name': nm, 'icon': em, 'price': pr, 'book': 1, 'desc': ds})
    bugs = [{'id': i, 'name': v[0], 'icon': v[1], 'price': v[2], 'w': v[3], 'se': v[4], 'wh': v[5], 'dr': v[6]} for i, v in BUGS.items()]
    return {'bugs': bugs, 'shops': shops, 'sale': list(SALE_SHOPS), 'books': {i: {'name': v[0], 'icon': v[1], 'desc': v[3]} for i, v in BOOKS.items()}, 'food': {i: {'name': v[0], 'icon': v[1], 'heal': v[3]} for i, v in FOOD.items()},
            'cloth': {i: {'name': v[0], 'icon': v[1], 'slot': v[3]} for i, v in CLOTH.items()},
            'cars': {i: {'name': v[0], 'icon': v[1], 'speed': v[3]} for i, v in CARS.items()},
            'fur': {str(i): {'name': v[0], 'icon': v[1]} for i, v in FUR.items()}}


# ---------- 小学校のテスト ----------
# (問題, 正しい答え, [まちがいの答え...])  ※ 1つの学年から5問を、ランダムに出します
QUIZ = {
    1: [('3+4 は?', '7', ['6', '8', '5']), ('10-6 は?', '4', ['3', '5', '6']), ('いぬのなきごえは?', 'わんわん', ['にゃーにゃー', 'ぶーぶー', 'もーもー']),
        ('1しゅうかんは なん日?', '7日', ['5日', '6日', '10日']), ('6+7 は?', '13', ['12', '14', '11']), ('「あ」のつぎのひらがなは?', 'い', ['う', 'お', 'え']),
        ('20より 1 ちいさいかずは?', '19', ['21', '18', '10']), ('さくらのはなのいろは、おもに?', 'ピンク', ['あお', 'くろ', 'みどり']),
        ('9-4 は?', '5', ['4', '6', '3']), ('さんかくけいの へんは いくつ?', '3つ', ['4つ', '5つ', '2つ'])],
    2: [('8×3 は?', '24', ['21', '32', '26']), ('5×6 は?', '30', ['25', '35', '11']), ('1m は なんcm?', '100cm', ['10cm', '1000cm', '50cm']),
        ('1時間は なん分?', '60分', ['100分', '30分', '24分']), ('36+27 は?', '63', ['53', '62', '73']), ('100-45 は?', '55', ['65', '45', '54']),
        ('4つのかどが ぜんぶ直角で、4つの辺の長さが同じ形は?', '正方形', ['長方形', '三角形', '円']), ('春のつぎの季節は?', '夏', ['秋', '冬', '春']),
        ('9×9 は?', '81', ['72', '90', '18']), ('「きのう」を漢字で書くと?', '昨日', ['今日', '明日', '作日'])],
    3: [('600÷3 は?', '200', ['20', '300', '2']), ('7×8 は?', '56', ['54', '63', '48']), ('1km は なんm?', '1000m', ['100m', '10m', '10000m']),
        ('0.5 と同じ大きさの分数は?', '1/2', ['1/5', '5/1', '2/1']), ('日本の首都は?', '東京', ['大阪', '京都', '名古屋']),
        ('虫めがねで太陽の光を紙に集めると?', 'あつくなる', ['つめたくなる', '音が出る', '色が消える']), ('2000+350 は?', '2350', ['2530', '2035', '3250']),
        ('1kg は なんg?', '1000g', ['100g', '10g', '10000g']), ('3つの辺の長さが全部同じ三角形は?', '正三角形', ['直角三角形', '長方形', '円']),
        ('たねをまいて、さいしょに出てくる葉は?', '子葉(ふたば)', ['花', '根', '実'])],
    4: [('1/4 + 2/4 は?', '3/4', ['3/8', '2/8', '1/4']), ('たて6cm よこ4cm の長方形の面積は?', '24cm²', ['20cm²', '10cm²', '48cm²']),
        ('3.5 + 2.8 は?', '6.3', ['5.3', '6.2', '7.3']), ('日本でいちばん長い川は?', '信濃川', ['利根川', '石狩川', '淀川']),
        ('直角は なん度?', '90度', ['45度', '180度', '100度']), ('水を熱して100℃ちかくになると?', 'ふっとうして水蒸気になる', ['こおる', '黒くなる', '重くなる']),
        ('1200÷4 は?', '300', ['30', '3000', '400']), ('日本の都道府県の数は?', '47', ['40', '50', '46']),
        ('「一石二鳥」のような言葉を何という?', '四字熟語', ['俳句', '短歌', '川柳']), ('月は自分で光っている?', '光っていない(太陽の光を反射)', ['光っている', '熱で光る', '電気で光る'])],
    5: [('0.6×0.5 は?', '0.3', ['3', '0.03', '0.11']), ('1/2 + 1/3 は?', '5/6', ['2/5', '1/6', '2/6']), ('円周率は およそ?', '3.14', ['3.41', '31.4', '1.34']),
        ('底辺10cm 高さ6cm の三角形の面積は?', '30cm²', ['60cm²', '16cm²', '15cm²']), ('お米づくりがさかんな県は?', '新潟県', ['沖縄県', '東京都', '大阪府']),
        ('植物が光合成でつくるのは?', 'でんぷん(養分)', ['石油', '鉄', '塩']), ('3.6÷0.4 は?', '9', ['0.9', '90', '8']), ('つぎのうち偶数(ぐうすう)は?', '14', ['15', '17', '21']),
        ('気圧の単位は?', 'ヘクトパスカル', ['メートル', 'ワット', 'ボルト']), ('時速60kmで2時間走ると、進む道のりは?', '120km', ['30km', '62km', '180km'])],
    6: [('2/3 ÷ 1/3 は?', '2', ['1/2', '2/9', '1']), ('半径10cmの円の面積は?(円周率3.14)', '314cm²', ['62.8cm²', '31.4cm²', '100cm²']),
        ('3:5 = 9:□ の□は?', '15', ['12', '18', '14']), ('日本の国会は、衆議院と何?', '参議院', ['都道府県議会', '最高裁判所', '内閣']),
        ('日本国憲法の原則は、国民主権・基本的人権の尊重と、あと1つは?', '平和主義', ['軍国主義', '独裁主義', '鎖国主義']),
        ('食べ物を口から入れて消化・吸収する通り道は?', '消化管', ['血管', '神経', '気管']), ('鎌倉幕府を開いたのは?', '源頼朝', ['徳川家康', '織田信長', '豊臣秀吉']),
        ('2×3² は?', '18', ['36', '12', '15']), ('立方体の面の数は?', '6', ['8', '12', '4']), ('青いリトマス紙を赤くする水溶液は?', '酸性', ['アルカリ性', '中性', '食塩水'])],
}
PASS, NQ = 4, 5
TESTS = {}                      # 出題中のテスト(メモリのみ): id → {u, g, ans, ts}


def reward(grade, first):
    return 20 + 10 * grade if first else 3


# ---------- 公園の むしとり ----------
# id: (名前, アイコン, ねだん, でやすさ, 出る季節(0はる 1なつ 2あき 3ふゆ), いつ(d=ひる n=よる a=いつでも), とくべつなえ)
BUGS = {
    'b_cho': ('モンシロチョウ', '🦋', 6, 10, '012', 'd', ''), 'b_age': ('アゲハチョウ', '🦋', 24, 3, '01', 'd', ''),
    'b_ten': ('ナナホシテントウ', '🐞', 8, 9, '012', 'd', ''), 'b_ari': ('クロアリ', '🐜', 3, 12, '012', 'a', ''),
    'b_imo': ('アオムシ', '🐛', 5, 9, '01', 'd', ''), 'b_bee': ('ミツバチ', '🐝', 10, 7, '01', 'd', ''),
    'b_koga': ('コガネムシ', '🪲', 14, 6, '012', 'd', ''), 'b_kata': ('カタツムリ', '🐌', 12, 6, '0123', 'a', ''),
    'b_hat': ('トノサマバッタ', '🦗', 9, 8, '12', 'd', ''), 'b_kir': ('キリギリス', '🦗', 20, 4, '12', 'd', ''),
    'b_kor': ('コオロギ', '🦗', 7, 9, '2', 'n', ''), 'b_suz': ('スズムシ', '🦗', 32, 3, '2', 'n', ''),
    'b_ton': ('アカトンボ', '', 16, 6, '12', 'd', 'dragonfly'), 'b_sem': ('アブラゼミ', '', 18, 7, '1', 'd', 'cicada'),
    'b_kab': ('カブトムシ', '🪲', 80, 1.5, '1', 'n', ''), 'b_kuw': ('ノコギリクワガタ', '🪲', 70, 1.5, '1', 'n', ''),
    'b_hota': ('ゲンジボタル', '', 60, 2, '1', 'n', 'firefly'), 'b_kumo': ('ジョロウグモ', '🕷', 8, 8, '23', 'a', ''),
    'b_yuki': ('ゆきむし', '', 50, 3, '3', 'd', 'snow'), 'b_men': ('ちいさな メンダコ', '🐙', 200, 0.4, '0123', 'n', ''),
}
BUG_CD = 0.9


def tp_clock(now=None):
    """クライアントと おなじ 世界の時計: (季節 0〜3, 時間 0〜24)。1日=24分で、季節は1日ごと"""
    now = time.time() if now is None else now
    return int(now / 1440) % 4, (now % 1440) / 60.0


def bug_ok(bid, now=None):
    b = BUGS.get(bid)
    if not b:
        return False
    se, h = tp_clock(now)
    if str(se) not in b[4]:
        return False
    night = h >= 20 or h < 4.5
    day = 5 <= h < 19
    if b[5] == 'd':
        return day
    if b[5] == 'n':
        return night
    return True


def bug_chance(w):
    return .85 if w >= 8 else .7 if w >= 5 else .55 if w >= 3 else .4 if w >= 1.5 else .25


# ---------- ユーザーのデータ ----------
def tp(u):
    t = u.setdefault('tp', {})
    t.setdefault('inv', {})
    t.setdefault('gen', 100)
    t.setdefault('cars', ['mini'])
    t.setdefault('car', 'mini')
    t.setdefault('fur', [])
    t.setdefault('cl', [])
    t.setdefault('fk', {'head': '', 'face': '', 'body': ''})
    t.setdefault('sch', {})
    t.setdefault('bk', [])
    t.setdefault('bug', {})
    t.setdefault('bz', [])
    return t


def me(t, with_cat=False):
    d = {'t': 'tp_me', 'inv': t['inv'], 'gen': t['gen'], 'cars': t['cars'], 'car': t['car'], 'fur': t['fur'], 'cl': t['cl'], 'fk': t['fk'], 'sch': t['sch'], 'tk': t.get('tk', 0), 'bk': t['bk'], 'er': t.get('er'), 'now': int(time.time() * 1000), 'bug': t['bug'], 'bz': t['bz']}
    if with_cat:
        d['cat'] = catalog()
    return d


async def say(ws, text, ok=1):
    await sv.tx(ws, {'t': 'tp_msg', 'm': text, 'ok': ok})


def clean_fk(fk):
    out = {}
    for k in ('head', 'face', 'body'):
        v = str((fk or {}).get(k, ''))
        out[k] = v if v in CLOTH and CLOTH[v][3] == k else ''
    return out


async def handle(ws, s, m, t):
    """ws のメッセージ tp_* を処理する(ext_server から呼ばれる)。処理したら True"""
    i = s.get('id')
    if not i or i not in sv.U:
        return False
    u = sv.U[i]
    T = tp(u)
    if t in ('tp_po', 'tp_post', 'tp_podel', 'tp_ob'):  # ポスター / 自由配置
        return await poster_obj(ws, s, m, t, i, u)
    if t == 'tp_me':
        await sv.tx(ws, me(T, True))
    elif t == 'tp_buy':
        it = str(m.get('id', ''))
        try:
            n = max(1, min(10, int(m.get('n', 1))))
        except (TypeError, ValueError):
            n = 1
        if it in FOOD:
            price, name = FOOD[it][2] * n, FOOD[it][0]
            if sum(T['inv'].values()) + n > 60:
                return await say(ws, 'もてるのは60こまでです', 0) or True
        elif it in CLOTH:
            price, name, n = CLOTH[it][2], CLOTH[it][0], 1
            if it in T['cl']:
                return await say(ws, 'もう持っています', 0) or True
        elif it in CARS and CARS[it][2]:
            price, name, n = CARS[it][2], CARS[it][0], 1
            if it in T['cars']:
                return await say(ws, 'もう持っています', 0) or True
        elif it in BOOKS:
            price, name, n = BOOKS[it][2], BOOKS[it][0], 1
            if it in T['bk']:
                return await say(ws, 'もう持っています', 0) or True
        elif re.fullmatch(r'f\d+', it) and int(it[1:]) in FUR:
            price, name, n = FUR[int(it[1:])][2], FUR[int(it[1:])][0], 1
            if int(it[1:]) in T['fur']:
                return await say(ws, 'もう持っています', 0) or True
        else:
            return await say(ws, '商品がありません', 0) or True
        sh = str(m.get('sh', ''))
        if on_sale(sh):
            price = max(1, int(price * 0.8 + 0.999))   # セール2割引(ゲーム内12〜15時)
        if u.get('stars', 0) < price:
            return await say(ws, 'ほしが足りません(★%d)' % price, 0) or True
        u['stars'] = u.get('stars', 0) - price
        if it in FOOD:
            T['inv'][it] = T['inv'].get(it, 0) + n
        elif it in CLOTH:
            T['cl'].append(it)
        elif it in CARS:
            T['cars'].append(it)
        elif it in BOOKS:
            T['bk'].append(it)
        else:
            T['fur'].append(int(it[1:]))
        sv.save()
        await sv.tx(ws, {'t': 'user', 'u': sv.full(i), 'up': 1})
        await sv.tx(ws, me(T))
        await say(ws, '%s を買いました(★%d)' % (name + (' ×%d' % n if n > 1 else ''), price))
    elif t == 'tp_bug':           # 公園で 虫を あみで つかまえる(つかまるかは サーバーが きめる)
        bid, now = str(m.get('id', '')), time.time()
        if now - T.get('bug_t', 0) < BUG_CD:
            return True
        W = [x for x in T.get('bug_w', []) if now - x < 60]
        if len(W) >= 12:
            return await say(ws, 'ちょっと やすもう… あみが つかれちゃった', 0) or True
        if not bug_ok(bid, now):
            return await say(ws, 'その虫は いま このへんに いないよ', 0) or True
        T['bug_t'] = now
        T['bug_w'] = W + [now]
        b = BUGS[bid]
        ok = random.random() < bug_chance(b[3])
        res = {'t': 'tp_bug_r', 'ok': 1 if ok else 0, 'id': bid, 'first': 0}
        if ok:
            T['bug'][bid] = min(99, T['bug'].get(bid, 0) + 1)
            if bid not in T['bz']:
                T['bz'].append(bid)
                res['first'] = 1
                bonus = max(5, b[2] // 2)
                if len(T['bz']) >= len(BUGS) and not T.get('bz_done'):
                    T['bz_done'] = 1
                    bonus += 200
                    res['all'] = 1
                u['stars'] = u.get('stars', 0) + bonus
                res['bonus'] = bonus
                await sv.tx(ws, {'t': 'user', 'u': sv.full(i), 'up': 1})
        sv.save()
        await sv.tx(ws, res)
        await sv.tx(ws, me(T))
    elif t == 'tp_bugsell':       # つかまえた虫を ★にかえる(id か 'all')
        bid = str(m.get('id', ''))
        ids = list(T['bug']) if bid == 'all' else [bid]
        tot = n = 0
        for x in ids:
            c = T['bug'].get(x, 0)
            if x in BUGS and c > 0:
                tot += BUGS[x][2] * c
                n += c
                del T['bug'][x]
        if not n:
            return await say(ws, 'うれる虫が いません', 0) or True
        u['stars'] = u.get('stars', 0) + tot
        sv.save()
        await sv.tx(ws, {'t': 'user', 'u': sv.full(i), 'up': 1})
        await sv.tx(ws, me(T))
        await say(ws, '🐞 虫を %d ひき うって ★%d もらいました' % (n, tot))
    elif t == 'tp_onsen':         # 温泉: 'in' ではいる / 'out' でる(25秒いじょう つかると 元気が まんたんに)
        a, now = str(m.get('a', '')), time.time()
        if a == 'in':
            T['on_t'] = now
            await sv.tx(ws, {'t': 'tp_on', 'a': 'in'})
        else:
            t0 = T.pop('on_t', None)
            el = now - t0 if t0 else 0
            if el >= 25:
                T['gen'] = 100
                sv.save()
                await sv.tx(ws, me(T))
            await sv.tx(ws, {'t': 'tp_on', 'a': 'out', 'ok': 1 if el >= 25 else 0, 'el': int(el)})
    elif t == 'tp_use':
        it = str(m.get('id', ''))
        if it not in FOOD or T['inv'].get(it, 0) < 1:
            return await say(ws, 'そのアイテムは持っていません', 0) or True
        T['inv'][it] -= 1
        if T['inv'][it] <= 0:
            del T['inv'][it]
        before = T['gen']
        T['gen'] = min(100, T['gen'] + FOOD[it][3])
        sv.save()
        await sv.tx(ws, me(T))
        await say(ws, '%s %s を食べた! 元気 %d → %d' % (FOOD[it][1], FOOD[it][0], before, T['gen']))
    elif t == 'tp_ticket':        # 電車のきっぷ
        try:
            n = max(1, min(5, int(m.get('n', 1))))
        except (TypeError, ValueError):
            n = 1
        if T.get('tk', 0) + n > 20:
            return await say(ws, 'きっぷは20まいまでです', 0) or True
        if u.get('stars', 0) < TICKET * n:
            return await say(ws, 'ほしが足りません(★%d)' % (TICKET * n), 0) or True
        u['stars'] -= TICKET * n
        T['tk'] = T.get('tk', 0) + n
        sv.save()
        await sv.tx(ws, {'t': 'user', 'u': sv.full(i), 'up': 1})
        await sv.tx(ws, me(T))
        await say(ws, '🎫 きっぷを %dまい 買いました(★%d)' % (n, TICKET * n))
    elif t == 'tp_gate':          # 改札: きっぷを1まい使う(10分間、電車にのれる)
        if T.get('tk', 0) < 1:
            await sv.tx(ws, {'t': 'tp_gate', 'ok': 0})
            return await say(ws, 'きっぷがありません。券売機で買ってね', 0) or True
        T['tk'] -= 1
        T['gt'] = time.time() + 600
        sv.save()
        await sv.tx(ws, me(T))
        await sv.tx(ws, {'t': 'tp_gate', 'ok': 1})
        await say(ws, '🎫 改札を通りました(10分のあいだ電車にのれます)')
    elif t == 'tp_board':         # 電車にのる: 改札をとおっていればOK → クライアントが町へ移動
        if T.get('gt', 0) < time.time():
            await sv.tx(ws, {'t': 'tp_go', 'ok': 0})
            return await say(ws, '改札を通っていません(きっぷを買って改札へ)', 0) or True
        await sv.tx(ws, {'t': 'tp_go', 'ok': 1, 'o': str(m.get('o', ''))[:40]})
    elif t in ('tp_crane', 'tp_gacha'):    # ゲームセンター
        cost = CRANE if t == 'tp_crane' else GACHA
        if u.get('stars', 0) < cost:
            return await say(ws, 'ほしが足りません(★%d)' % cost, 0) or True
        u['stars'] -= cost
        res = {'t': 'tp_play', 'game': 'crane' if t == 'tp_crane' else 'gacha', 'win': 0}
        full = sum(T['inv'].values()) >= 60
        if t == 'tp_crane':
            if random.random() < 0.35 and not full:
                pid = random.choice([k for k, v in FOOD.items() if v[2] <= 12])
                T['inv'][pid] = T['inv'].get(pid, 0) + 1
                res.update(win=1, id=pid, name=FOOD[pid][0], icon=FOOD[pid][1])
        else:
            pool = [k for k, v in CLOTH.items() if k not in T['cl'] and v[2] <= 60] + ['f%d' % k for k, v in FUR.items() if k not in T['fur'] and v[2] <= 60]
            if pool and random.random() < 0.6:
                pid = random.choice(pool)
                if pid in CLOTH:
                    T['cl'].append(pid)
                    res.update(win=2, id=pid, name=CLOTH[pid][0], icon=CLOTH[pid][1])
                else:
                    T['fur'].append(int(pid[1:]))
                    res.update(win=2, id=pid, name=FUR[int(pid[1:])][0], icon=FUR[int(pid[1:])][1])
            elif not full:
                T['inv']['pop_plain'] = T['inv'].get('pop_plain', 0) + 1
                res.update(win=1, id='pop_plain', name=FOOD['pop_plain'][0], icon='🍿')
        sv.save()
        await sv.tx(ws, {'t': 'user', 'u': sv.full(i), 'up': 1})
        await sv.tx(ws, me(T))
        await sv.tx(ws, res)
    elif t == 'tp_gen':          # 遊んで減った「元気」を保存(回復はサーバーだけが増やす)
        try:
            v = max(0, min(100, int(m.get('v', 100))))
        except (TypeError, ValueError):
            return True
        if v <= T['gen']:
            T['gen'] = v
    elif t == 'tp_wear':
        T['fk'] = clean_fk(dict(T['fk'], **{str(m.get('slot', '')): str(m.get('id', ''))}))
        for k, v in T['fk'].items():
            if v and v not in T['cl']:
                T['fk'][k] = ''
        sv.save()
        await sv.tx(ws, me(T))
    elif t == 'tp_car':
        c = str(m.get('id', ''))
        if c in T['cars']:
            T['car'] = c
            sv.save()
        await sv.tx(ws, me(T))
    elif t == 'tp_test':          # テストを始める: 問題(答えなし)を送る
        try:
            g = int(m.get('grade', 0))
        except (TypeError, ValueError):
            g = 0
        if g not in QUIZ:
            return True
        for k in [k for k, v in TESTS.items() if time.time() - v['ts'] > 900 or v['u'] == i]:
            TESTS.pop(k, None)
        qs, ans, out = random.sample(QUIZ[g], NQ), [], []
        for q, a, bad in qs:
            ch = [a] + list(bad)
            random.shuffle(ch)
            out.append({'q': q, 'c': ch})
            ans.append(ch.index(a))
        tid = secrets.token_hex(6)
        TESTS[tid] = {'u': i, 'g': g, 'ans': ans, 'ts': time.time()}
        await sv.tx(ws, {'t': 'tp_test', 'tid': tid, 'grade': g, 'qs': out, 'pass': PASS})
    elif t == 'tp_ans':           # 答え合わせ(サーバーが採点)
        te = TESTS.pop(str(m.get('tid', '')), None)
        a = m.get('a')
        if not te or te['u'] != i or not isinstance(a, list) or len(a) != NQ or time.time() - te['ts'] > 900:
            return await say(ws, 'テストの時間切れです。もう一度うけてください', 0) or True
        score = sum(1 for x, y in zip(a, te['ans']) if x == y)
        g, ok = te['g'], score >= PASS
        rec = T['sch'].setdefault(str(g), {'best': 0, 'pass': False, 'ts': 0})
        stars, first = 0, False
        if ok:
            first = not rec['pass']
            if first or time.time() - rec['ts'] > 600:
                stars = reward(g, first)
                u['stars'] = u.get('stars', 0) + stars
            rec['pass'] = True
            rec['ts'] = int(time.time())
        rec['best'] = max(rec['best'], score)
        sv.save()
        await sv.tx(ws, {'t': 'tp_res', 'grade': g, 'score': score, 'n': NQ, 'ok': ok, 'stars': stars, 'first': first, 'ans': te['ans']})
        await sv.tx(ws, me(T))
        if stars:
            await sv.tx(ws, {'t': 'user', 'u': sv.full(i), 'up': 1})
    elif t == 'tp_work':          # 働くモード: 商店街のお店で はたらいて ★をもらう(最短20秒・つぎまで40秒)
        a, sh, now = str(m.get('a', '')), str(m.get('sh', '')), time.time()
        if a == 'start':
            if sh not in WORK_SHOPS:
                return await say(ws, 'そのお店では はたらけません', 0) or True
            if now - T.get('wk_end', 0) < WORK_COOL:
                return await say(ws, 'すこし やすんでから はたらこう(あと%d秒)' % (WORK_COOL - (now - T.get('wk_end', 0)) + 1), 0) or True
            T['wk'] = {'sh': sh, 't': now}
            await sv.tx(ws, {'t': 'tp_wk', 'ok': 1, 'sh': sh})
        elif a == 'end':
            w = T.pop('wk', None)
            if not w:
                return await say(ws, 'しごとを はじめていません', 0) or True
            el = now - w['t']
            try:
                n = int(m.get('n', 0))
            except (TypeError, ValueError):
                n = 0
            n = max(0, min(5, n, int(el // 3)))
            if el < WORK_MIN:
                n = 0
            pay = n + (2 if n >= 5 else 0)
            T['wk_end'] = now
            u['stars'] = u.get('stars', 0) + pay
            sv.save()
            await sv.tx(ws, {'t': 'user', 'u': sv.full(i), 'up': 1})
            await sv.tx(ws, {'t': 'tp_wk', 'ok': 0, 'done': 1, 'n': n, 'pay': pay})
            await say(ws, ('おつかれさま! %d人に こたえて ★%d もらいました' % (n, pay)) if pay else 'おしごと おわり(★は もらえませんでした。ゆっくり ていねいに やってみよう)')
    elif t == 'tp_er':            # お使いモード: new=もらう / done=とどける / cancel=やめる
        a, now = str(m.get('a', '')), time.time()
        er = T.get('er')
        if a == 'new':
            if er:
                return await say(ws, 'いまの お使いを おわらせてね', 0) or True
            it = random.choice([k for k, v in FOOD.items() if v[4] in ERR_SHOPS])
            dest = random.choice(list(ERR_DEST))
            price = FOOD[it][2]
            T['er'] = er = {'it': it, 'dest': dest, 'rw': price + random.randint(3, 6), 't': now}
            sv.save()
            await sv.tx(ws, {'t': 'tp_er', 'er': er})
            await say(ws, 'お使いを もらいました!')
        elif a == 'done':
            if not er:
                return await say(ws, 'お使いが ありません', 0) or True
            if str(m.get('dest', '')) != er['dest']:
                return await say(ws, 'ここでは ありません(とどけ先: %s)' % ERR_DEST[er['dest']], 0) or True
            if T['inv'].get(er['it'], 0) < 1:
                return await say(ws, '%s を もっていません。お店で 買ってきてね' % FOOD[er['it']][0], 0) or True
            if now - er['t'] < 8:
                return await say(ws, 'ちょっと はやすぎます', 0) or True
            T['inv'][er['it']] -= 1
            if T['inv'][er['it']] <= 0:
                del T['inv'][er['it']]
            u['stars'] = u.get('stars', 0) + er['rw']
            T['er'] = None
            sv.save()
            await sv.tx(ws, {'t': 'user', 'u': sv.full(i), 'up': 1})
            await sv.tx(ws, me(T))
            await sv.tx(ws, {'t': 'tp_er', 'er': None})
            await say(ws, 'お使い かんりょう! ありがとう ★%d もらいました' % er['rw'])
        elif a == 'cancel':
            T['er'] = None
            sv.save()
            await sv.tx(ws, {'t': 'tp_er', 'er': None})
            await say(ws, 'お使いを やめました')
    else:
        return False
    return True

NPOLE = 10
OBMAX = 40
OBTYPES = 16   # クライアントの種類番号 0..15
_B64 = re.compile(r'^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')


def _po(u):
    return u.setdefault('po', {})


async def poster_obj(ws, s, m, t, i, u):
    import ext_server as ex
    if t == 'tp_po':   # いま入っている町のポスター(変わった分だけ画像つきで返す)
        o = s.get('tv') or i
        if o not in sv.U:
            return True
        vs = m.get('vs') if isinstance(m.get('vs'), dict) else {}
        out = {}
        for k, p in _po(sv.U[o]).items():
            d = {'v': p['v']}
            if vs.get(k) != p['v']:
                d['img'] = p['img']
            out[k] = d
        await sv.tx(ws, {'t': 'tp_po', 'o': o, 'l': out})
        return True
    if t in ('tp_post', 'tp_podel'):
        k = str(m.get('k', ''))
        if k not in [str(n) for n in range(NPOLE)]:
            return True
        P = _po(u)
        if t == 'tp_podel':
            P.pop(k, None)
        else:
            img = m.get('img')
            if not isinstance(img, str) or len(img) > 70000 or not _B64.match(img):
                await sv.tx(ws, {'t': 'tp_msg', 'm': 'ポスターの画像がおかしいです'})
                return True
            P[k] = {'img': img, 'v': int(time.time() * 1000) % 2000000000}
        sv.save()
        for j, w in list(ex.TV.get(i, {}).items()):
            await sv.tx(w, {'t': 'tp_po', 'o': i, 'l': {k: ({'v': P[k]['v'], 'img': P[k]['img']} if k in P else None)}, 'part': 1})
        await sv.tx(ws, {'t': 'tp_msg', 'm': '🧷 ポスターを はりました!' if t == 'tp_post' else 'ポスターを はがしました', 'ok': 1})
        return True
    if t == 'tp_ob':   # 自分の町に好きなものを置く
        raw = m.get('l')
        out = []
        for r in (raw if isinstance(raw, list) else [])[:OBMAX]:
            try:
                ty, x, z, ro = int(r[0]), float(r[1]), float(r[2]), float(r[3])
            except Exception:
                continue
            if 0 <= ty < OBTYPES and abs(x) <= 150 and abs(z) <= 150:
                out.append([ty, round(x, 1), round(z, 1), round(ro % 6.2832, 2)])
        ex.town(u)['ob'] = out
        sv.save()
        await ex.push_town(i)
        return True
    return True
