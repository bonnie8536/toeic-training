/* 塗鴉鵜鶘的圖(主要吉祥物)。原檔與預覽不在這個 repo(第七版)。要改圖先改原檔、在預覽看過,再整份複製過來(保留這段開頭)。
   這裡只畫圖,不讀寫任何儲存;畫法跟塗鴉小雞(js/chick-art.js)同一套,兩隻要看起來是同一個人畫的。
   第一版:本體定型 + 待機(idle)。
   - 長相照選定的草圖:圓滾滾的身體、往左伸的長直嘴(上嘴是一條細長三角、尖端很尖;嘴的下緣一條直線),
     下面掛著很大的嘴袋,從嘴尖附近一路鼓到身體前方;嘴袋塗黃色蠟筆(斜線來回塗、中間留白縫、左邊和下緣塗出去);
     兩道往中間壓低的眉毛加兩個小圓眼(臭臉但可愛,跟小雞一樣嘴硬);頭頂一撮往後倒的呆毛(兩個小圈);
     身體右側一隻小翅膀,尾端三瓣羽毛;短短的火柴腿,各三根腳趾。
   - 跟草圖不同的兩點:不畫眼睛旁邊那一勾藍色(全身不出現藍色);白色部分(身體、頭、上嘴、翅膀、呆毛)全部塗成純白,
     放在灰底或別的東西上面時蓋得住後面,不是透明的。
   - 畫法:所有點先算好再畫;身體呼吸起伏、嘴袋晃動只動點的位置,不動筆的粗細。墨線每格重新抖一次,線條會「沸騰」。
     黃色斜線只有「範圍」跟著身體變形,斜線本身在畫面上畫,方向永遠一樣(像重新塗一次)。
   - 大小:邏輯畫布 300×280,腳底的地面線固定在 258。鵜鶘是主角,通常畫得比小雞大;
     筆粗是小雞的 0.84 倍,鵜鶘畫成小雞的 1.5 倍寬時(例如 180 對 120)兩隻的墨線在螢幕上一樣粗、抖動一樣大。
   - 待機(idle):臭臉站著等你。輕輕吸氣吐氣(身體往上鼓一點再落回來)、吸飽時眨一下眼,
     嘴袋比身體慢半拍:吸氣時往下墜、吐氣時往上甩過頭再晃回來;呆毛也慢半拍。8 格、一圈約 2.4 秒(每秒 5 張)。
   第二版(只改畫法,格數、holds、速度、靜止格都沒變):
   - 嘴袋的黃色改成一束一束彎彎的掃筆:每束 2~4 筆來回,方向在 20°~60° 之間亂跳、長短不一,約三成是後來反方向彎著疊上去的;
     留白變成零散的小碎縫;左邊和下緣塗出去的地方參差不齊。
   - 墨線像真的筆畫:同一條線起筆收筆細、中段粗,中間有輕重(±25%);接頭的地方線會多畫出去一點;
     頭頂到呆毛那一段多描一次。抖動加大到 1.4 倍,整體筆粗加粗 15%。
   - 眼睛改成比較大的圓點,上面約四分之一壓在眉毛下;眉毛加粗、右眉斜度改成約 15°。
   - 畫得很小時:96 以下線條至少 1.5 倍粗,52 時約 2.3 倍,眼睛再放大、眉毛縮短,省略腳趾。
   第三版(格數、holds、速度、靜止格都沒變):外框、嘴袋、臉、翅膀、呆毛改成在選定的圖上量座標來對。
   - 臉:眉毛縮短、變細、放平(左約 17°、右約 12°),內側粗、眉尾細;眼睛小一點,跟眉毛之間留一條細縫(臭臉但可愛,不兇)。
   - 嘴袋:碗的左半、碗底、右半一筆畫完,碗底圓圓的、最低點在嘴袋寬一半多一點;右上端停在嘴線下面,嘴線右端不再往上勾。
     黃色白縫放寬到約一成五,左下多塗出去一點。
   - 身體接近正圓(右半邊照圖收回來,右上方飽滿一點);呆毛大一點、圈頭圓;翅膀尾端改成三片圓頭的羽毛,中間最長、凹口深。
   - 待機:起伏和嘴袋晃動收到約四成,抖動收回 1.25 倍,各格輪廓大小幾乎不變;頭頂多描的那一筆離原線近一點。
   第四版(格數、holds、速度、靜止格都沒變):
   - 臉:眼睛改成上緣切平的半圓(瞇眼、垂著眼皮),平的一邊直接頂著眉毛;眉毛加粗、斜約 22°,
     內側那一端壓在眼睛的內上角,兩條眉合起來是 V 字。沒睡飽、不爽但可愛,跟小雞的瞇眼對得起來。
   - 頭:上嘴的上緣畫到眉毛前面就停(多畫出去一點),頭頂另外一筆圓弧(最高點在身體中線附近、右上方收進來),
     頭到身體接近一顆圓球,不再是往右斜的水滴;呆毛跟著移到新的頭頂,縮小一成、再往右後倒一點。
   - 嘴袋的碗底往下放,白肚子只露出一彎細月牙。
   - 52 px 時墨線再加粗,眼睛放大跟眉毛合成一塊,臭臉看得出來。
   第五版(version 2):本體、待機一筆都沒改(待機的畫法、亂數用量都跟第四版一樣),新姿勢接在 idle 後面。
     姿勢的名字跟小雞一樣(網站的元件用同樣的名字叫牠):
   - happy 成績好:「哼,還不錯嘛」的得意,不是歡呼。抬著下巴站好 → 蹲一下(預備,停 2 拍)→ 腳還踩著地、身體拉長往上衝 →
     騰空(收腳、翅膀張開、地上留影子線)→ 頂點停一下、頭旁邊冒出得意的短線 → 落下 → 落地壓扁冒煙、眼睛擠一下 → 回彈 →
     抬下巴得意(停 2 拍)→ 回到開頭。眉毛鬆開、眼睛是開心的弧線;嘴袋比身體慢半拍,往上衝時往下墜、落下時往上甩、落地時重重一甩。
     畫布上方的空間不多,跳得不高(約 28),靠收腳、影子線和嘴袋的甩動看出騰空。10 格,每秒 8 張。
   - oops 成績不理想:尷尬加懊惱,不哭也不裝可憐。縮一下 → 縮到最底,眼睛擠成 > <、眉毛皺起來,嘴往下垂、嘴袋垂下來,
     額頭上方冒出一團打結的黑線、頭的右邊一滴汗(停 2 拍)→ 回彈 → 吸一口氣(線團鬆開)→ 嘆氣扁下去、嘴邊冒一團氣(停 2 拍)→
     鬆下來 → 斜眼瞄你一下(一邊眉毛挑高,「看什麼看」,停 3 拍)→ 眨眼回到開頭。9 格,每秒 4 張(比待機慢)。
   - read 看書:右邊的翅膀轉下來扶著書的右邊,左邊伸出一隻小一號、同樣三瓣羽毛的翅膀壓住書的左下角;
     書在身體前面、嘴袋的右下方(蓋住碗底一點),不擋眼睛。
     書頁白色、封面用黃色斜線塗(跟嘴袋同一種蠟筆),全身沒有藍色。眼睛半閉往下看,在書上左右掃 → 皺眉 → 翻一頁(右頁翹起來、
     落到左邊)→ 點一下頭 → 抬回來。8 格,每秒 4 張,動作小,可以長時間放著。
   - sleep 睡覺:坐在地上(身體放低、只露出腳趾)、嘴微微往下垂,眼睛閉成兩道往下彎的弧線,眉毛放鬆;
     慢慢吸氣吐氣,嘴袋跟著鼓一下,頭上冒出墨線畫的 z(一個變兩個、往右上飄)。7 格,每秒 3 張(最慢)。
   - 頭往下低(嘴往下)的格子,整隻往右挪一點,長嘴的尖端才不會超出畫布;身體壓扁時幾乎不變寬(左右只剩嘴尖到翅膀尖的空間)。
   - 新的特效(線團、汗、嘆氣、z、得意的短線、落地的煙、影子線)都用同一支墨線畫,每格重抖;畫得很小時一樣加粗。
   第六版(version 3;姿勢清單不變):
   - 本體小修:腿短約 15%(身體整隻往下放 3.5,地面線不動)、腿線粗約 20%、三根腳趾扇形散開;
     翅膀往下移約 6% 身高、羽毛尖往內收、內側線往下拉成比較深的 U;嘴袋的黃色改成密一點的掃筆,
     中間的白洞改成順著筆觸的細長白縫,左下那段弧線外面補一圈短短的黃色毛邊,右上角的黃色收回框內;
     眼睛改成直立的橢圓、放大約 15%,跟眉毛之間留一條縫;嘴的下緣越往右越往下(右端低約 4.4)、加粗約 20%,右端停在右眼正下方。
   - 小尺寸(96 以下):每隻眼睛的眉毛和眼珠合成一筆往臉中間壓低的粗斜線(畫出來至少 2 px 寬、純黑);
     呆毛畫大一點、線細一點,兩瓣留得出白;腳趾只剩一筆;開心、睡覺的眼睛也是斜的。
   - 看書(read)整個重畫:改成四分之三正面站著,兩隻翅膀在胸前捧著一本攤開的書。
     臉照待機:V 字怒眉、實心眼珠;長長的上嘴往左下斜出身體外,嘴袋從嘴下面垂成一大塊半月形(黃色只在嘴袋);
     書只用墨線(白頁、幾行字、封面只描邊),書頂跟嘴袋最低點之間一直留著一段白縫;翅膀從身體兩側伸下來捏住書的兩個角,
     翅膀先塗白再描線,書線在翅膀那裡斷開。只動三樣:眼珠在書上左右掃(掃完一行跳回來)、
     右頁沿著弧線翻到左邊(翻起來的那頁只比書頂高一點點,碰不到嘴袋)、身體很小的呼吸;中間皺一次眉。
     嘴、嘴袋、書、翅膀、腳整圈都不動。
   - 開心:騰空那三格翅膀往外上方張開(第 4 格最大,羽毛尖超出身體輪廓),身體往上、腳下看得到空隙;落地那格的眼睛改成壓扁的開心弧線。
   - 尷尬:最後斜眼瞄人那格眼珠整個推到一邊、上眼皮壓低、頭轉一點;線團離額頭和嘴遠一點,畫得小時圈數少、線細。
   - 睡覺:呆毛整撮(兩瓣的形狀不變)往一側倒;身體不比待機大(坐下用放低表示),呼吸起伏大一點;z 不靠近畫布上緣。
   第七版(version 3;姿勢清單、格數、holds、速度、靜止格都沒變,本體和待機一筆沒改):
   - 看書:眼睛改成往下看書(畫法同小雞的看書):眉毛下面隔一段白,一條往下垂的眼皮橫線,下面掛著半個眼珠,稍微往書那邊靠;
     96 左右眉毛和眼睛分開畫,64 以下合成一筆、下面掛半個眼珠;中間皺眉那兩格臉往下點一點(嘴、嘴袋、書不動)。
     腳的位置改成跟待機一樣;很小時書背再粗、每頁 2 行字拉開行距。
   - 開心:騰空三格和抬下巴那格的翅膀張得更開(約 1.5 倍),三片羽毛扇形散開;第 0 格保留待機的眼睛,第 1 格才笑瞇。
   - 播放:看書(正面)跟其他姿勢互換時,畫面淡出淡入約 150 ms。
   第八版(version 4;前面五個姿勢一筆沒改,種子也不變):新姿勢 daydream 白日夢接在最後(首頁首屏用)。
   - 整隻趴在地上:身體壓扁、屁股往後拉長,肚子貼地;頭往上抬、嘴往左上翹,眉毛鬆開抬高、眼珠往上看(發呆,還是那張臭臉);
     翅膀往上收一點,兩隻腳往後伸出屁股、腳底朝天。長相(圓身、大嘴袋、全白、臭臉眉毛)照待機的畫法,只換姿勢。
   - 上方飄著三本小書(攤開的大書、黃色蠟筆封面的闔起來的書、攤開的小書),大小不一、高低錯開、微微傾斜;頭上兩個小圈往書那邊冒。
   - 動態:書各自慢慢上下飄、腳趾輪流翹、很小的呼吸和嘴袋晃動、偶爾眨眼。12 格,每秒 4 張(一圈約 3 秒)。靜止格第 0 格。
   - 播放:白日夢(趴著)跟站著的姿勢互換時也淡出淡入。
   第九版(version 5;前面六個姿勢一筆沒改,種子也不變):新姿勢 gaze 坐著想事情、抬眼看書,接在最後(首頁首屏用)。
   照站長自己在圖上改好的那張畫(眼睛、腳、尾巴是她改的),座標在那張圖上量。
   - 一顆圓圓的鵜鶘坐在畫布右下,靠近我們的翅膀往前托著下巴;眼睛是一條平平的粗線壓著半顆眼珠(抬眼看),
     看著飄在左上方的一本打開的書;兩隻腳各三根腳趾直接接在身體底線上;身體右下有兩片羽毛的尾巴。還是那張臭臉。
   - 書照真的書的形狀算好點再投影(不拉斜、不壓扁),整本轉一個角度;線條套一層很淺的波、筆畫有輕重、轉角圓一點(手畫感)。
   - 動態:書小幅上下飄、翻一頁,身體很小的呼吸,翅尖點兩下,第 9 格眨眼(只留那條線)。12 格,每秒 4 張。靜止格第 0 格。
   - 種子改用固定編號(SEED_NO),不靠姿勢在清單裡的位置;舊姿勢的編號跟以前一樣。
   - 網站上不再用看書(read)與白日夢(daydream)兩個姿勢(首頁改用 gaze),程式留著。
   第九版(寵物;寵物分支上也叫 version 5,前面六個姿勢每一格、每組抖動一筆沒改,種子也不變):寵物用的 9 個姿勢接在最後,名字、格數、格號約定照小雞
     (js/pet-ui.js、js/pet-roam2.js 共用)。順序固定 hungry、eat、nope、walk、run、takeoff、fly、land、flop(當時種子照姿勢順序算,第十版改成 SEED_NO、數字不變)。
     一律側面、嘴朝左,不設 front、lie(換姿勢不淡出淡入);長相、三色、塗白照待機;新姿勢都由 drawPet 畫,舊姿勢照舊走 draw。
   - hungry 肚子餓(8 格、每秒 4 張、靜止格 0;第 6 格停 2 拍):坐扁在地上只露腳趾,頭垂下來、嘴尖碰地;嘴袋是空的
     (黃色只剩邊緣一圈、中間塗白、幾條往下垂的皺褶),掛在嘴下貼地攤開;八字眉、眼皮半垂。
     吸氣抬頭、嘴微開 → 嘆氣攤回去、嘴放回地上、嘴邊一團氣、呆毛塌 → 呆毛回彈 → 斜眼瞄你(「還不餵」)→ 眨眼。
   - eat 吃東西(8 格、每秒 8 張、靜止格 3;第 0、7 格停 2 拍):站著看食物、嘴微張 → 前傾對準 → 張嘴戳下去 →
     嘴尖碰地兜起來(咬一口、後腳跟抬、撞擊短線)→ 頭抬一半、嘴袋鼓一團往下墜 → 再兜一口(嘴尖同一點)→
     仰頭吞(嘴袋右緣往胸口鼓一個包)→ 站好、抬下巴瞇眼。第 4、5 格可以接著重複。不畫食物、不畫碎屑(都是 FoodArt 的)。
   - nope 吃飽搖頭(6 格、每秒 8 張、靜止格 5;第 5 格停 2 拍):皺眉瞪 → 抬嘴轉開、閉眼、嘴袋甩到另一邊(嘴尖後面兩條弧線)→
     甩回來、嘴袋甩過頭 → 再轉開一次(小一點)→ 回正 → 抬下巴閉眼「哼」(鼻孔噴兩小段氣)。
   - walk 走路(8 格、每秒 8 張、靜止格 0、travel 10):往左走,0 前腳接觸、1 下壓、2 經過、3 抬高、4~7 換腳;
     身體一步上下一次、前後搖約 ±4°,嘴袋慢半拍、呆毛再慢一拍,翅膀貼身輕晃,臉照待機。
   - run 跑步(6 格、每秒 12 張、靜止格 1、travel 20):前傾約 15°、翅膀半張、嘴袋往後甩、呆毛往後倒、眉頭再壓;
     0 接觸、1 蹬地(後腳邊一小團煙)、2 騰空(兩腳離地、影子線)、3~5 換腳;身後速度線。整隻往右挪 28,嘴尖才不出畫布。
   - takeoff 起飛(3 格、每秒 8 張、靜止格 0;第 0 格停 2 拍):蹲低、長翅膀往上舉 → 腳尖蹬地、身體拉長、翅膀往下拍 →
     離地收腳、翅膀往上。電腦版 hop 用第 1、2 格。
   - fly 飛(8 格,照 flyPlan 每秒 12 拍,靜止格 0):身體壓扁成橫的(縮脖子、頭靠在背上)、長嘴平放在嘴袋上、腳往後收、眼睛半瞇;
     小翅膀換成飛的長翅膀(白色、尾端三片圓頭羽毛往後扇開),只畫近的那隻。0 翅膀最高、1 下拍中、2 下拍到底(身體抬)、
     3 上拍中(也當滑翔)、4 翅膀最高、5 下拍到底、6 收翅往下沉、7 大力拍救回(> <)。往下飛用第 0、1 格;
     試飛失敗用第 0~3 格往上、第 6 格往下掉。
   - land 落地(4 格、每秒 8 張、靜止格 3;第 3 格停 2 拍):腳往前伸著地、翅膀往上張開煞車、嘴袋往前甩 → 壓扁冒煙 →
     回彈、嘴袋往後甩 → 站好(接 idle)。電腦版 hop 落地用第 0、1 格。
   - flop 試飛失敗(4 格、每秒 8 張、靜止格 3;第 1、3 格停 2 拍):頭朝下摔、翅膀亂張、嘴袋往上飛 →
     肚子貼地壓扁、嘴袋啪地攤在地上、前後各一團煙、> < → 嘴袋彈一下 → 坐起來斜眼瞄你。
   - 腳不滑:吃、搖頭、餓、起飛第 0 格、落地四格的腳掌都踩在待機的位置;走跑著地那隻腳每拍往後移 travel,
     網站每拍把畫布往前搬同樣多,腳就踩在地上不動。
   - 線條:跑步、飛的相鄰兩格共用一組抖動(seedIndex,線條每秒只換 6 次);新姿勢的外框、嘴袋、翅膀、腳、特效各用一串亂數,
     兩格共用抖動時外框真的一樣。
   - 新欄位:facing = 'left'(原圖面向左,往右走時網站把畫布左右翻過來;小雞沒有這欄,當作 'right');
     travel = { walk: 10, run: 20, fly: 0 }(每拍前進的邏輯像素),animate 的 onTick 多回 travel(= travel[pose] × size / 300,螢幕 px);
     fps、calm、holds 含 9 個新姿勢;cues = { eat: { ready: 0, bite: [3, 5], tip: [x, y] }, happy: { spin: 3 } }
     (tip 是 eat 第 3、5 格嘴尖的邏輯座標;spin 是舊開心剛離地的那格);flyPlan(每拍 [格, 抖動組, 位移],15 拍:
     拍兩下、滑一段、再拍一下、收翅往下沉、大力拍救回,一圈淨升 88)、flyRise(fly 每格建議的位移,8 個)、seedIndex(pose, k)。
   第十版(version 6,2026-12-01;各姿勢每一格、每組抖動一筆沒改):把兩條線上都叫「第九版」的改動併在一起。
     - 首頁的 gaze(上面第九版那段,main 上已經在用)和寵物用的 9 個姿勢(下面「第九版(寵物)」那段,站長看過)都在。
     - 姿勢清單:idle、happy、oops、read、sleep、daydream、gaze,接著 hungry、eat、nope、walk、run、takeoff、fly、land、flop。
     - 種子用固定編號 SEED_NO。舊的七個照 main(idle 0 … daydream 5、gaze 6);寵物的九個保留寵物分支上照位置算出來的數字
       (hungry 6、eat 7、nope 8、walk 9、run 10、takeoff 11、fly 12、land 13、flop 14),畫出來才跟站長看過的逐像素相同。
       hungry 跟 gaze 都是 6:兩個姿勢的畫法不同,編號一樣不會畫成同一張。
     - 同一天:肚子餓(hungry)換成照站長草圖的正面版(攤在地上、嘴袋寬;drawSketchHungry,每格 front:true,跟側面姿勢互換時淡入淡出)。
       格數、速度、靜止格、停拍都跟原本一樣;原本的側面版 12/03 整段刪掉(站長:否決的圖就是廢棄)。96 px 以上跟站長看過的草稿逐像素相同,
       更小時嘴袋的碗底往上收一點(skPouchLow),不碰畫布最下面一排。
     - 網站不再看 version 判斷能不能走或飛(js/pet-mascot.js 看姿勢和欄位在不在)。
     - 2026-12-03:animate 多一個 o.bridge(走動那隻用):走路、待機跟肚子餓互換時不淡入淡出,改播一串用筆重畫的過場格(TURN,說明在那裡);
       沒給 o.bridge 時跟以前一樣。drawTurn、turnCount、turnSteps、turnGeom、turnMs 是給測試和印格子表用的。姿勢清單、種子、version 都沒變。
   用法:const a = PelicanArt.animate(canvas, { size: 180, fps: 8, pose: 'idle', onTick }); a.setPose('happy'); a.setFps(6); a.stop();
   onTick 收到 { pose, frame, tick, travel }(travel 是這一拍該往前搬幾個螢幕 px,走跑以外是 0)。
   pad(CSS px,選用,最多 8):畫布上、左、右多留一圈空白(走動的鵜鶘 75~98 px 時用 3:舊 happy 的呆毛、run 的尾巴、小尺寸的左緣筆畫會碰到最外一排像素,姿勢有指紋鎖不能改圖)。
   畫布變大、style 寬高跟著加、用負邊距(marginLeft、marginTop)抵掉,圖在版面上的位置與大小不變;沒給 pad 時 style 與像素跟以前逐字相同。
   fps 是「基準速度」:各動作會按 PelicanArt.fps 的比例換算(fps 8 時待機每秒 5 張、開心 8 張、尷尬、看書和白日夢 4 張、睡覺 3 張;
   第九版:肚子餓 4 張,吃、搖頭、走路、起飛、落地、試飛失敗 8 張,跑步 12 張,飛照 flyPlan 每秒 12 拍)。 */
(function () {
  const W = 300, H = 280, GROUND = 258;    // 邏輯尺寸;GROUND = 腳底(地面線)的高度
  const CX = 150, BOT = 242;               // 呼吸時身體以肚子底部為支點上下伸縮
  const INK = '#151515', YELLOW = '#ffe100', WHITE = '#ffffff';
  const PEN = 0.84;                        // 筆粗與抖動是小雞的幾倍(見開頭說明)
  const PEN_W = PEN * 1.15, JIT = PEN * 1.25; // 第二版:筆粗再加 15%;抖動第二版加到 1.4 倍,第三版收回 1.25 倍(輪廓比較穩)
  const RAD = Math.PI / 180;
  const ID = (p) => p;
  let XF = ID;                             // 目前的座標轉換:身體的呼吸、嘴袋的晃動
  let INKW = 1;                            // 線條加粗倍數:畫得很小時線條加粗,才看得清楚
  let TINY = false;                        // 畫得非常小(64 以下):省略腳趾、眉毛縮短、眼睛再放大
  let SMALL = false;                       // 第六版:96 以下,臉改成簡化的粗斜線、呆毛留白、腳趾只剩一筆
  let SIZE = 300;                          // 第六版:目前畫的大小(css px),小尺寸的線寬要換算成螢幕上的 px
  const DROP = 3.5;                        // 第六版:身體整隻往下放多少(腿短約 15%,腳底的地面線不動)
  /* 150 以上不加粗;96 時 1.5 倍;52 時約 3.3 倍(第四版:52 時再加粗,臭臉才看得出來) */
  const inkFor = (size) => (!size || size >= 150 ? 1 : size >= 96 ? 1 + 0.5 * (150 - size) / 54
    : Math.min(3.4, 1.5 + 1.8 * (96 - size) / 44));

  function rng(seed) {                     // mulberry32,同一個 seed 畫出同一張
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rot = ([x, y], th) => [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)];
  const smooth = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

  /* 穿過每個點的平滑曲線(Catmull-Rom),每 seg 長取一個點;line() 會讓每個點各抖一點,線才像手畫 */
  function spline(pts, seg) {
    const out = [pts[0].slice()];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / seg));
      for (let j = 1; j <= n; j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2
          + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3)));
      }
    }
    return out;
  }
  function curve(ctx, p) {
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) {
      ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    }
    const last = p[p.length - 1];
    ctx.lineTo(last[0], last[1]);
  }
  /* 一條手畫的線:點先經過目前的轉換,再加一點抖動,用中點二次曲線連起來(筆粗乘 PEN_W、抖動乘 JIT)。
     press = true 時像真的筆:起筆收筆細(0.78)、中段粗(1.15),中間再有一兩次輕重起伏,整條在 ±25% 之內;
     做法是把曲線攤成密密的折線,一小段一小段換筆粗畫(圓頭接起來看不出接縫)。畫得很小時輕重變化收小,線才夠黑 */
  function line(ctx, pts, r, w, jit, press) {
    const j = (jit === undefined ? 1.3 : jit) * JIT;
    const p = pts.map(XF).map(([x, y]) => [x + (r() - 0.5) * 2 * j, y + (r() - 0.5) * 2 * j]);
    const lw = w * PEN_W * INKW;
    if (!press || p.length < 3) {
      ctx.lineWidth = lw;
      curve(ctx, p);
      ctx.stroke();
      return;
    }
    const d = dense(p), n = d.length - 1;
    const amp = INKW > 1.4 ? 0.4 : 1, f = 1 + r() * 2, ph = r() * 6.3;
    const prof = (u) => 1 + amp * (-0.22 + 0.37 * Math.sqrt(Math.max(0, Math.sin(Math.PI * u))) + 0.08 * Math.sin(u * f * 6.28 + ph));
    const step = 4;
    for (let a = 0; a < n; a += step) {
      const b = Math.min(n, a + step);
      ctx.lineWidth = lw * Math.max(0.75, Math.min(1.25, prof((a + b) / 2 / n)));
      ctx.beginPath();
      ctx.moveTo(d[a][0], d[a][1]);
      for (let i = a + 1; i <= b; i++) ctx.lineTo(d[i][0], d[i][1]);
      ctx.stroke();
    }
  }
  /* 把 curve() 會畫的中點二次曲線攤成折線(每段二次曲線取 3 個點) */
  function dense(p) {
    const out = [p[0]];
    let cur = p[0];
    for (let i = 1; i < p.length - 1; i++) {
      const c = p[i], e = [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
      for (let k = 1; k <= 3; k++) {
        const t = k / 3, s = 1 - t;
        out.push([s * s * cur[0] + 2 * s * t * c[0] + t * t * e[0], s * s * cur[1] + 2 * s * t * c[1] + t * t * e[1]]);
      }
      cur = e;
    }
    out.push(p[p.length - 1]);
    return out;
  }
  /* 線頭多畫出去一點(接頭的地方超出去,像手畫):a 是起點往外延多少、b 是終點往外延多少 */
  function extend(pts, a, b) {
    const out = pts.slice();
    const push = (p, q, k) => { const L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + (p[0] - q[0]) / L * k, p[1] + (p[1] - q[1]) / L * k]; };
    if (a) out.unshift(push(pts[0], pts[1], a));
    if (b) out.push(push(pts[pts.length - 1], pts[pts.length - 2], b));
    return out;
  }
  function fillPoly(ctx, pts) {
    const p = pts.map(XF);
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }

  /* ---------- 形狀(邏輯座標,面向左邊) ---------- */
  /* 第三版起,外框、嘴袋、臉、翅膀、呆毛的座標都是在選定的圖上量的(圖上的位置換算成這裡的邏輯座標,取線的中心) */
  /* 外框分兩筆(第四版):
     第一筆是上嘴的上緣,從嘴尖斜上去,在眉毛前面就停(J 點);
     第二筆從 J 點開始畫頭頂的圓弧(比上嘴陡,接頭有個轉折,頭才是一顆圓頂,不是一路斜上去的水滴),
     最高點在身體中線附近,右上方收進來,繞過右邊、肚子底部,往左上收進嘴袋的底(停在嘴袋碗底下面)。
     頭頂圓弧用兩個四分之一橢圓接起來(共用最高點與圓心高度);左邊(額頭)是比橢圓再飽滿一點的超橢圓(次方 P),
     從接頭處就陡陡地鼓起來,額頭才圓;左邊的寬度由「要經過 J 點」算出來 */
  const J = [113, 78.1];
  const HEAD = (() => {
    const h = { cx: 168, cy: 155, ry: 94.5, rxR: 86, P: 0.85 };
    const s = Math.pow((h.cy - J[1]) / h.ry, 1 / h.P), c = Math.sqrt(1 - s * s);
    h.tJ = Math.atan2(s, c) / RAD;
    h.rxL = (h.cx - J[0]) / Math.pow(c, h.P);
    return h;
  })();
  const BEAK_TOP = spline([[14, 111.7], [45, 99.9], [88.4, 85.6], J], 8);
  const DOME = (() => {
    const out = [], P = HEAD.P;
    for (let a = HEAD.tJ; a < 90; a += 6) {
      out.push([HEAD.cx - HEAD.rxL * Math.pow(Math.cos(a * RAD), P), HEAD.cy - HEAD.ry * Math.pow(Math.sin(a * RAD), P)]);
    }
    for (let a = 90; a > 0; a -= 7) out.push([HEAD.cx + HEAD.rxR * Math.cos(a * RAD), HEAD.cy - HEAD.ry * Math.sin(a * RAD)]);
    return out;
  })();
  const OUT_REST = DOME.concat([[254, 155], [253.5, 167], [251.5, 179], [247.5, 190.5], [241, 201.5], [232.5, 211], [222.5, 219.5],
    [210.5, 226.5], [197.5, 231.5], [183, 235], [169, 237], [152, 237.8], [137, 237], [124, 235], [110, 231], [101, 227],
    [95, 224.5], [90.5, 222.5]]);
  const OUT_HEAD = spline(OUT_REST, 8);
  const OUTLINE = BEAK_TOP.concat(OUT_HEAD.slice(1));
  /* 嘴的下緣:一條直線,從嘴尖(多畫出去一點,跟上緣交叉成尖尖的嘴)到嘴袋右上角,右端直接收掉 */
  /* 第六版:越往右越往下(右端低約 4.4,約身高的 2.5%),右端停在右眼正下方 */
  const BEAK_LOW_PTS = [[10.5, 112.6], [60, 113.6], [110, 114.2], [168.5, 114.6]];   // 第九版抽出來:上嘴張開(openJaw)也照它
  const BEAK_LOW = spline(BEAK_LOW_PTS, 10);
  /* 嘴袋的碗:一筆 U 形,從左上往下繞過圓圓的碗底(最低點在嘴袋寬一半多一點的地方),再往右上鼓著爬回去,
     停在嘴的下緣稍下方、稍左邊(跟嘴線末端留一點空隙) */
  const BOWL_PTS = [[34.5, 132], [33.2, 141.9], [32.8, 151.7], [33.4, 161.4], [35.8, 171.2], [39.8, 180.9], [45.6, 190.7],
    [53.5, 199.5], [63.5, 206.5], [75, 211.6], [87, 214.6], [97, 215.3], [107.5, 213.8], [118, 209.8], [127.2, 203.4],
    [134.8, 195.8], [141, 187.6], [146.4, 178.8], [151, 169.6], [154.8, 160], [158.1, 150], [161, 140], [163.4, 130.5], [165.4, 122]]
    // 第四版:碗底往下放 7(越下面放越多,右下那條弧線跟著拉長),白肚子只露出一彎細月牙
    .map(([x, y]) => [x, y + 7 * Math.pow(Math.max(0, Math.min(1, (y - 150) / 65)), 1.5)]);
  const BOWL = spline(BOWL_PTS, 7);
  /* 頭頂到呆毛那一段外框(多描一次用) */
  const HEAD_TOP = OUT_HEAD.filter(([x, y]) => x > 112 && x < 206 && y < 80);
  /* 塗白的範圍:外框(含上嘴)接回碗的左半,左上缺口那裡往內收一點,白色不會跑出黃色塗鴉外面 */
  const WHITE_BODY = OUTLINE.concat(BOWL_PTS.slice(0, 11).reverse(), [[33.6, 126], [28, 113.6]]);
  /* 嘴袋(塗黃的範圍)。第三個數字是那一邊可以塗出去多少:上緣(嘴的下緣)和胸口那一邊幾乎不出去,左邊和下緣出去最多 */
  // 第六版:上緣跟著嘴的下緣往下;右上角收回框內(不塗出去)
  const POUCH = [[24, 113.4, 0.4], [100, 114.4, 0.4], [164, 115.6, 0]]
    // 碗底下面離肚子的外框很近,那一段少塗出去一點(不會蓋過外框、把白肚子塗黃)
    .concat(BOWL_PTS.slice().reverse().map(([x, y], i) => [x, y, i < 3 ? 0 : i < 10 ? 0.7 : i < 12 ? 2 : i < 15 ? 3.5 : 9]))
    .concat([[33, 126, 9], [29, 116, 6]]);
  /* 翅膀:身體右側,從裡面往下彎、底下一個小波浪,尾端伸出身體外面分成三片圓頭的羽毛(中間那片最長,片和片之間凹得深) */
  /* 一片羽毛:從 A 繞一個圓頭到 B,往 deg 度的方向伸出 L 長(半個橢圓;片和片在接點處夾出深深的凹口) */
  const lobe = (A, B, L, deg) => {
    const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], a = Math.hypot(B[0] - A[0], B[1] - A[1]) / 2;
    const u = [(B[0] - A[0]) / (2 * a), (B[1] - A[1]) / (2 * a)], w = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
    const out = [];
    for (let i = 0; i <= 6; i++) {
      const f = Math.PI * i / 6, c = -Math.cos(f) * a, s = Math.pow(Math.sin(f), 0.6) * L;   // 0.6 次方:頭圓一點,不會尖
      out.push([M[0] + c * u[0] + s * w[0], M[1] + c * u[1] + s * w[1]]);
    }
    return out;
  };
  const WING_N = [[261.6, 187.6], [263, 173.2]];   // 兩個凹口
  /* 第六版:內側線往下多拉一段(U 比較深);整隻往下移 10.5(約身高 6%),羽毛尖往內收約 8(約身寬 5%,越靠尖端收越多) */
  const WING_DY = 10.5, WING_IN = 8;
  /* 第七版:fan 是三片羽毛扇形散開幾度(開心張翅膀時用;0 = 原本的翅膀,一點都不變),散開時每片也長一點 */
  const wingPts = (fan) => [[208, 157], [208.8, 168], [211.4, 180], [215.4, 191], [220.6, 198.6], [225.8, 199.4], [228.6, 193.4], [229, 184],
    [231, 191], [235.6, 195.6], [241, 196.6]]
    .concat(lobe([246, 197.6], WING_N[0], 12 * (1 + fan / 50), 18 + fan))                 // 下面那片,往右稍微朝下
    .concat(lobe(WING_N[0], WING_N[1], 18 * (1 + fan / 70), -10).slice(1))                // 中間那片最長,往右
    .concat(lobe(WING_N[1], [254.2, 164.6], 13.5 * (1 + fan / 50), -50 - fan).slice(1))   // 上面那片往右上翹
    .map(([x, y]) => [x - WING_IN * smooth((x - 228) / 40), y + WING_DY]);
  const WING = wingPts(0);
  const WING_PIVOT = [208, 157 + WING_DY];
  /* 呆毛:一個高高的圓頭圈(稍微往右倒)+ 右邊一個小圈,往後(右)倒。
     第四版:根部移到新的頭頂最高點稍微偏右;整撮縮成 0.9 倍、再往右後倒 15°(在 tuft() 裡換算) */
  const TUFT_BASE = [175, HEAD.cy - HEAD.ry * Math.sqrt(1 - Math.pow((175 - HEAD.cx) / HEAD.rxR, 2)) + 0.4];
  const TUFT_K = 0.9, TUFT_TILT = 15;
  const TUFT1 = [[0, 0], [0.6, -14], [2.6, -28], [6, -37.5], [11.5, -42.5], [17.5, -42.5], [20.6, -38], [20.8, -30],
    [18.4, -21], [13.4, -11], [7.6, -3.6], [2.6, -0.4]];
  const TUFT2 = [[1.4, -2.4], [8.8, -10], [16.8, -16.6], [24.6, -20.6], [30.6, -20.2], [31.8, -15.6], [27, -10], [18.4, -5],
    [12.2, -2.8]];
  /* 臉(第四版):眉毛外側高、內側壓低,兩條都斜約 22°,合起來是 V 字;內側那一端壓在眼睛的內上角。
     眼睛是上緣切平的半圓(瞇眼),平的一邊順著眉毛的斜度、直接頂在眉毛底下,不留縫。眼睛的位置沒動 */
  const BROWS = [[[128, 77], [146.5, 84.5]], [[162, 84.5], [182, 76.4]]];
  const EYES = [137, 170.5];                         // 眼睛中心 x
  /* 腳:[髖(跟著身體), 腳掌(貼地), 往外的腳趾, 往內的腳趾, 往下的腳趾] */
  /* 第六版:三根腳趾扇形散開(往前稍微朝上、往前下、往後),兩隻腳一樣 */
  const TOES = [[-18, -0.8], [12.5, 0.8], [-10.5, 7.8]];
  const LEGS = [[128.7, 235], [186, 235]].map(([x, y]) => {
    const F = [x, GROUND];
    return [[x, y], F].concat(TOES.map(([u, v]) => [x + u, GROUND + v]));
  });
  /* 黃色蠟筆:一束一束彎彎的掃筆(見 pouchFill) */
  const SWEEP = {
    cell: 12.6,        // 束和束的間距(畫面上的 px,網格再亂挪);第三版放寬到 14.8,第六版收密(圓圓的白洞改用 slits 畫細長白縫)
    slits: 6,          // 第六版:順著筆觸的細長白縫有幾條
    ang: [20, 60],     // 掃筆方向(往右上斜幾度)
    len: [0.15, 0.45], // 每筆多長(嘴袋寬的幾成)
    bow: [0.1, 0.15],  // 彎曲(筆長的幾成)
    over: 0.3,         // 多少比例是後來反方向彎著疊上去的
    width: 2.6,        // 筆粗
  };

  /* ---------- 變形 ---------- */
  /* 嘴袋晃動:越靠嘴袋左下(離嘴和胸口越遠)動得越多,嘴、臉、胸口和腳不動 */
  function pouchWarp(dx, dy) {
    if (!dx && !dy) return ID;
    return ([x, y]) => {
      const w = smooth((y - 112) / 100) * smooth((126 - x) / 46);
      return [x + dx * w, y + dy * w];
    };
  }
  /* 身體:以肚子底部為支點先伸縮(sq 上下、sx 左右)、再轉 tilt 度(正 = 順時針,嘴往上抬),最後搬 dx、dy。
     第五版才有 sx、tilt、dx、dy;待機沒有這些欄位,算法跟第四版一模一樣 */
  function bodyXF(f) {
    if (f.gz) return gazeXF(f);                               // 第九版:坐著看書,另外算
    if (f.lie) return lieXF(f);                              // 第八版:白日夢趴著,另外算
    const sq = f.sq || 1, sx = f.sx || 1 + (sq - 1) * 0.7;   // 吸氣時往上鼓、也一起變胖(不會變得又高又窄)
    const th = (f.tilt || 0) * RAD, dx = f.dx || 0, dy = f.dy || 0;
    const pw = pouchWarp((f.pouch || [0, 0])[0], (f.pouch || [0, 0])[1]);
    const affine = th || dx || dy
      ? ([x, y]) => { const v = rot([(x - CX) * sx, (y - BOT) * sq], th); return [CX + v[0] + dx, BOT + v[1] + dy + DROP]; }
      : ([x, y]) => [CX + (x - CX) * sx, BOT + (y - BOT) * sq + DROP];   // DROP:第六版整隻往下放(腿短一點)
    return { body: (p) => affine(pw(p)), affine, th };
  }

  /* ---------- 各部位 ---------- */
  /* 嘴袋的黃色蠟筆:像拿蠟筆一束一束地掃。嘴袋上鋪一張亂挪過的網格,每個格點掃一束:
     一束是 2~3 筆來回(一筆畫完不提筆、折回來再掃一筆),方向在 20°~60° 之間亂跳,長短是嘴袋寬的 15%~45%,
     每筆都彎一點(筆長的 10%~15%);約三成的束最後才畫、彎的方向相反,疊在前面的上面。
     每一筆量一下嘴袋在這條線上的範圍,兩端依那一邊的規定塗出去,塗出去多少每筆都不一樣,左邊和下緣才會參差不齊;
     彎出去的中段如果跑出嘴袋就拉回直線,不會蓋過嘴的下緣或胸口那條線。
     只有範圍跟著身體變形,筆的方向和粗細在畫面上固定。畫得很小時少塗出去一半 */
  /* area:別的嘴袋範圍(看書的正面嘴袋用,格式同 POUCH);cell:束和束的間距;fringe:毛邊沿著哪一段弧(邏輯座標的點串) */
  function pouchFill(ctx, r, size, area, cell, fringe) {
    const spill = size && size < 120 ? 0.5 : 1;
    const poly = (area || POUCH).map(([x, y, s]) => { const p = XF([x, y]); return [p[0], p[1], s * spill]; });
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    const y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    const g = cell || SWEEP.cell, main = [], over = [];
    for (let y = y0 + g * 0.3, row = 0; y < y1; y += g * 0.8, row++) {
      const cols = [];
      for (let x = x0 + (row % 2) * g * 0.5; x < x1; x += g) cols.push(x);
      if (row % 2) cols.reverse();
      cols.forEach((x) => {
        const c = [x + (r() - 0.5) * g * 0.8, y + (r() - 0.5) * g * 0.6];
        if (!inPoly(poly, c)) return;
        const isOver = r() < SWEEP.over;
        const b = bundle(poly, r, c, x1 - x0, isOver);
        if (b) (isOver ? over : main).push(b);
      });
    }
    ctx.save();
    ctx.strokeStyle = YELLOW;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = SWEEP.width * (1 + (INKW - 1) * 0.4);
    main.concat(over).forEach((pts) => { curve(ctx, pts); ctx.stroke(); });
    // 第六版:左下那段弧線外面一圈短短的毛邊(從線裡面一點掃到線外面,長短、斜度每筆不一樣)
    const arc = (fringe || BOWL_PTS.slice(1, 11)).map(XF);
    for (let i = 0; i < arc.length - 1; i++) {
      const a = arc[i], b = arc[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-t[1], t[0]];   // n:往弧線外面(弧線往下走時是左邊)
      for (let s = r() * 3; s < L; s += 4.2 + r() * 2.6) {
        const p = [a[0] + t[0] * s, a[1] + t[1] * s], out = (2.5 + r() * 4.5) * spill, slant = (r() - 0.3) * 3;
        curve(ctx, [[p[0] - n[0] * 3, p[1] - n[1] * 3], [p[0] + n[0] * out + t[0] * slant, p[1] + n[1] * out + t[1] * slant]]);
        ctx.stroke();
      }
    }
    // 第六版:順著筆觸方向(往右上斜)的細長白縫,只在嘴袋裡面(兩端和中間都要離邊夠遠),取代以前圓圓的白洞
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = Math.max(1.6, 2.2 * (1 + (INKW - 1) * 0.25));
    const nSlit = Math.round(SWEEP.slits * Math.min(1, (x1 - x0) / 120)) - (size && size < 120 ? 2 : 0);
    for (let i = 0, tries = 0; i < nSlit && tries < 60; tries++) {
      const c = [x0 + (x1 - x0) * (0.15 + 0.7 * r()), y0 + (y1 - y0) * (0.2 + 0.65 * r())];
      const ang = -(24 + 30 * r()) * RAD, d = [Math.cos(ang), Math.sin(ang)], L = 9 + r() * 12, bw = (r() - 0.5) * 3;
      const pts = [-1, -0.5, 0, 0.5, 1].map((u) => [c[0] + d[0] * L * u / 2 - d[1] * bw * (1 - u * u), c[1] + d[1] * L * u / 2 + d[0] * bw * (1 - u * u)]);
      const pad = (p) => [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].every(([u, v]) => inPoly(poly, [p[0] + u, p[1] + v]));
      if (!pts.every(pad)) continue;
      curve(ctx, pts); ctx.stroke();
      i++;
    }
    ctx.restore();
  }
  /* 一束掃筆:回傳一串點(一筆畫完) */
  function bundle(poly, r, c, wid, isOver) {
    const S = SWEEP, pick = (a) => a[0] + (a[1] - a[0]) * r();
    // 方向在 20°~60° 之間,稍微偏平一點(第三版調得比較平均,整片看起來是斜斜往右上塗)
    const ang = -(S.ang[0] + (S.ang[1] - S.ang[0]) * Math.pow(r(), 1.05)) * RAD, d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]];
    const L = wid * pick(S.len), bowK = pick(S.bow) * (isOver ? -1 : 1);
    const m = 2 + Math.floor(r() * 1.5), sp = 3.2 + r() * 1.4, sc = (r() - 0.5) * L * 0.3;
    const pts = [];
    for (let i = 0; i < m; i++) {
      const off = (i - (m - 1) / 2) * sp + (r() - 0.5) * 0.8;
      const o = [c[0] + n[0] * off, c[1] + n[1] * off];
      const ch = chord(poly, o, d);
      if (!ch) continue;
      const [lo, hi, sLo, sHi] = ch;
      const s0 = Math.max(lo - sLo * (0.2 + r()), sc - L / 2 + (r() - 0.5) * 5);
      const s1 = Math.min(hi + sHi * (0.2 + r()), sc + L / 2 + (r() - 0.5) * 5);
      if (s1 - s0 < 3) continue;
      const bow = bowK * (s1 - s0) * (0.7 + 0.6 * r());   // 同一束裡每筆彎得不一樣,中間才會夾出細細的白縫
      const one = [0, 0.25, 0.5, 0.75, 1].map((u, k) => {
        const s = s0 + (s1 - s0) * u, flat = [o[0] + d[0] * s, o[1] + d[1] * s];
        if (k === 0 || k === 4) return flat;
        const b = bow * Math.sin(Math.PI * u), q = [flat[0] + n[0] * b, flat[1] + n[1] * b];
        return inPoly(poly, q) ? q : flat;
      });
      if (i % 2) one.reverse();
      pts.push.apply(pts, one);
      pts.push(one[4]);                          // 折返的地方重複一點:轉角是尖的(像蠟筆折回來),不會繞成波浪
    }
    return pts.length >= 2 ? pts : null;
  }
  /* 從 o 沿著 d 方向的直線跟嘴袋外框的交點:最前、最後兩個交點的位置,和那兩點那一邊可以塗出去多少 */
  function chord(poly, o, d) {
    let lo = Infinity, hi = -Infinity, sLo = 0, sHi = 0;
    for (let i = 0; i < poly.length; i++) {
      const A = poly[i], B = poly[(i + 1) % poly.length];
      const ex = B[0] - A[0], ey = B[1] - A[1], den = d[0] * ey - d[1] * ex;
      if (Math.abs(den) < 1e-9) continue;
      const ax = A[0] - o[0], ay = A[1] - o[1];
      const s = (ax * ey - ay * ex) / den, u = (ax * d[1] - ay * d[0]) / den;
      if (u < 0 || u > 1) continue;
      const sp = A[2] + (B[2] - A[2]) * u;
      if (s < lo) { lo = s; sLo = sp; }
      if (s > hi) { hi = s; sHi = sp; }
    }
    return lo < hi ? [lo, hi, sLo, sHi] : null;
  }
  function inPoly(poly, [x, y]) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }

  /* f.wingAt:翅膀整隻再挪多少 [x, y](第六版開心騰空時往外上方張開用);f.fan:羽毛扇形散開幾度(第七版) */
  function wing(ctx, r, f) {
    const a = (f.wing || 0) * RAD, [mx, my] = f.wingAt || [0, 0];
    const pts = (f.fan ? wingPts(f.fan) : WING).map(([x, y]) => { const v = rot([x - WING_PIVOT[0], y - WING_PIVOT[1]], a); return [WING_PIVOT[0] + v[0] + mx, WING_PIVOT[1] + v[1] + my]; });
    ctx.fillStyle = WHITE;
    fillPoly(ctx, pts);                      // 先塗白:羽毛伸出身體的地方蓋住後面的外框
    ctx.strokeStyle = INK;
    line(ctx, spline(pts, 6), r, 3.5, 0.8, true);
  }

  /* 呆毛:tuft 是往右(往後)倒的角度,越靠尖端彎越多;th 是身體轉的角度(第五版,呆毛跟著頭一起轉)。
     回傳呆毛尖在畫面上的位置(不用亂數) */
  /* 第六版:f.tuftRigid 時整撮一起轉(兩瓣的形狀不變,睡覺往一側倒用);96 以下呆毛放大 1.3 倍、線細一點(96 時 0.78 倍、64 以下 0.6 倍),兩瓣裡面留得出白 */
  function tuft(ctx, r, f, th) {
    const base = XF(TUFT_BASE), bend = (f.tuft || 0) * RAD, K = TUFT_K * (SMALL ? 1.3 : 1);
    const map = (pts) => pts.map(([x0, y0]) => {
      const x = x0 * K, y = y0 * K, far = Math.min(1, Math.hypot(x0, y0) * TUFT_K / 29);
      const v = rot([x, y], TUFT_TILT * RAD + (f.tuftRigid ? bend : bend * (0.3 + 0.7 * far)) + (th || 0));
      return [base[0] + v[0], base[1] + v[1]];
    });
    const saved = XF, wk = TINY ? 0.6 : SMALL ? 0.78 : 1;
    XF = ID;
    const a = spline(map(TUFT1), 7), b = spline(map(TUFT2), 6);   // 點取疏一點,圈圈才圓、不會抖出稜角
    ctx.fillStyle = WHITE;
    fillPoly(ctx, a); fillPoly(ctx, b);      // 圈圈裡面也是白的
    ctx.strokeStyle = INK;
    line(ctx, extend(a, 3 + r() * 2, 0), r, 3.5 * wk, 0.9, true);   // 呆毛根部多畫進頭裡一點
    line(ctx, b, r, 3.3 * wk, 0.8, true);
    XF = saved;
    return map([[14.5, -42.5]])[0];
  }

  /* 臉:open 張眼、blink 閉眼(眉毛下一道彎線)。look 是眼珠往右挪多少(負的往左,看書時用)。
     第六版:眼睛改成實心的直立橢圓(比第四版的半圓大約 15%),跟眉毛之間留一條縫;96 以下改畫簡化的臉(smallFace) */
  const PUPIL = [5, 6.9];                            // 眼珠的半寬、半高
  const EYE_GAP = 1.8;                               // 眉毛下緣到眼珠上緣的縫
  /* 眉毛下緣在 x 這一點的高度(待機的眉毛) */
  function browUnder(i, x, bw, lift) {
    const [[x0, y0], [x1, y1]] = BROWS[i], slope = (y1 - y0) / (x1 - x0);
    return y0 + slope * (x - x0) + (bw / 2) / Math.cos(Math.atan(slope)) - (lift || 0);
  }
  function pupil(ctx, r, c, k, kx) {
    const pts = [];
    for (let a = 0; a < 360; a += 30) {
      const rr = 0.97 + r() * 0.06;
      pts.push([c[0] + Math.cos(a * RAD) * PUPIL[0] * k * (kx || 1) * rr, c[1] + Math.sin(a * RAD) * PUPIL[1] * k * rr]);
    }
    fillPoly(ctx, spline(pts.concat([pts[0]]), 2));
  }
  /* look 有給時(看書)改畫往下看的眼睛(readEye,第七版);frown 皺眉:眉頭往下壓多少(眉尾抬一半),眼睛跟著往下讓 */
  function face(ctx, r, kind, look, frown) {
    if (SMALL) { smallFace(ctx, r, kind); return; }
    if (kind !== 'open' && kind !== 'blink') { moodFace(ctx, r, kind); return; }   // 第五版起的表情;待機不會走到
    const k = 1 + (INKW - 1) * 0.5;                   // 眼睛放大倍數(150 以上不放大)
    const bw = 6 * PEN_W * (1 + (INKW - 1) * 0.6), fr = frown || 0;
    ctx.fillStyle = INK;
    EYES.forEach((ex, i) => {
      const lid = browUnder(i, ex, bw);
      if (kind === 'blink') {
        const [[x0, y0], [x1, y1]] = BROWS[i], slope = (y1 - y0) / (x1 - x0), b = lid + 3;
        line(ctx, [[ex - 6 * k, b - 6 * k * slope], [ex, b + 3.5 * k], [ex + 6 * k, b + 6 * k * slope]], r, 3.2, 0.4);
        return;
      }
      if (look !== undefined) { readEye(ctx, r, ex, i, lid, look, fr, k); return; }
      pupil(ctx, r, [ex + (r() - 0.5) * 0.4, lid + EYE_GAP + PUPIL[1] * k + (r() - 0.5) * 0.3], k);
    });
    BROWS.forEach(([a, b], i) => {                            // 眉毛:內側粗、眉尾細一點
      const outer = i ? b : a, inner = i ? a : b;
      taper(ctx, r, [inner[0], inner[1] + fr], [outer[0], outer[1] - fr * 0.5], bw, bw * 0.72);
    });
  }
  /* 第七版:看書的眼睛(畫法同小雞的看書):眉毛下面隔一段白,一條往下垂的眼皮橫線,眼皮下面掛著半個眼珠(上緣切平、下面圓),
     整個眼睛比待機低約三成、稍微往書(兩眼中間下面)靠;眼珠和眼皮跟著 look 左右掃(眼皮挪得少一點)。
     i:0 左眼、1 右眼;lid:待機眉毛下緣的高度;fr:皺眉時整個再往下讓一點 */
  function readEye(ctx, r, ex, i, lid, look, fr, k) {
    const s = i ? -1 : 1;                              // 往臉中間(書那邊)的方向
    const y = lid + 8.5 + fr * 0.4, x = ex + s * 1.2 + look;
    const half = [];
    for (let a = 0; a <= 180; a += 20) half.push([x + Math.cos(a * RAD) * 5.6 * k, y + 0.6 + Math.sin(a * RAD) * 8 * k]);
    fillPoly(ctx, half);
    const lx = ex + s * 1.2 + look * 0.55;            // 眼皮:外側高一點點(跟著眉毛的方向),稍微往下彎
    line(ctx, [[lx - 8.5 * k, y - 0.9 * s], [lx, y + 0.5], [lx + 8.5 * k, y + 0.9 * s]], r, 3.6, 0.4);
  }
  /* 96 以下的臉:每隻眼睛的眉毛和眼珠合成一筆粗斜線,外側高、往臉中間壓低(兩筆合起來是 V,臭臉);
     線寬換算成螢幕上至少 2 px、純黑。表情只改這一筆的彎法,斜度都留著 */
  const SMALL_EYES = [[[125, 78], [149, 93]], [[184, 78], [159, 93]]];   // [外側, 內側]
  function smallFace(ctx, r, kind) {
    const name = kind.split(':')[0];
    const W = Math.max(2.8 * 300 / SIZE, 6 * PEN_W * INKW * 0.6);   // 邏輯單位;畫出來約 2.8 px(至少 2 px)
    const fat = (pts, w) => {
      const p = pts.map(([x, y]) => XF([x + (r() - 0.5) * 0.6, y + (r() - 0.5) * 0.6]));
      ctx.lineWidth = w; curve(ctx, p); ctx.stroke();
    };
    ctx.strokeStyle = INK; ctx.fillStyle = INK;
    SMALL_EYES.forEach(([o, n], i) => {
      const m = [(o[0] + n[0]) / 2, (o[1] + n[1]) / 2], s = i ? -1 : 1;
      if (name === 'happy' || name === 'happysquash') fat([o, [m[0], m[1] - 5], [n[0], n[1] - 2]], W);          // 往上拱的斜弧
      else if (name === 'closed') fat([[o[0], o[1] + 3], [m[0] + s * 2, m[1] + 5], [n[0], n[1] + 1]], W * 0.9); // 往下垂的斜弧
      else if (name === 'squeeze') fat([[n[0] - s * 14, n[1] - 9], [n[0] - s * 2, n[1] - 3], [n[0] - s * 14, n[1] + 3]], W);
      else if (name === 'meh') fat([[o[0], o[1] + 7], [n[0], n[1] + 1]], W * 0.9);
      else if (name === 'sideeye') fat(i ? [[o[0], o[1] - 4], [n[0], n[1] - 3]] : [[o[0], o[1] + 6], [n[0], n[1] + 1]], W);
      else if (name === 'blink') fat([[o[0], o[1] + 4], [n[0], n[1] + 2]], W * 0.9);
      else if (name === 'dream' || name === 'dreamblink') {
        // 第八版:發呆往上看。斜線放平一點、整筆往上提,下面掛一顆圓眼珠(靠左上,往上看);眨眼時眼珠換成一小橫
        const a = [o[0], o[1] - 5], b = [n[0], n[1] - 10];
        const m = [(a[0] + b[0]) / 2 - 2.5, (a[1] + b[1]) / 2 + W * 0.5 + (TINY ? 5 : 6.5)];
        fat([a, b], W);
        if (name === 'dreamblink') fat([[m[0] - 5, m[1]], [m[0] + 5, m[1] + 1]], W * 0.7);
        else { const c = XF(m); ctx.beginPath(); ctx.arc(c[0], c[1], Math.max(TINY ? 6 : 5.5, W * 0.55), 0, Math.PI * 2); ctx.fill(); }
      }
      else if (name === 'look' || name === 'lookfrown') {
        // 第七版:看書。斜線放平一點、整筆往上提(眼皮壓著),中間下面掛著半個眼珠(往下看),眼珠跟著 look 左右掃;
        // 眼珠的下緣離嘴的上緣留一點白,52 px 也不黏在一起
        // 96 左右(線還不算太粗):眉毛跟眼睛分開畫,眉毛提高、下面隔一條白縫掛著上緣切平的半個眼珠;
        // 64 以下(線太粗、擺不下兩樣):眉毛和眼皮合成一筆,中間下面掛著半個眼珠
        const lk = (+kind.split(':')[1] || 0) * 0.5, fr = name === 'lookfrown' ? 1.5 : 0;
        const a = TINY ? [o[0] + lk * 0.5, o[1] - 3 - fr] : [o[0] + 2, o[1] - 8 - fr];
        const b = TINY ? [n[0] + lk * 0.5, n[1] - 6 + fr] : [n[0] - 2, n[1] - 14 + fr];
        fat([a, b], W);
        const c = TINY ? XF([(a[0] + b[0]) / 2 + lk * 0.7 + s * 2.5, (a[1] + b[1]) / 2]) : XF([(o[0] + n[0]) / 2 + lk + s * 2, 89 + fr * 0.5]);
        const rx = Math.max(6.5, W * 0.55), dy = TINY ? W * 0.5 + 6.5 : Math.max(7.5, W * 0.7);
        const half = [];
        for (let t = 0; t <= 180; t += 30) half.push([c[0] + Math.cos(t * RAD) * rx, c[1] + Math.sin(t * RAD) * dy]);
        ctx.beginPath(); half.forEach(([x, y], q) => (q ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
      } else fat([o, n], W);
    });
  }
  /* 第五版起的表情。眉毛的位置用待機的眉毛當底,內側、外側各往上抬多少(負的往下壓):
     [左眉 [內, 外], 右眉 [內, 外]]。內側抬高 = 眉毛鬆開;內側壓低、外側抬高 = 皺眉 */
  const MOODS = {
    happy: [[7, 3], [7, 3]],          // 開心:眉毛鬆開、只剩一點點 V(還是那張嘴硬的臉)
    happysquash: [[6, 3], [6, 3]],    // 落地壓扁時的開心
    squeeze: [[-1, 3], [-1, 3]],      // > <:眉頭皺緊
    meh: [[4, -2], [4, -2]],          // 嘆氣:眉毛拉平
    closed: [[6, 1], [6, 1]],         // 睡覺:眉毛放鬆
    sideeye: [[1, -2], [8, 12]],      // 斜眼瞄你:左眉壓平、右眉挑高
    dream: [[8, 3], [8, 3]],      // 第八版:發呆,眉毛整條抬高、V 鬆一點(還是那張臭臉)
    dreamblink: [[8, 3], [8, 3]],
  };
  const EYE_Y = 90;                   // 表情的眼睛中心高度(第六版:眼睛跟眉毛之間多了縫,往下 3)
  /* kind:happy 開心的弧線 ∩、happysquash 壓扁的開心弧線(落地)、squeeze > <、meh 眼皮垂成兩條橫線、
     closed 睡著(往下彎的弧 ∪)、sideeye 斜眼:上眼皮壓低,眼珠整個推到右邊(往外瞄) */
  function moodFace(ctx, r, kind) {
    const name = kind.split(':')[0];
    const k = 1 + (INKW - 1) * 0.5;
    const bw = 6 * PEN_W * (1 + (INKW - 1) * 0.6);
    const E = EYE_Y + (name === 'squeeze' ? 1 : 0);
    ctx.fillStyle = INK;
    EYES.forEach((ex, i) => {
      const s = i ? -1 : 1;                                   // 往臉中間的方向
      const P = (pts) => pts.map(([u, v]) => [ex + u * k, E + v * k]);
      if (name === 'happy') line(ctx, P([[-6.5, 3], [-2.5, -3], [2.5, -3], [6.5, 3]]), r, 3.6, 0.4);
      else if (name === 'happysquash') line(ctx, P([[-8, 2.5], [-3, -0.8], [3, -0.8], [8, 2.5]]), r, 3.9, 0.4);
      else if (name === 'squeeze') line(ctx, P([[-s * 5, -5], [s * 4.5, 0], [-s * 5, 5]]), r, 3.6, 0.4);
      else if (name === 'meh') line(ctx, P([[-7, 0], [0, 1.5], [7, 0]]), r, 3.8, 0.4);
      else if (name === 'closed') line(ctx, P([[-6.5, -1.5], [-2.5, 3], [2.5, 3], [6.5, -1.5]]), r, 3.6, 0.4);
      else if (name === 'dream') pupil(ctx, r, [ex - 1.4 * k, E - 1.6 * k], k * 0.92);   // 第八版:發呆往上看,眼珠往上靠、稍微往左(書那邊)
      else if (name === 'dreamblink') line(ctx, P([[-6, -0.5], [-2, 2], [2, 2], [6, -0.5]]), r, 3.4, 0.4);
      else if (name === 'sideeye') {
        // 上眼皮壓得很低(一條往外稍微翹的平線),眼珠只露出下半個,整個推到眼皮的右端
        const lid = 1.5, cx = 4.6, half = [];
        for (let a = 0; a <= 180; a += 20) half.push([cx + Math.cos(a * RAD) * 4.6, lid + Math.sin(a * RAD) * 5.4]);
        fillPoly(ctx, P(half));
        line(ctx, P([[-8.5, lid + 0.6], [0, lid + 0.2], [9, lid - 0.8]]), r, 4, 0.4);
      }
    });
    (MOODS[name] || MOODS.happy).forEach(([dIn, dOut], i) => {
      const [a, b] = BROWS[i], inner0 = i ? a : b, outer0 = i ? b : a;
      const inner = [inner0[0], inner0[1] - dIn], outer = [outer0[0], outer0[1] - dOut];
      taper(ctx, r, inner, outer, bw, bw * 0.72);
    });
  }
  /* 一筆由粗變細的短線(眉毛用):從 a(粗 w0)畫到 b(細 w1),分幾小段換筆粗,圓頭接起來看不出接縫 */
  function taper(ctx, r, a, b, w0, w1) {
    const j = 0.4 * JIT, n = 5;
    const p = [0, 0.5, 1].map((u) => [a[0] + (b[0] - a[0]) * u + (r() - 0.5) * 2 * j, a[1] + (b[1] - a[1]) * u + (r() - 0.5) * 2 * j]);
    const at = (u) => (u < 0.5 ? [p[0][0] + (p[1][0] - p[0][0]) * u * 2, p[0][1] + (p[1][1] - p[0][1]) * u * 2]
      : [p[1][0] + (p[2][0] - p[1][0]) * (u - 0.5) * 2, p[1][1] + (p[2][1] - p[1][1]) * (u - 0.5) * 2]);
    for (let s = 0; s < n; s++) {
      const q0 = XF(at(s / n)), q1 = XF(at((s + 1) / n));
      ctx.lineWidth = w0 + (w1 - w0) * (s + 0.5) / n;
      ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke();
    }
  }

  /* 腳:髖跟著身體,腳掌貼地,三根腳趾扇形散開(往前稍微朝上、往後、往前下)。
     第五版:mode 'jump' 騰空(腳跟著身體懸著、腳趾往下垂);'sit' 坐著(腿藏在肚子下面,只露出腳趾)。
     第六版:腿和腳趾的線粗約 20%;96 以下腳趾只剩一筆(往前、往後) */
  const LEG_W = 4.3, TOE_W = 4.1, TOE2_W = 3.6;
  function legs(ctx, r, affine, mode, dx) {
    // dx:整隻往右挪時腳掌也跟著挪
    const mv = (p) => (dx ? [p[0] + dx, p[1]] : p);
    LEGS.map((g) => g.map((p, i) => (i ? mv(p) : p))).forEach(([hip, foot, out, inn, down]) => {
      const toes = (F) => {
        const T = (p) => [F[0] + p[0] - foot[0], F[1] + p[1] - foot[1]];
        if (SMALL) { line(ctx, [T(out), F, T(inn)], r, TOE_W, 0.5); return; }
        line(ctx, [T(out), F, T(inn)], r, TOE_W, 0.8);
        line(ctx, [F, T(down)], r, TOE2_W, 0.6);
      };
      if (mode === 'jump') {
        const h = affine(hip), F = [h[0] + 1, h[1] + 14];
        line(ctx, [h, F], r, LEG_W, 0.8);
        if (SMALL) { line(ctx, [[F[0] - 10, F[1] + 5], F, [F[0] + 7, F[1] + 4]], r, TOE_W, 0.5); return; }
        line(ctx, [[F[0] - 13, F[1] + 6], F, [F[0] + 9, F[1] + 5]], r, TOE_W, 0.6);
        line(ctx, [F, [F[0] - 4, F[1] + 9]], r, TOE2_W, 0.5);
        return;
      }
      if (mode === 'sit') {
        const F = [affine(hip)[0], foot[1]];
        if (!SMALL) line(ctx, [[F[0] + 1, F[1] - 12], F], r, LEG_W, 0.6);   // 上端藏在肚子後面(身體塗白時蓋掉)
        toes(F);
        return;
      }
      line(ctx, extend([affine(hip), foot], 0, SMALL ? 0 : 2 + r() * 2), r, LEG_W, 0.8);
      toes(foot);
    });
  }

  /* ---------- 第六版:看書 ----------
     四分之三正面站著(頭往左轉一點),兩隻翅膀在胸前捧著一本攤開的書。
     - 臉照待機:V 字怒眉、實心眼珠(往下看書);長長的上嘴從兩眼中間往左下斜出去,尖端伸出身體外;
       嘴袋從嘴的下緣垂下來,是一大塊半月形,最低點跟書頂之間一直留著白縫。黃色只在嘴袋。
     - 書只用墨線:白頁、書背、每頁幾行字,封面只描邊。書在身體前面,翅膀在書的外側捏住兩個角;
       翅膀先塗白、再描線,書線在翅膀那裡自然斷開,兩條線不交叉。
     - 只動三樣:眼珠左右掃(f.look)、右頁翻到左頁(f.page 1 翹起、2 立在書背上、3 落到左邊)、身體很小的呼吸(f.br 0~1);
       f.frown 皺眉一下。嘴、嘴袋、書、翅膀、腳整圈都不動。 */
  /* 把折線每段切成約 seg 長的小段;line() 會讓每個點各抖一點,書的線才跟身體外框一樣不平順 */
  function wobble(pts, seg) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / seg));
      for (let j = 1; j <= n; j++) out.push([x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n]);
    }
    return out;
  }
  const RB = { cx: 160, cy: 148, rx: 84, ry: 86 };            // 正面的身體:一顆圓球(下半稍微飽滿)
  const RFACE = [6, 6];                                         // 臉(眉毛、眼睛)從待機的位置搬多少
  const RBEAK = {
    top: [[155, 110], [118, 117.5], [80, 125.5], [42, 133]],    // 上嘴的上緣:嘴根(兩眼中間下面)→ 嘴尖(往左稍微朝下)
    low: [[39, 134.5], [85, 131.6], [131, 128], [177, 124]],   // 嘴的下緣:嘴尖 → 右端(右眼正下方);上嘴在嘴根那邊比較厚
  };
  /* 嘴袋的碗:從嘴的下緣右端往下,繞過圓圓的碗底(最低點約 178),左邊幾乎直直地爬回嘴的下緣(停在嘴尖後面一點,像待機的碗) */
  const RBOWL = [[174, 127], [176.5, 139], [173, 151], [164, 163.5], [149, 172.5], [129, 177.5], [107, 178], [86, 172.5],
    [70, 163], [59.5, 151], [54.5, 140.5], [53.5, 134]];
  const RBOOK = { c: [160, 214], s: 1.08, tilt: -3 };           // 書的中心、放大、斜幾度(左邊稍微抬高)
  const RLEGS = [128.7, 186];                                  // 第七版:腳的位置跟待機一模一樣,切過來時腳不會跳
  const RWINGS = [[86, 184, 47, false], [234, 184, -47, true]]; // 肩膀的位置、轉幾度、要不要左右翻
  /* 圓球上的點:a 是角度(0 = 右、90 = 下) */
  function ballPts(B, a0, a1, step) {
    const out = [];
    for (let a = a0; a <= a1 + 0.01; a += step) {
      const c = Math.cos(a * RAD), s = Math.sin(a * RAD);
      out.push([B.cx + B.rx * Math.sign(c) * Math.pow(Math.abs(c), 0.92), B.cy + B.ry * (s > 0 ? Math.pow(s, 0.8) : s)]);
    }
    return out;
  }
  function readBody(ctx, r, f) {
    const k = (f.br || 0) * 0.014, B = { cx: RB.cx, rx: RB.rx * (1 + k * 0.4), ry: RB.ry * (1 + k), cy: RB.cy - RB.ry * k };   // 呼吸:底部不動,往上鼓
    ctx.fillStyle = WHITE;
    fillPoly(ctx, ballPts(B, 0, 356, 4));
    ctx.strokeStyle = INK;
    line(ctx, spline(ballPts(B, 100, 466, 9), 8), r, 4.4, 1.0, true);           // 一筆繞一圈,接頭多畫一點
    if (!TINY) {                                                                // 頭頂多描一次(偏上一點)
      const top = ballPts(B, 222 + r() * 10, 310 - r() * 10, 6), n = top.length - 1;
      line(ctx, top.map(([x, y], i) => { const w = 0.3 + 0.7 * Math.sin(Math.PI * i / n); return [x + 0.8 * w, y - 2.8 * w]; }), r, 2.8, 0.9, true);
    }
    return B;
  }
  function readBeak(ctx, r, size) {
    // 嘴袋:先塗白(伸出身體外的那一塊才蓋得住後面),再塗黃;下緣幾乎不塗出去(書頂那邊要留白縫),左邊塗出去多一點
    const area = RBEAK.low.slice().reverse().map(([x, y]) => [x, y, 0.3])
      .concat(RBOWL.map(([x, y], i) => [x, y, i < 3 ? 0 : i < 8 ? 0.6 : 5]));
    ctx.fillStyle = WHITE;
    fillPoly(ctx, area);
    pouchFill(ctx, r, size, area, 11.5, RBOWL.slice(7).reverse());   // 毛邊在碗的左下
    ctx.strokeStyle = INK;
    line(ctx, extend(spline(RBOWL, 7), 0, 2), r, 4.1, 0.9, true);              // 碗:一筆從右上繞到嘴尖下面
    ctx.fillStyle = WHITE;
    fillPoly(ctx, RBEAK.top.concat(RBEAK.low));                                 // 上嘴塗白
    line(ctx, extend(spline(RBEAK.top, 8), 2.5, 2.5), r, 4.4, 1.0, true);      // 上嘴的上緣(嘴尖多畫出去一點,跟下緣交叉)
    line(ctx, extend(spline(RBEAK.low, 10), 0, 1.5), r, 4.6, 0.7, true);       // 嘴的下緣
  }
  /* 攤開的書(墨線,不塗色)。page:1 右頁上角翹起來、2 立在書背上(只比書頂高一點點)、3 落到左邊;
     每頁的字:很小時 2 行(線加粗)、中等 3 行、大的 4 行 */
  const RPAGES = {
    1: [[0, -11], [12, -16], [24, -20.5], [34, -23], [41, -22], [45, -8], [49, 9], [36, 11], [24, 12], [10, 14], [0, 18]],
    2: [[0, -11], [4, -17], [9, -23], [14, -26], [18, -23], [17, -9], [13, 4], [6, 12], [0, 18]],
    3: [[0, -11], [-12, -16], [-26, -19.5], [-39, -21.5], [-45, -20], [-46, -6], [-45, 7], [-30, 11], [-14, 13.5], [0, 18]],
  };
  function readBook(ctx, r, page) {
    const P = RBOOK, w = 52;
    const at = (pts) => pts.map(([u, v]) => { const q = rot([u * P.s, v * P.s], P.tilt * RAD); return [P.c[0] + q[0], P.c[1] + q[1]]; });
    const ink = (pts, wd, j) => line(ctx, wobble(at(pts), 9), r, wd, j === undefined ? 0.8 : j);
    const M = (pts) => pts.map(([u, v]) => [-u, v]).reverse();
    const pageL = [[0, -11], [-10, -17], [-26, -19], [-w + 12, -18], [-w + 1, -14], [-w + 1, 9], [-w + 14, 11], [-26, 12], [-10, 14], [0, 18]];
    const cover = [[-w - 4, -11], [-w - 4, 15], [-26, 19], [0, 25], [26, 19], [w + 4, 15], [w + 4, -11]];
    ctx.fillStyle = WHITE;
    fillPoly(ctx, at(cover.concat([[w - 10, -17], [0, -11], [-w + 10, -17]])));
    fillPoly(ctx, at(pageL.concat(M(pageL))));
    ctx.strokeStyle = INK;
    ink(cover, 3.4, 0.9);                                                                  // 封面(只描邊)
    if (!TINY) ink([[-w + 1, 13], [-26, 16], [-10, 18.5], [0, 22], [10, 18.5], [26, 16], [w - 1, 13]], 2, 0.6);   // 書頁的厚度
    ink(pageL.slice(0, 6).reverse(), 3.2);                                                 // 左頁上緣和外側
    ink(M(pageL).slice(4), 3.2);                                                           // 右頁
    if (!TINY) ink([[-w + 1, 9], [-26, 12], [-10, 14], [0, 18], [10, 14], [26, 12], [w - 1, 9]], 2.6);   // 書頁底
    line(ctx, extend(at([[0, -11], [0.8, 3], [0, 23]]), 1, 0), r, TINY ? 5.8 : 4.2, 0.6);   // 書背加粗(第七版:很小時再粗一點,兩頁的 V 才清楚)
    // 第七版:很小時每頁 2 行、行距拉開、兩頭多留白,不會糊成一條灰色
    const rows = TINY ? [-10, 2] : SMALL ? [-9, -3, 3] : [-10.5, -5, 0.5, 6];
    const tw = TINY ? 2.6 : 1.9;
    const text = (s, v, a, b) => { const d = v < -5 ? -1.2 : 0; line(ctx, at([[a, v + d], [(a * 2 + b) / 3, v - 1 + d * 0.5], [(a + b * 2) / 3, v], [b, v - 0.8]]), r, tw, 0.5); };
    rows.forEach((v) => [-1, 1].forEach((s) => {
      if ((page === 1 && s > 0) || (page === 3 && s < 0)) return;                          // 被翻起來的那頁蓋住的字不畫
      text(s, v, s * (TINY ? 12 : 9), s * (w - (TINY ? 15 : 10)));
    }));
    if (page) {
      const pg = RPAGES[page];
      ctx.fillStyle = WHITE;
      fillPoly(ctx, at(pg));
      ink(pg, 2.8);
      if (page === 1) rows.slice(0, TINY ? 1 : 2).forEach((v) => text(1, v - 2, 9, 36));   // 翹起來那頁上也有字,看得出是書頁
      if (page === 3) rows.slice(0, TINY ? 1 : 2).forEach((v) => text(-1, v - 1, -9, -38));
    }
  }
  /* 正面的翅膀:同一隻三瓣羽毛的翅膀(mirror 左右翻),以 at 為肩膀轉 deg 度、縮成 0.78 倍;
     整片在身體外面,外緣也要描。先塗白,書線在這裡斷開 */
  function readWing(ctx, r, [ax, ay, deg, mirror]) {
    const th = deg * RAD, k = 0.78;
    const pts = WING.map(([x, y]) => {
      const v = rot([(mirror ? -1 : 1) * (x - WING_PIVOT[0]) * k, (y - WING_PIVOT[1]) * k], th);
      return [ax + v[0], ay + v[1]];
    });
    ctx.fillStyle = WHITE;
    fillPoly(ctx, pts);
    ctx.strokeStyle = INK;
    line(ctx, spline(pts.concat([pts[0]]), 5), r, 3.4, 0.7, true);
  }
  function readLegs(ctx, r) {
    RLEGS.forEach((x) => {
      const F = [x, GROUND], T = TOES.map(([u, v]) => [x + u, GROUND + v]);
      line(ctx, extend([[x, 226], F], 0, SMALL ? 0 : 2), r, LEG_W, 0.8);
      line(ctx, [T[0], F, T[1]], r, TOE_W, SMALL ? 0.5 : 0.8);
      if (!SMALL) line(ctx, [F, T[2]], r, TOE2_W, 0.6);
    });
  }
  function drawRead(ctx, r, f, size) {
    readLegs(ctx, r);                                         // 腳先畫,上端被身體和書蓋住
    const B = readBody(ctx, r, f);
    XF = ([x, y]) => [x - TUFT_BASE[0] + RB.cx + 6, y - TUFT_BASE[1] + B.cy - B.ry + 1.5];
    tuft(ctx, r, { tuft: 6 }, 0);
    XF = ID;
    readBeak(ctx, r, size);
    const nod = f.nod || 0;                                   // 第七版:點頭時臉(眉毛、眼睛)往下點一點,嘴和嘴袋不動
    XF = ([x, y]) => [x + RFACE[0], y + RFACE[1] + nod];
    face(ctx, r, SMALL ? (f.frown ? 'lookfrown:' : 'look:') + f.look : 'open', f.look, f.frown);
    XF = ID;
    readBook(ctx, r, f.page || 0);
    RWINGS.forEach((g) => readWing(ctx, r, g));
  }

  /* ---------- 第八版:白日夢(daydream) ----------
     整隻趴在地上:本體還是同一顆球(外框、嘴袋、翅膀、呆毛、臉都照待機的畫法,長相一筆沒改),
     整隻壓扁、屁股往後拉長,肚子貼著地面線;頭往上抬(嘴往左上翹),眉毛鬆開抬高、眼珠往上看(發呆);
     翅膀往上收一點,兩隻腳往後伸出屁股、腳底朝天(三根腳趾往右上攤開),腳趾輪流翹一下。
     上方飄著三本小書(大小不一、高低錯開、微微傾斜),各自慢慢上下飄;頭上兩個小圈往書那邊冒(想的泡泡)。
     書只用墨線、白頁和嘴袋那支黃色蠟筆,全身照樣不出現藍色。 */
  /* 身體:先在身體座標壓扁(sq)、屁股那一半往後拉長(sx、back),再以 LIE.pivot 為軸把頭往上抬:
     越上面轉越多(頭整個轉 tilt 度,肚子只轉 tiltBody 度),頭還是一顆圓頂,嘴袋跟著往下垂;
     每格重算整隻要往下放多少,讓最低點剛好碰到地面線(呼吸時肚子不離地,只有背往上鼓) */
  const LIE = { pivot: [180, 200], y0: 125, y1: 205 };   // 抬頭:y0 以上整個轉 tilt 度,y1 以下只轉 tiltBody 度,中間慢慢過去
  function lieXF(f) {
    const th = (f.tilt || 0) * RAD, thB = (f.tiltBody || 0) * RAD, sq = f.sq || 1, sx = f.sx || 1, back = f.back || 0, dx = f.dx || 0;
    const pw = pouchWarp((f.pouch || [0, 0])[0], (f.pouch || [0, 0])[1]);
    const [px, py] = LIE.pivot;
    const base = ([x, y]) => {
      const x1 = CX + (x - CX) * (sx + back * smooth((x - 150) / 100)), y1 = BOT + (y - BOT) * sq;   // 先壓扁、屁股往後拉長
      const a = thB + (th - thB) * smooth((LIE.y1 - y1) / (LIE.y1 - LIE.y0));                         // 再把頭往上抬(越上面轉越多)
      const v = rot([x1 - px, y1 - py], a);
      return [px + v[0], py + v[1]];
    };
    let low = -Infinity;
    OUTLINE.forEach((p) => { low = Math.max(low, base(p)[1]); });
    const dy = GROUND - 0.5 - low;
    const affine = (p) => { const q = base(p); return [q[0] + dx, q[1] + dy]; };
    return { body: (p) => affine(pw(p)), affine, th };
  }
  /* 腳(趴著):往後伸出屁股,只露出一小段腿和腳掌。腿貼著地往後(上端藏在屁股裡),腳踝在屁股後面,
     三根腳趾往右上攤開(腳底朝天);kick 是兩隻腳的腳趾各往上翹幾度(輪流動一下)。很小時只剩兩根腳趾 */
  const LIE_FEET = [[260, 2.5], [274, 5]];            // 腳踝:[x(畫面座標,再加 dx), 離地多高];後面那隻高一點、靠後一點
  const LIE_TOES = [[-74, 10.5], [-40, 13], [-6, 10.5]];   // 腳趾往右上攤開:[幾度(負的往上), 多長]
  function lieLegs(ctx, r, f) {
    LIE_FEET.forEach(([x0, up], i) => {
      const A = [x0 + (f.dx || 0), GROUND - up], kick = (f.kick || [0, 0])[i];
      const T = ([deg, L]) => [A[0] + Math.cos((deg - kick) * RAD) * L, A[1] + Math.sin((deg - kick) * RAD) * L];
      line(ctx, extend([[A[0] - 26, GROUND - 9 - up * 0.5], A], 0, 1), r, LEG_W, 0.6);   // 腿往後伸,上端藏在屁股裡(身體塗白時蓋掉)
      if (SMALL) { line(ctx, [T(LIE_TOES[0]), A, T(LIE_TOES[2])], r, TOE_W, 0.5); return; }
      line(ctx, [T(LIE_TOES[0]), A, T(LIE_TOES[2])], r, TOE_W, 0.8);
      line(ctx, [A, T(LIE_TOES[1])], r, TOE2_W, 0.6);
    });
  }
  /* 飄著的書(畫面座標)。三本:[種類, 中心, 大小, 斜幾度];每格 f.books 給每本 [往上飄多少, 多轉幾度]。
     open:攤開的書(兩頁往上翹成淺淺的 V,書背在中間,每頁一兩行字);shut:闔起來的書(封面黃色蠟筆、右下露出書頁的厚度、書背一條線) */
  const DAY_BOOKS = [
    ['open', [92, 46], 1.12, -10],
    ['shut', [180, 34], 1, 14],
    ['open', [34, 74], 0.66, 12],
  ];
  function openBook(ctx, r, at, k) {
    const w = 30, ink = (pts, wd, j) => line(ctx, wobble(at(pts), 6), r, wd * k, j === undefined ? 0.7 : j);
    const pageL = [[0, -3], [-8, -8], [-19, -10], [-w + 2, -9], [-w, -7], [-w, 9], [-w + 8, 10], [-19, 10.5], [-8, 11.5], [0, 14]];
    const M = (pts) => pts.map(([u, v]) => [-u, v]).reverse();
    const cover = [[-w - 3, -5], [-w - 3, 12], [-16, 14], [0, 18], [16, 14], [w + 3, 12], [w + 3, -5]];
    ctx.fillStyle = WHITE;
    fillPoly(ctx, at(cover.concat([[w - 4, -9], [0, -3], [-w + 4, -9]])));
    fillPoly(ctx, at(pageL.concat(M(pageL))));
    ctx.strokeStyle = INK;
    ink(cover, 3.2, 0.8);
    ink(pageL.slice(0, 6).reverse(), 3);
    ink(M(pageL).slice(4), 3);
    line(ctx, extend(at([[0, -3], [0.6, 6], [0, 16]]), 1, 0), r, (TINY ? 5 : 3.8) * k, 0.5);   // 書背
    const rows = SMALL ? [-1] : [-3, 3];
    rows.forEach((v) => [-1, 1].forEach((s) => {
      const a = s * 6, b = s * (w - 7), d = v < 0 ? -0.8 : 0;
      line(ctx, at([[a, v + d], [(a * 2 + b) / 3, v - 0.8 + d * 0.5], [(a + b * 2) / 3, v], [b, v - 0.6]]), r, (SMALL ? 2.6 : 1.9) * Math.max(0.8, k), 0.4);
    }));
  }
  function shutBook(ctx, r, at, size) {
    const w = 21, h = 14, t = 5;                     // 封面半寬、半高、書頁厚度
    const cover = [[-w, -h], [w, -h], [w, h], [-w, h]];
    const block = [[w, -h], [w + t, -h + t * 0.7], [w + t, h + t * 0.7], [-w + t, h + t * 0.7], [-w, h], [w, h]];
    ctx.fillStyle = WHITE;
    fillPoly(ctx, at(block));
    fillPoly(ctx, at(cover));
    pouchFill(ctx, r, size, at(cover).map(([x, y]) => [x, y, 0.6]), 7, []);   // 封面:嘴袋那支黃色蠟筆
    ctx.strokeStyle = INK;
    line(ctx, wobble(at(cover.concat([cover[0]])), 6), r, 3.2, 0.7);
    line(ctx, wobble(at([[w, -h], [w + t, -h + t * 0.7], [w + t, h + t * 0.7], [-w + t, h + t * 0.7], [-w, h]]), 6), r, 2.8, 0.6);
    if (!TINY) line(ctx, wobble(at([[w + 1, h - 1 + t * 0.35], [-w + t * 0.5 + 1, h + t * 0.35]]), 8), r, 1.6, 0.3);   // 書頁的線
    line(ctx, at([[-w + 6, -h + 1], [-w + 6, h - 1]]), r, 2.4, 0.4);                        // 書背
  }
  function dayBooks(ctx, r, f, size) {
    const mv = f.books || [];
    DAY_BOOKS.forEach(([kind, c, k, deg], i) => {
      const [up, turn] = mv[i] || [0, 0];
      const th = (deg + turn) * RAD;
      const at = (pts) => pts.map(([u, v]) => { const q = rot([u * k, v * k], th); return [c[0] + q[0], c[1] - up + q[1]]; });
      if (kind === 'open') openBook(ctx, r, at, k); else shutBook(ctx, r, at, size);
    });
    // 想的泡泡:頭頂左上方兩個小圈,一個小一個大,往書那邊冒
    if (!TINY) [[152, 98, 3.2], [134, 83, 5]].forEach(([x, y, s]) => {
      const ring = [];
      for (let a = 0; a <= 360; a += 40) ring.push([x + Math.cos(a * RAD) * s, y + Math.sin(a * RAD) * s * 0.9]);
      line(ctx, ring, r, 2.4, 0.3);
    });
  }

  /* ---------- 第九版:坐著想事情、抬眼看書(gaze) ----------
     照站長自己在圖上改好的那張畫(座標是在那張圖上量的,第 0 格的畫布座標):
     - 一顆圓圓的球坐在地上(跟待機差不多圓,整隻縮成 0.955 倍、上下再壓一點,往右下放),長嘴朝左、嘴袋垂在前面。
     - 靠近我們的翅膀(待機那隻三瓣羽毛的翅膀,形狀不變,左右翻、轉 62 度)往前伸,羽毛尖托在下巴,像在想事情。
     - 眼睛:一條平平的粗線,線下面掛半顆眼珠(眼皮壓著、往上看);兩隻都往嘴巴那邊,右眼順著頭的弧度往右下斜、大一點。
       眨眼格只留那條線。眼睛不跟著身體縮放,只跟著臉中心平移。
     - 腳:不畫腿,兩隻腳直接接在身體底線上,三根腳趾往下張開,最後才畫(整隻看得到)。
     - 尾巴:身體右下方伸出上下兩片尖尖的羽毛(上面那片短),先畫、填白,根部被身體蓋住。
     - 書:飄在左上方的一本打開的書。照真的書的形狀算點(兩頁、中間書脊、頁面往外翹成淺淺的弧、底下一層封面、書頁有厚度),
       從前上方往下看 50 度投影到畫面上、整本轉 -8 度,不拉斜、不壓扁;線條手畫感見 gazeBook。
     - 動態(12 格、每格 1 拍、每秒 4 張):書小幅上下飄、轉一點,第 5~7 格翻一頁;身體很小的呼吸(嘴袋、呆毛跟著晃);
       翅尖在下巴邊點兩下(第 1、3 格);第 9 格眨眼。靜止格第 0 格。 */
  const GZ = {
    sq: 0.97,                          // 上下壓扁(坐低);每格再加一點呼吸
    S: 0.955, anchor: 300, dx: 26,     // 整隻縮小的倍數、縮放的 x 基準、往右搬多少
    wing: { tip: [162.5, 147], rot: 62, k: 0.95, tap: -4 },   // 翅膀:中間那片羽毛尖放在身體上的哪一點、轉幾度、大小、點下巴轉幾度
    book: { pitch: 50, roll: -8, c: [76, 64] },                // 書:往下看幾度、整本轉幾度、中心
  };
  /* 身體:以肚子底部為支點上下壓 sq,每格重算往下放多少(肚子剛好碰到地面線),再整隻以 (anchor, 地面線) 縮成 S 倍、往右搬 dx */
  function gazeXF(f) {
    const G = GZ, sq = f.sq;
    const pw = pouchWarp(f.pouch[0], f.pouch[1]);
    const base = ([x, y]) => [x, BOT + (y - BOT) * sq];
    let low = -Infinity;
    OUTLINE.forEach((p) => { low = Math.max(low, base(p)[1]); });
    const dy = GROUND - 0.5 - low, S = G.S, ax = G.anchor;
    const affine = (p) => { const q = base(p); return [ax + (q[0] + G.dx - ax) * S, GROUND + (q[1] + dy - GROUND) * S]; };
    return { body: (p) => affine(pw(p)), affine, th: 0 };
  }
  /* 腳:左腳三根從同一點張開(最左那根彎出去);右腳是一小段橫線、底下掛三根(橫線右端往下那筆算一根)。
     尾巴:上下兩片尖尖的羽毛,外框一筆。都是第 0 格的畫布座標 */
  const GZ_FEET = [
    [{ p: [[135.5, 252], [121, 254], [109.5, 260.5]] }, { p: [[135.5, 252], [127.5, 271]] }, { p: [[135.5, 252], [142.5, 265.5]] }],
    [{ p: [[173.5, 265.5], [175.5, 257.5], [179.5, 255.3], [200, 254], [200.3, 274.7]], corner: [3] }, { p: [[190, 255], [188, 269]] }],
  ];
  const GZ_TAIL = { p: [[267, 212], [273.4, 211], [286.8, 211.3], [280.3, 217.2], [279.7, 221.8], [290, 222.3], [290.3, 228.3], [279, 234.9], [254, 236.2], [249, 233.5]], corner: [2, 4, 5] };
  /* 眼睛:a→b 是那條粗線,眼珠中心在線上 t 的位置,半顆眼珠的寬 rx、高 ry(順著線的斜度) */
  const GZ_EYES = [
    { a: [149.8, 111], b: [169.4, 111.3], t: 0.55, rx: 6.2, ry: 7.4 },
    { a: [189, 118], b: [207.5, 125], t: 0.42, rx: 8.8, ry: 7.8 },
  ];
  /* 一筆有尖角的線:每個點只抖一次,corner 裡的點放兩次(轉角才是尖的);mv 整筆平移 */
  function inkPath(ctx, r, st, w, jit, mv) {
    const j = jit * JIT, out = [];
    st.p.forEach(([x, y], i) => {
      const q = [x + (mv ? mv[0] : 0) + (r() - 0.5) * 2 * j, y + (mv ? mv[1] : 0) + (r() - 0.5) * 2 * j];
      out.push(q); if ((st.corner || []).includes(i)) out.push(q);
    });
    ctx.strokeStyle = INK; ctx.lineWidth = w * PEN_W * INKW;
    curve(ctx, out); ctx.stroke();
  }
  function gazeFeet(ctx, r) {
    // 畫得很小時線變粗,腳趾尖收進畫布裡(140 以上不會碰到);120 以下再多留一個螢幕像素加抖動的量,反鋸齒的淡邊才不會碰到畫布底
    const low = H - 1.5 - 5 * PEN_W * INKW / 2 - (SIZE <= 120 ? 300 / SIZE + 0.45 * JIT : 0);
    GZ_FEET.forEach((foot) => foot.forEach((st, i) => {
      if (SMALL && foot.length === 3 && i === 1) return;          // 96 以下:左腳少畫中間那根(三根擠在一起會糊)
      if (TINY && i > 0) return;                                   // 64 以下:每隻腳只留一筆
      inkPath(ctx, r, { p: st.p.map(([x, y]) => [x, Math.min(y, low)]), corner: st.corner }, 5, 0.45);
    }));
  }
  let GZ_REF = null;   // 第 0 格時尾巴根部附近的身體外框點;每格看它移了多少,尾巴跟著移(跟著呼吸)
  function gazeShift(affine) {
    if (!GZ_REF) {
      const a0 = gazeXF(gaze[0]).affine;
      OUT_HEAD.forEach((p) => { const q = a0(p), d = Math.hypot(q[0] - 264, q[1] - 224); if (!GZ_REF || d < GZ_REF.d) GZ_REF = { p, q, d }; });
    }
    const q = affine(GZ_REF.p);
    return [q[0] - GZ_REF.q[0], q[1] - GZ_REF.q[1]];
  }
  function gazeTail(ctx, r, affine) {
    const mv = gazeShift(affine);
    if (!TINY) {
      ctx.fillStyle = WHITE;
      fillPoly(ctx, GZ_TAIL.p.map(([x, y]) => [x + mv[0], y + mv[1]]));
      inkPath(ctx, r, GZ_TAIL, 4.4, 0.4, mv);
      return;
    }
    // 64 以下線很粗:尾巴尖往左收,墨線不碰畫布右緣(多留一個螢幕像素加抖動的量)
    const right = W - 1.5 - 4.4 * PEN_W * INKW / 2 - 300 / SIZE - 0.4 * JIT;
    const p = GZ_TAIL.p.map(([x, y]) => [Math.min(x + mv[0], right), y + mv[1]]);
    ctx.fillStyle = WHITE;
    fillPoly(ctx, p);
    inkPath(ctx, r, { p, corner: GZ_TAIL.corner }, 4.4, 0.4);
  }
  /* 眼睛:先畫半顆眼珠(眨眼格不畫),再畫壓在上面的粗線。mv = 臉中心比第 0 格移了多少;bw = 線的筆粗(同待機的眉毛) */
  function flatFace(ctx, r, kind, mv, bw) {
    const grow = 1 + (INKW - 1) * 0.3;                             // 畫得小的時候眼珠放大一點
    ctx.fillStyle = INK; ctx.strokeStyle = INK;
    GZ_EYES.forEach((e) => {
      const drop = kind === 'blink' ? 1.5 : 0;
      const a = [e.a[0] + mv[0], e.a[1] + mv[1] + drop], b = [e.b[0] + mv[0], e.b[1] + mv[1] + drop];
      const th = Math.atan2(b[1] - a[1], b[0] - a[0]), co = Math.cos(th), si = Math.sin(th);
      if (kind !== 'blink') {
        const c = [a[0] + (b[0] - a[0]) * e.t, a[1] + (b[1] - a[1]) * e.t], pts = [];
        for (let q = 0; q <= 180; q += 15) {
          const rr = 0.98 + r() * 0.04, u = Math.cos(q * RAD) * e.rx * grow * rr, v = Math.sin(q * RAD) * e.ry * grow * rr;
          pts.push([c[0] + u * co - v * si, c[1] + u * si + v * co]);
        }
        fillPoly(ctx, spline(pts, 2));
      }
      taper(ctx, r, a, b, bw, bw);
    });
  }
  /* 翅膀往前:待機那隻翅膀左右翻、轉 rot 度,中間那片羽毛的尖端放在 tip(身體上的點,跟著呼吸);
     f.tap:以翅膀根部為軸再轉幾度(點下巴) */
  const WTIP = WING.reduce((a, p) => (p[0] > a[0] ? p : a));
  function gazeWing(ctx, r, f, body) {
    const G = GZ.wing, k = G.k * GZ.S, th = G.rot * RAD, T = body(G.tip);
    const map = ([x, y]) => { const v = rot([-(x - WTIP[0]) * k, (y - WTIP[1]) * k], th); return [T[0] + v[0], T[1] + v[1]]; };
    const P0 = map(WING_PIVOT), tap = f.tap * RAD;
    const pts = WING.map((p) => { const q = map(p), v = rot([q[0] - P0[0], q[1] - P0[1]], tap); return [P0[0] + v[0], P0[1] + v[1]]; });
    ctx.fillStyle = WHITE;
    fillPoly(ctx, pts);
    ctx.strokeStyle = INK;
    line(ctx, spline(pts, 6), r, 3.5, 0.8, true);
  }
  /* 一本打開的書。書的座標:x 往右(書脊 x = 0,一頁寬 W)、y 往上、z 往前(書脊從 -D/2 到 D/2);
     封面是淺淺的 V(外側抬高 V),書頁疊在封面上、外側厚 T,最上面那頁從書脊陡陡地翹起來再攤平(頁面的弧度)。
     從前上方往下看 pitch 度(不透視),再整本轉 roll 度,中心放在 c。f.bk = [往上飄多少, 多轉幾度];f.page = 翻頁那張翹起來幾度(0 = 沒在翻)。
     每個面填白後只描一圈外框(共用的邊每次都落在同一個位置,看起來是一條);書頁前面的厚度只填白、描上緣(底下封面的邊就是它的底);每頁 3 條字線。
     手畫的感覺(站長說書的線太硬):形狀照算出來的不變,只是
     - 整本書套一層很淺的波(位置的平滑函數,同一個點不管描幾次都在同一個位置,共用的邊還是一條),直邊會微微彎,不像尺畫的;
     - 每一筆有輕重(起筆收筆細、中段粗,同身體外框的畫法),轉角收成小圓角,繞一圈的線收筆時多帶出去一點、不剛好接死。 */
  const BK = { W: 50, D: 64, T: 9, V: 7, e: 3.5 };
  function gazeBook(ctx, r, f) {
    const B = GZ.book, [up, turn] = f.bk;
    const { W, D, T, V, e } = BK, h = D / 2;
    const al = B.pitch * RAD, ro = (B.roll + turn) * RAD, c = [B.c[0], B.c[1] - up];
    const ca = Math.cos(al), sa = Math.sin(al);
    const yc = (u) => V * u, yt = (u) => yc(u) + T * (1 - Math.pow(1 - Math.min(1, u), 2));
    const dep = ([, y, z]) => z * ca + y * sa;                            // 往我們這邊多近(排前後用)
    const P0 = ([x, y, z]) => {
      const q = rot([x, z * sa - y * ca], ro);
      return [c[0] + q[0], c[1] + q[1]];
    };
    const WA = SMALL ? 0.6 : 1.15, WB = [r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28];
    const P0w = (p) => {                                                  // 套上很淺的波
      const q = P0(p), u = q[0] - c[0], v = q[1] - c[1];
      return [q[0] + WA * (Math.sin(u * 0.11 + v * 0.07 + WB[0]) + 0.6 * Math.sin(u * 0.05 - v * 0.13 + WB[1])),
        q[1] + WA * (Math.sin(u * 0.09 - v * 0.1 + WB[2]) + 0.6 * Math.sin(u * 0.14 + v * 0.045 + WB[3]))];
    };
    // 每個 3D 點只抖一次(同一個點不管描幾次都在同一個位置)
    const j = 0.4 * JIT, JM = new Map();
    const P = (p) => {
      const k = p.map((v) => v.toFixed(2)).join(',');
      if (!JM.has(k)) JM.set(k, [(r() - 0.5) * 2 * j, (r() - 0.5) * 2 * j]);
      const q = P0w(p), d = JM.get(k); return [q[0] + d[0], q[1] + d[1]];
    };
    // 轉角(同一個點連放兩次)改成前後各退 e 的兩個點 → 小圓角;繞一圈的線(頭尾同一點)收筆多帶出去 over
    const soften = (q, e, over) => {
      const same = (a, b) => a && b && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
      const toward = (a, b, d) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = Math.min(0.45, d / L); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
      const out = [];
      for (let i = 0; i < q.length; i++) {
        if (same(q[i], q[i + 1]) && out.length && q[i + 2]) { out.push(toward(q[i], out[out.length - 1], e), toward(q[i], q[i + 2], e)); i++; }
        else if (!same(q[i], out[out.length - 1])) out.push(q[i]);
      }
      if (over && out.length > 3 && same(q[0], q[q.length - 1])) out.push(toward(out[0], out[1], over));
      return out;
    };
    const U = (n, a, b) => Array.from({ length: n + 1 }, (_, i) => (a || 0) + ((b === undefined ? 1 : b) - (a || 0)) * i / n);
    // 幾段邊接成一條線;轉角的點放兩次
    const path = (segs, close) => {
      const pts = [];
      segs.forEach((sg, i) => { if (i) pts.push(sg[0]); pts.push(...sg); });
      if (close) pts.push(segs[0][0], segs[0][0]);
      return pts;
    };
    const stroke = (pts3, w) => { ctx.strokeStyle = INK; line(ctx, soften(pts3.map(P), 1.5, 2.2), r, w * (SMALL ? 0.72 : 1), 0, true); };
    const fill = (pts3) => { ctx.fillStyle = WHITE; fillPoly(ctx, pts3.map(P0w)); };
    const cu = (W + e) / W;
    const cf = U(12, -cu, cu).map((u) => [W * u, yc(Math.abs(u)) - 1.6, h + e]), cbk = U(12, -cu, cu).map((u) => [W * u, yc(Math.abs(u)) - 1.6, -h - e]);
    // 封面:一片比書頁大一圈的淺 V,最先畫;一圈外框一筆(96 以下不畫封面)
    if (!SMALL) { const cv = path([cf, [cf[12], cbk[12]], cbk.slice().reverse()], true); fill(cv); stroke(cv, 3.2); }
    const rows = SMALL ? [[-0.16, 0.8], [0.16, 0.6]] : [[-0.27, 0.84], [0, 0.82], [0.27, 0.58]];   // 字線:[在頁面前後哪裡, 寫到多寬]
    const spine = U(4).map((t) => [0, 0, h - 2 * h * t]);   // 從前往後
    const faces = [];
    [-1, 1].forEach((sg) => {
      const tf = U(8).map((u) => [sg * W * u, yt(u), h]), tb = U(8).map((u) => [sg * W * u, yt(u), -h]);
      const to = U(4).map((t) => [sg * W, yt(1), h - 2 * h * t]);
      const bf = U(8).map((u) => [sg * W * u, yc(u), h]);
      const top = path([tf, to, tb.slice().reverse(), spine.slice().reverse()], true);
      faces.push({ poly: top, line: top, w: 3.4,
        extra: () => rows.forEach(([zz, b]) => line(ctx, U(6, 0.15, b).map((u) => P0w([sg * W * u, yt(u) + 0.3, zz * D])), r, SMALL ? 2.4 : 2.2, 0.55, true)) });
      // 書頁前面的厚度:填白,只描上緣(跟書頁共用);96 以下沒有封面,補一條底線
      faces.push({ poly: tf.concat([[sg * W, yc(1), h]], bf.slice().reverse()), line: tf, w: 3.4, extra: () => { if (SMALL) stroke(bf, 2.8); } });
    });
    faces.sort((a, b) => dep3(a.poly) - dep3(b.poly));
    function dep3(pts) { return pts.reduce((a, p) => a + dep(p), 0) / pts.length; }
    faces.forEach((Fc) => { fill(Fc.poly); stroke(Fc.line, Fc.w); Fc.extra(); });
    // 翻頁:右頁最上面那張以書脊為軸翹 a0 度,越外面再多捲 k 度;一圈外框一筆,上面 2 條字線
    const leaf = (a0, k) => {
      const at = (u, z) => { const a = (a0 + k * u * u) * RAD, x = W * u, y = yt(u) + 0.4; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z]; };
      const fr = U(8).map((u) => at(u, h)), bk = U(8).map((u) => at(u, -h));
      const lp = path([fr, U(3).map((t) => at(1, h - 2 * h * t)), bk.slice().reverse(), spine.slice().reverse()], true);
      fill(lp); stroke(lp, 3);
      [[-0.2, 0.78], [0.14, 0.6]].forEach(([zz, b]) => line(ctx, U(6, 0.18, b).map((u) => P0w(at(u, zz * D))), r, SMALL ? 2.4 : 2.2, 0.55, true));
    };
    const tn = f.page;
    if (tn) leaf(tn, tn < 60 ? 10 : tn < 120 ? -8 : -15);
  }
  /* 一圈 12 格:書小幅上下飄、轉一點;第 5~7 格翻一頁(翹起來 → 立起來 → 落到左邊,第 8 格起是新的一頁);
     身體很小的呼吸;翅尖點兩下(第 1、3 格);第 9 格眨眼。靜止格第 0 格 */
  const GZ_N = 12;
  const GZ_PAGE = [0, 0, 0, 0, 0, 22, 100, 150, 0, 0, 0, 0];   // 每格翻頁那張翹幾度
  const GZ_TAP = [0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0];
  const gaze = Array.from({ length: GZ_N }, (_, k) => {
    const a = k / GZ_N * Math.PI * 2;
    return {
      gz: true,
      sq: GZ.sq + 0.012 * (1 - Math.cos(a)) / 2,
      pouch: [0.5 * Math.sin(a), 1.2 * Math.sin(a - 0.9)],
      tuft: 3 + 3 * Math.sin(a - 0.8),
      bk: [3.5 * Math.sin(a), 1.5 * Math.sin(a + 1)],
      page: GZ_PAGE[k],
      tap: GZ_TAP[k] * GZ.wing.tap,
      eyes: k === 9 ? 'blink' : 'open',
    };
  });
  /* gaze 的臉:眼睛用畫布座標(在站長的圖上量的),不跟著身體縮放,只跟著臉中心平移(第 0 格的臉中心 GZ_C0 為基準) */
  const GZ_FACE = [154, 86];
  let GZ_C0 = null;
  function gazeFace(ctx, r, kind) {
    const body = XF, C = body(GZ_FACE);
    if (!GZ_C0) GZ_C0 = gazeXF(gaze[0]).body(GZ_FACE);
    XF = ID;
    flatFace(ctx, r, kind, [C[0] - GZ_C0[0], C[1] - GZ_C0[1]], 6 * PEN_W * (1 + (INKW - 1) * 0.6));
    XF = body;
  }
  /* ---------- 第五版:特效(都在畫面座標畫,位置跟著身體) ---------- */
  function fx(ctx, r, list, k) {
    ctx.save();
    ctx.strokeStyle = INK; ctx.fillStyle = INK;
    ctx.lineCap = ctx.lineJoin = 'round';
    const small = k.size && k.size < 96;
    list.forEach((e) => {
      const [name, arg] = e.split(':'), n = +arg || 0;
      if (name === 'tangle') {
        // 額頭左上方(嘴的上面)一團打結的線:n = 1 剛冒出來、2、3 最大、4 鬆開一半、5 只剩一小段線頭。
        // 3~4 個歪歪的大圈,每圈換一個圈心、一筆繞下去互相交叉,最後拉出一條線頭(跟小雞的線團同一種畫法)
        // 圈心在嘴和頭的接頭(J)左上方,離嘴線夠遠不壓到嘴;頭抬高時往下讓,不超出畫布上緣
        // 畫得小(96 以下)時線團放大 1.2 倍,52 px 才看得出是一團纏起來的線
        // 第六版:圈心再往左上移(離額頭和嘴的上緣遠一點)、整團小一成五;畫得小時只繞兩圈、線細一點,52 px 不糊成一團黑
        const R = ([0, 26, 30, 33, 22, 0][n] || 0) * (small ? 1.1 : 0.85), J0 = k.body(J);
        const t = [J0[0] - 34, Math.max(J0[1] - 54, 6 + R * 0.9)], tw = small ? 1.9 : 2.8;
        if (n === 5) {
          const x = t[0] - 4, y = t[1] + 6;
          line(ctx, [[x - 10, y + 2], [x - 4, y - 5], [x + 2, y + 1], [x + 8, y - 6], [x + 14, y - 1], [x + 19, y - 7]], r, tw, 0.5);
        } else if (R) {
          const loops = small ? 2 : n === 3 ? 4 : n === 4 ? 2 : 3;
          const pts = [];
          let a = r() * Math.PI * 2, dir = 1;
          for (let i = 0; i < loops; i++) {
            const ox = (r() - 0.5) * R * 0.95, oy = (r() - 0.5) * R * 0.6, rad = R * (0.45 + 0.35 * r()), tl = (r() - 0.5) * 2;
            const steps = 7 + Math.floor(r() * 5);
            if (r() < 0.45) dir = -dir;
            for (let s = 0; s < steps; s++) {
              a += dir * 0.75;
              const v = rot([Math.cos(a) * rad * 1.2, Math.sin(a) * rad * 0.72], tl);
              pts.push([t[0] + ox + v[0], t[1] + oy + v[1]]);
            }
          }
          const q = pts[pts.length - 1], tail = n === 4 ? 1.8 : 1;   // 線頭:鬆開一半時拉得比較長
          pts.push([q[0] - R * 0.5 * tail, q[1] + R * 0.25], [q[0] - R * 0.95 * tail, q[1] - R * 0.1], [q[0] - R * 1.3 * tail, q[1] + R * 0.3]);
          line(ctx, pts, r, tw, 0.5);
        }
      } else if (name === 'drop') {
        // 一大滴汗貼在頭的右上方外面,n 越大沿著頭的輪廓往下滑
        const a = (52 - n * 9) * RAD;
        const p = k.body([HEAD.cx + (HEAD.rxR + 14) * Math.cos(a), HEAD.cy - (HEAD.ry + 14) * Math.sin(a)]);
        const [x, y] = p, g = small ? 1.3 : 1;     // 畫得小時汗滴放大 1.3 倍
        line(ctx, [[0, -15], [-8, 2], [-5, 8.5], [0, 10], [5, 8.5], [8, 2], [0, -15]].map(([u, v]) => [x + u * g, y + v * g]), r, 3.2, 0.4);
        if (!small) line(ctx, [[x + 12, y - 12], [x + 18, y - 19]], r, 2.6, 0.4);
      } else if (name === 'sigh') {
        // 嘆出來的一小團氣:從上嘴根部冒出來,往左上飄、越飄越大
        const b = k.body([86, 88]), x = b[0] - 8 - n * 9, y = b[1] - 18 - n * 13, s = 7 + n * 3.5;
        const ring = [];
        for (let i = 0; i <= 12; i++) ring.push([x + Math.cos(i / 12 * Math.PI * 2) * s, y + Math.sin(i / 12 * Math.PI * 2) * s * 0.8]);
        line(ctx, ring, r, 2.8, 0.5);
        line(ctx, [[x + s + 3, y + 3], [x + s + 12, y + 8]], r, 2.6, 0.4);
      } else if (name === 'z') {
        // 打呼的 z:頭的右上方冒出來,往右上飄;n >= 2 時多一個小的
        // 第六版:整條路徑放低,最高的 z 也離畫布上緣至少 8%(24 以下)
        const b = k.body([232, 70]), top = 25;
        const z = (x, y, s) => line(ctx, [[x, y], [x + s, y], [x, y + s], [x + s, y + s]], r, 3.4, 0.5);
        z(b[0] + n * 3, Math.max(top + 12, b[1] - n * 3.5), 15);
        if (n >= 2) z(b[0] + 24 + n * 2, Math.max(top, b[1] - 24 - n * 2.5), 10);
      } else if (name === 'pop') {
        // 得意的短線:頭的右上方三條往外放射的短線(「哼」);pop:2 只畫上面兩條(第七版:翅膀張到最大時,最下面那條會碰到羽毛)
        [[[222, 46], [231, 30]], [[244, 62], [258, 51]], [[256, 88], [272, 84]]].forEach(([a, b], i) => {
          if ((small && i === 1) || (n === 2 && i === 2)) return;
          line(ctx, [k.body(a), k.body(b)], r, 3, 0.5);
        });
      } else if (name === 'dust') {
        // 落地的煙:兩隻腳的外側
        [[96, -1], [220, 1]].forEach(([x0, s]) => {
          const x = x0 + (k.dx || 0);
          line(ctx, [[x, GROUND - 2], [x + s * 10, GROUND - 11], [x + s * 19, GROUND - 6], [x + s * 23, GROUND - 1]], r, 2.6, 1);
          if (!small) line(ctx, [[x + s * 4, GROUND - 16], [x + s * 10, GROUND - 22]], r, 2.2, 0.6);
        });
      } else if (name === 'shadow') {
        // 騰空時地上留一小段影子線,看得出腳離地
        const c = k.body([157, 242])[0];
        line(ctx, [[c - 42, GROUND + 1], [c + 40, GROUND + 1]], r, 2.4, 0.5);
      } else if (name === 'motion') {
        // 往上衝的速度線:畫在身體兩側(嘴袋左下、翅膀下面),不會看起來像多長了腳
        [[52, 214, 0], [40, 222, 0], [262, 214, 1], [274, 206, 1]].forEach(([x, y], i) => {
          if (small && i % 2) return;
          const p = k.body([x, y]);
          line(ctx, [[p[0], p[1] + 6], [p[0], p[1] + 28]], r, 2.4, 0.6);
        });
      }
    });
    ctx.restore();
  }

  /* ---------- 動作 ----------
     每格:sq 身體上下伸縮(以肚子底部為支點,>1 吸氣鼓起來)、pouch 嘴袋最下面那一點的位移 [x, y]、
     tuft 呆毛往後倒的角度、wing 翅膀轉的角度、eyes、hold 這格停幾拍。 */
  /* 待機:吐完氣站著(停 3 拍)→ 吸氣,嘴袋往下墜 → 吸飽(停 2 拍)→ 眨一下眼,嘴袋開始往前甩 →
     吐氣,嘴袋往上甩過頭 → 落回來(停 2 拍),嘴袋往後晃 → 稍微沉一點 → 回到開頭。呆毛和翅膀比身體慢一拍 */
  /* 第三版:起伏和嘴袋的晃動都收小(約剩四成),輪廓大小在各格之間幾乎不變,看起來是線在抖、不是身體在變形 */
  const idle = [
    [1.0, 0, 0, 0, 'open', 3],
    [1.006, 0.6, 2, -4, 'open', 1],
    [1.012, 1.6, 3.6, -7, 'open', 2],
    [1.011, 2.6, 1.4, -5, 'blink', 1],
    [1.005, 1.4, -2.2, 2.5, 'open', 1],
    [1.0, -1.8, -2.8, 6.5, 'open', 2],
    [0.997, -1.2, 1, 4, 'open', 1],
    [1.0, -0.4, 0.6, 1, 'open', 1],
  ].map(([sq, pdx, pdy, tf, eyes, hold]) => ({ sq, pouch: [pdx, pdy], tuft: tf, wing: -tf * 0.25, eyes, hold }));

  /* ---------- 第五版 ----------
     新欄位:sx 左右伸縮(沒給時跟待機一樣跟著 sq 算)、tilt 轉幾度(正 = 嘴往上抬)、dx、dy 整隻搬多少、
     feet 'jump' 騰空 / 'sit' 坐著、fx 特效、wingAt 翅膀整隻挪多少、tuftRigid 呆毛整撮一起轉。
     嘴往下低時(tilt 負的)要給 dx,嘴尖才不會超出畫布 */
  /* 開心(「哼,還不錯嘛」):抬下巴站好 → 蹲(預備,嘴袋往上頂)→ 拉長往上衝(嘴袋往下墜)→ 騰空、翅膀往外上方張開 →
     頂點(停 2 拍)、翅膀張到最大、得意的短線 → 落下(嘴袋往上甩)→ 落地壓扁、眼睛笑成壓扁的弧線、嘴袋重重甩下去、冒煙 → 回彈 →
     抬下巴得意(停 2 拍)→ 放鬆接回開頭。呆毛比身體慢一拍。
     第六版:騰空三格翅膀轉高、整隻往外上方挪(羽毛尖超出身體輪廓),身體拉長、腳下看得到空隙;第 0 格接近待機的站姿 */
  const happy = [
    { eyes: 'open', tilt: 1, wing: -3, tuft: -3, pouch: [0, 1] },
    { sq: 0.86, sx: 1.03, tilt: -1, dx: 3, eyes: 'happy', wing: 8, tuft: 10, pouch: [1, -3], hold: 2 },
    { sq: 1.1, sx: 0.95, dy: -4, tilt: 5, eyes: 'happy', wing: -30, tuft: 16, pouch: [1, 6] },
    { sq: 1.08, sx: 0.95, dy: -22, tilt: 7, eyes: 'happy', wing: -62, wingAt: [8, -12], fan: 14, feet: 'jump', tuft: 24, pouch: [-1, 8], fx: ['motion', 'shadow'] },
    { sq: 1.03, sx: 0.98, dy: -28, tilt: 8, eyes: 'happy', wing: -76, wingAt: [8, -17], fan: 22, feet: 'jump', tuft: 12, pouch: [0, 1], fx: ['pop:2', 'shadow'], hold: 2 },
    { sq: 1.07, sx: 0.96, dy: -17, tilt: 6, eyes: 'happy', wing: -54, wingAt: [7, -10], fan: 12, feet: 'jump', tuft: 8, pouch: [1, -6], fx: ['shadow'] },
    { sq: 0.8, sx: 1.04, tilt: 1, dx: 1, eyes: 'happysquash', wing: 14, tuft: -22, pouch: [-3, 10], fx: ['dust'] },
    { sq: 1.06, sx: 0.97, tilt: 6, eyes: 'happy', wing: -20, tuft: 12, pouch: [2, -5] },
    { sq: 0.99, tilt: 7, eyes: 'happy', wing: -42, wingAt: [8, -5], fan: 12, tuft: -6, pouch: [-1, 3], fx: ['pop'], hold: 2 },
    { tilt: 3, eyes: 'happy', wing: -10, tuft: 2, pouch: [0, 0.5] },
  ];
  /* 尷尬懊惱(成績不理想):不哭也不裝可憐,是「嘖」。站好 → 縮一下、頭低下去 → 縮到最底,> <、嘴袋垂下來,
     額頭左上方冒出打結的線團、頭的右邊一滴汗(停 2 拍)→ 回彈 → 吸一口氣抬頭(線團鬆開)→ 嘆氣扁下去、嘴邊一團氣(停 2 拍)→
     鬆下來、呆毛往後塌 → 斜眼瞄你一下(第六版:眼珠推到一邊、上眼皮壓低、頭往上轉 2.5 度,停 3 拍)→ 眨眼接回開頭 */
  const oops = [
    { eyes: 'open', tuft: -2 },
    { sq: 0.9, sx: 1.02, tilt: -2, dx: 5, eyes: 'squeeze', wing: 8, tuft: 10, pouch: [0, 4], fx: ['tangle:1'] },
    { sq: 0.84, sx: 1.03, tilt: -4, dx: 8, eyes: 'squeeze', wing: 12, tuft: -14, pouch: [1, 8], fx: ['tangle:3', 'drop:0'], hold: 2 },
    { sq: 0.9, sx: 1.02, tilt: -1, dx: 5, eyes: 'squeeze', wing: 6, tuft: -18, pouch: [0, 6], fx: ['tangle:2', 'drop:1'] },
    { sq: 1.06, sx: 0.98, tilt: 3, eyes: 'meh', wing: -10, tuft: 8, pouch: [0, 1], fx: ['tangle:4', 'drop:2'] },
    { sq: 0.88, sx: 1.03, tilt: -3, dx: 7, eyes: 'meh', wing: 10, tuft: 16, pouch: [1, 9], fx: ['tangle:5', 'sigh:1'], hold: 2 },
    { sq: 0.86, sx: 1.03, tilt: -3, dx: 7, eyes: 'meh', wing: 14, tuft: 26, pouch: [1, 10], fx: ['sigh:2'] },
    { tilt: 2.5, eyes: 'sideeye', wing: 4, tuft: -8, pouch: [0, 4], hold: 3 },
    { sq: 1.02, eyes: 'blink', tuft: 4, pouch: [0, 2] },
  ];
  /* 看書(第六版重畫,見 drawRead):look 眼珠往右挪多少、frown 皺眉、nod 臉往下點多少(第七版)、page 翻頁、br 呼吸。
     往左看 → 中間 → 看到右邊(停 2 拍)→ 跳回下一行的開頭、皺一下眉(停 2 拍)→ 中間 → 看到右邊、右頁翹起來 →
     那頁立在書背上 → 落到左邊(停 2 拍)→ 接回開頭(新的一頁)。一圈 12 拍(每秒 4 張約 3 秒) */
  const read = [
    { look: -4.5, br: 0, hold: 2 },
    { look: 0, br: 0.5 },
    { look: 4.5, br: 1, hold: 2 },
    { look: -4.5, frown: 2.5, nod: 1, br: 0.6, hold: 2 },
    { look: 0, frown: 1.5, nod: 2, br: 0.2 },
    { look: 4.5, page: 1, br: 0 },
    { look: 1.5, page: 2, br: 0.5 },
    { look: -3.5, page: 3, br: 1, hold: 2 },
  ].map((f) => Object.assign({ front: true }, f));
  /* 睡覺:坐在地上(整隻放低、只露出腳趾),嘴微微往下垂,翅膀垂著,呆毛整撮往後倒。吐完氣(停 3 拍)→ 慢慢吸氣,嘴袋跟著往左下鼓 →
     吸飽(停 3 拍)→ 吐氣 → 回到開頭。z 一格一格往右上飄。
     第六版:身體一直比待機小一點(sq 0.9~0.99),呼吸起伏比第五版大;呆毛整撮轉(兩瓣的形狀不變) */
  const sleep = [
    { sq: 0.9, pouch: [1, -1], tuft: 14, fx: ['z:0'], hold: 3 },
    { sq: 0.93, pouch: [-0.5, 2], tuft: 16, fx: ['z:1'] },
    { sq: 0.965, pouch: [-2.5, 4.5], tuft: 19, fx: ['z:2'] },
    { sq: 0.99, pouch: [-3.5, 6.5], tuft: 18, fx: ['z:3'], hold: 3 },
    { sq: 0.965, pouch: [-2.5, 4], tuft: 15, fx: ['z:4'] },
    { sq: 0.93, pouch: [0, 1], tuft: 13, fx: ['z:5'], hold: 2 },
    { sq: 0.905, pouch: [1, -1.5], tuft: 13, fx: ['z:6'] },
  ].map((f) => Object.assign({ eyes: 'closed', feet: 'sit', dy: 12, tilt: -3, dx: 6, wing: 10, tuftRigid: true }, f));

  /* 第八版:白日夢(見 lieXF、lieLegs、dayBooks)。趴著、嘴往上抬、發呆看著上面飄的書。
     一圈 12 格、每格 1 拍:三本書各自上下飄(相位錯開三分之一圈,飄的時候順便轉一點)、兩隻腳的腳趾輪流翹、
     身體很小的呼吸(背往上鼓,肚子不離地)、嘴袋和呆毛跟著輕輕晃;第 7 格眨一下眼。
     每秒 4 張、一圈約 3 秒,動作小,可以長時間放著 */
  const DAY_N = 12;
  const daydream = Array.from({ length: DAY_N }, (_, k) => {
    const a = k / DAY_N * Math.PI * 2, ph = (i) => a + i * Math.PI * 2 / 3;
    return {
      sq: 0.74 + 0.012 * (1 - Math.cos(a)) / 2,
      pouch: [0.6 * Math.sin(a), 1.4 * Math.sin(a - 0.9)],
      tuft: 3 + 4 * Math.sin(a - 0.8),
      kick: [7 + 7 * Math.sin(a), 7 - 7 * Math.sin(a)],
      books: [0, 1, 2].map((i) => [6 * Math.sin(ph(i)), 2.5 * Math.cos(ph(i))]),
      eyes: k === 7 ? 'dreamblink' : 'dream',
    };
  }).map((f) => Object.assign({ lie: true, tilt: 30, tiltBody: 10, sx: 0.88, back: 0.16, dx: -18, wing: -32 }, f));

  /* ---------- 第九版:寵物用的 9 個姿勢(說明見開頭第九版那段) ----------
     新姿勢每一格都帶 pet: true,由 drawPet 畫;舊姿勢沒有這個欄位,照舊走 draw(畫法、亂數用量一筆沒變)。
     共用的欄位照舊(sq、sx、tilt、dx、dy、pouch、tuft、wing、wingAt、fan、eyes、fx、hold),另外:
     - soft(餓、吃、搖頭):身體軟變形,見 softXF;腳用 plantLegs。
     - feetAt(走、跑):兩隻腳掌在畫布上的位置,見 strideLegs。
     - fw、fw2(起飛、飛、落地、摔):飛的長翅膀,見 flyWing;feet、tuck、legA、legL、toes:腳,見 airLegs;
       splat、splatOut:嘴袋攤在地上,見 splat。
     - frown:眉頭往下壓多少(eyes 是 open 或 squint 時)。
     - eyes 多了 droop、droopblink、smug、hmph、glare、squint、shock(見 petFace);
       fx 多了 impact、arc:±1、huff、speed:n、kick、fall、puff、dustRear(見 PET_FX)。 */

  /* 走路、跑步每拍前進幾個邏輯像素(300 寬;乘上 size / 300 就是螢幕 px);fly 的位移交給 flyPlan */
  const TRAVEL = { walk: 10, run: 20, fly: 0 };
  /* 線條種子用第幾格:跑步、飛的相鄰兩格共用一組抖動(線條每秒只換 6 次,不跟著動作狂抖);其他姿勢每格不同(舊姿勢不變) */
  const seedIndex = (pose, k) => (pose === 'run' || pose === 'fly' ? Math.floor(k / 2) : k);

  /* ---------- 身體軟變形(hungry、eat、nope) ----------
     每格的 soft 欄位:
     - tiltBody:肚子轉幾度。頭(嘴線以上)轉 tilt、肚子底轉 tiltBody,中間慢慢過去,脖子才會彎(軸 pivot,預設 NECK_PIVOT)。
     - jaw:上嘴張開幾度(嘴角為軸;嘴的下緣、嘴袋不動)。puff:[左右, 上下] 嘴袋鼓(>1)或癟(<1)。
       lump:[x, y, 多大] 嘴袋裡的一團往脖子滑(吞下去)。crumple:嘴袋下緣皺幾下(癟的時候)。
     - slump:下半身攤平多少(越下面壓越扁,頭跟著往下;slumpL 是從肚子底往上多高以內壓得多,預設 SLUMP_L);
       spread:肚子往兩邊攤多少。攤平時嘴袋不跟著壓扁,是掛在嘴下面跟著嘴一起往下掉,垂到地上再貼地攤開。
     - sit:整隻往下放到肚子(不含嘴袋)貼地;floor:碰到地面的點貼著地攤開、往兩邊擠出去一點,不會穿過地面線。
     - flat:嘴袋是空的(黃色只剩邊緣一圈、中間塗白、幾條皺紋)。
     - legs:'sit' 坐著只露腳趾;heel:[左腳, 右腳] 腳跟抬多高;feetDx:腳掌整個姿勢一起挪多少。腳掌和腳趾尖固定在待機的位置,不會滑。 */
  const BEAK_TIP = [12, 112.2];                      // 嘴尖(上嘴尖和嘴的下緣尖中間)
  const JAW = { c: [118, 113.8], x0: 96, x1: 124 }; // 上嘴張開的軸;x0 以左整段跟著轉,x1 以右不轉
  const PUFF_AT = [124, 114];                        // 嘴袋鼓、癟的基準點(嘴線右段,靠胸口)
  const NECK = { y0: 105, y1: 215 };                 // y0 以上轉 tilt、y1 以下轉 tiltBody
  const NECK_PIVOT = [150, 150];
  const SLUMP_L = 55;                                // 下半身攤平:離肚子底多高以內壓得最多
  const beakLowY = (x) => {                          // 嘴的下緣在 x 這一點的高度(折線內插)
    for (let i = 1; i < BEAK_LOW_PTS.length; i++) {
      const [x0, y0] = BEAK_LOW_PTS[i - 1], [x1, y1] = BEAK_LOW_PTS[i];
      if (x <= x1 || i === BEAK_LOW_PTS.length - 1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
    return 114;
  };
  /* 身體座標裡的局部變形(先做):上嘴張開 → 嘴袋鼓或癟、皺 → 一團往脖子滑 → 嘴袋晃(原本的 pouchWarp) */
  function softLocal(f) {
    const g = f.soft, jaw = (g.jaw || 0) * RAD, [kx, ky] = g.puff || [1, 1], lump = g.lump, cr = g.crumple || 0;
    const pw = pouchWarp((f.pouch || [0, 0])[0], (f.pouch || [0, 0])[1]);
    return ([x0, y0]) => {
      let x = x0, y = y0;
      if (jaw && y < beakLowY(x) - 0.3) {
        const w = smooth((JAW.x1 - x) / (JAW.x1 - JAW.x0));
        if (w > 0) { const v = rot([x - JAW.c[0], y - JAW.c[1]], jaw * w); x = JAW.c[0] + v[0]; y = JAW.c[1] + v[1]; }
      }
      const w = smooth((y0 - 113) / 22) * smooth((160 - x0) / 46);   // 嘴袋那一塊:嘴線、胸口不動
      if (w > 0) {
        x += w * (x0 - PUFF_AT[0]) * (kx - 1);
        y += w * (y0 - PUFF_AT[1]) * (ky - 1) + w * cr * Math.sin(x0 * 0.21) * smooth((y0 - 150) / 40);
      }
      if (lump) { const e = Math.exp(-((x0 - lump[0]) * (x0 - lump[0]) + (y0 - lump[1]) * (y0 - lump[1])) / 260) * lump[2]; x += e * 0.9; y += e * 0.3; }
      return pw([x, y]);
    };
  }
  /* 碰到地面的點貼著地攤開:離地面線 FLOOR_M 以內開始慢慢壓,永遠不會超過地面線;壓進去越多的點往兩邊(離 x = 150 越遠)攤出去越多 */
  const FLOOR_M = 11;
  function floorPress([x, y]) {
    const m = FLOOR_M, t = GROUND - 0.5 - m;
    if (y <= t) return [x, y];
    const press = y - t, y2 = t + m * (1 - Math.exp(-press / m)), out = Math.min(18, (press - (y2 - t)) * 0.3);
    return [x + (x < 150 ? -out : out) * smooth(Math.abs(x - 150) / 40), y2];
  }
  /* 身體變形:下半身攤平(slump、spread)→ 伸縮(sq、sx,以肚子底為支點)→ 轉(頭轉 tilt、肚子轉 tiltBody)→ 搬 dx、dy →
     sit 時整隻往下放到肚子貼地 → floor 時貼地攤開。回傳的 th 是頭轉的角度(呆毛跟著頭轉) */
  function softXF(f) {
    const g = f.soft, loc = softLocal(f);
    const sq = f.sq || 1, sx = f.sx || 1 + (sq - 1) * 0.7, sl = g.slump || 0, sp = g.spread || 0, L = g.slumpL || SLUMP_L;
    const th = (f.tilt || 0) * RAD, thB = (g.tiltBody || 0) * RAD;
    // 肚子以肚子底為軸轉 thB;頭再以脖子(pivot,跟著肚子轉過)為軸多轉 th - thB,越上面轉越多
    const PH = (() => { const P = g.pivot || NECK_PIVOT, v = rot([P[0] - CX, P[1] - BOT], thB); return [CX + v[0], BOT + v[1]]; })();
    const drop = (h) => (h >= 0 ? sl * L * (1 - Math.exp(-h / L)) : sl * h);   // 下半身攤平:離肚子底 h 的點往下掉多少
    const HB = BOT - 114;                                                       // 嘴線離肚子底多高
    const base = ([x, y]) => {
      const h = BOT - y;
      // 嘴袋掛在嘴下面,跟著嘴線一起往下掉(不跟肚子一起壓扁),垂到地上再由 floor 攤開
      const wp = sl ? smooth((y - 113) / 22) * smooth((150 - x) / 40) : 0;
      const hh = h - (drop(h) * (1 - wp) + drop(HB) * wp), hx = h * (1 - wp) + HB * wp;
      const xx = CX + (x - CX) * (sx + sp * Math.exp(-Math.max(0, hx) / L)), yy = BOT - hh * sq;
      const vb = rot([xx - CX, yy - BOT], thB), qb = [CX + vb[0], BOT + vb[1]];
      const a = (th - thB) * smooth((NECK.y1 - y) / (NECK.y1 - NECK.y0));
      const v = rot([qb[0] - PH[0], qb[1] - PH[1]], a);
      return [PH[0] + v[0] + (f.dx || 0), PH[1] + v[1] + (f.dy || 0) + DROP];
    };
    let lift = 0;
    if (g.sit) { let low = -Infinity; OUTLINE.forEach((p) => { if (p[0] > 150) low = Math.max(low, base(loc(p))[1]); }); lift = GROUND - 1 - low; }   // 用肚子(不含嘴袋)貼地
    const affine = (p) => { const q = base(p), q2 = [q[0], q[1] + lift]; return g.floor ? floorPress(q2) : q2; };
    return { body: (p) => affine(loc(p)), affine, th };
  }
  /* 腳(soft):腳掌和腳趾尖固定在待機的位置(加整個姿勢共用的 feetDx),髖跟著身體,整個姿勢腳都不滑。
     legs 'sit':坐著,腿藏在肚子後面只露腳趾;heel:腳跟抬起來(往前的兩根腳趾尖還踩著地,往後那根跟著腳跟抬) */
  function plantLegs(ctx, r, affine, f) {
    const g = f.soft, heel = g.heel || [0, 0], fdx = g.feetDx || 0;
    LEGS.forEach(([hip, foot, out, inn, down], i) => {
      const T = (p) => [p[0] + fdx, p[1]], F = T(foot);
      if (g.legs === 'sit') {
        if (!SMALL) line(ctx, [[F[0] + 1, F[1] - 12], F], r, LEG_W, 0.6);   // 上端藏在肚子後面(身體塗白時蓋掉)
        if (SMALL) { line(ctx, [T(out), F, T(inn)], r, TOE_W, 0.5); return; }
        line(ctx, [T(out), F, T(inn)], r, TOE_W, 0.8);
        line(ctx, [F, T(down)], r, TOE2_W, 0.6);
        return;
      }
      const hg = heel[i] || 0, A = [F[0] - hg * 0.3, F[1] - hg], back = [T(inn)[0] - hg * 0.25, T(inn)[1] - hg * 0.85];
      line(ctx, extend([affine(hip), A], 0, SMALL ? 0 : 2 + r() * 2), r, LEG_W, 0.8);
      if (SMALL) { line(ctx, [T(out), A, back], r, TOE_W, 0.5); return; }
      line(ctx, [T(out), A, back], r, TOE_W, 0.8);
      line(ctx, [A, T(down)], r, TOE2_W, 0.6);
    });
  }
  /* 上嘴張開時,上嘴的下緣另外畫一筆(嘴的下緣 BEAK_LOW 留在原地當下巴;中間那一縫是白的,身體塗白時就蓋好了) */
  const JAW_UNDER = spline(BEAK_LOW_PTS.slice(0, 3).concat([[126, 114.3]]).map(([x, y]) => [x, y - 1.2]), 10);
  function openJaw(ctx, r, f) {
    if ((f.soft.jaw || 0) < 1.5) return;
    ctx.strokeStyle = INK;
    line(ctx, extend(JAW_UNDER, 1.5, 0), r, 3.8, 0.6, true);
  }
  /* 嘴袋是空的:黃色只留邊緣一圈,中間蓋白;幾條往下垂的皺紋(墨線) */
  const FLAT_C = [94, 160], FLAT_K = 0.6;
  const WRINKLES = [                                 // 從嘴線往下垂的皺褶(短短斜斜的,不是彎成笑臉的弧)
    [[104, 134], [98, 148], [97, 163]],
    [[124, 136], [119, 150], [118, 160]],
    [[80, 140], [72, 152], [70, 160]],
    [[90, 172], [99, 182]],
  ];
  function flatPouch(ctx, r) {
    const inner = POUCH.filter((p, i) => i % 2 === 0).map(([x, y]) => [FLAT_C[0] + (x - FLAT_C[0]) * FLAT_K + (r() - 0.5) * 3,
      FLAT_C[1] + (y - FLAT_C[1]) * FLAT_K + (r() - 0.5) * 3]);
    ctx.fillStyle = WHITE;
    fillPoly(ctx, spline(inner.concat([inner[0]]), 6));
    ctx.strokeStyle = INK;
    (SMALL ? WRINKLES.slice(0, 1) : WRINKLES).forEach((w) => line(ctx, spline(w, 6), r, SMALL ? 3 : 2.4, 0.6));
  }

  /* eat 吃東西(8 格;面板裡由 pet-ui.js 每格 125 ms 推,自己播每秒 8 張;靜止格 3)。腳一直踩在待機的位置。
     0 站著看食物、嘴微張(食物飛過來時停在這格,cues.eat.ready)→ 1 身體前傾、嘴尖往下對準(嘴袋、呆毛慢半拍)→
     2 嘴往下戳、上嘴張開、嘴袋撐開 → 3 嘴尖碰地兜起來(咬一口)、身體壓低、後腳跟抬、嘴尖旁兩條撞擊短線 →
     4 頭抬起一半、嘴袋鼓一團、比頭慢一拍往下墜 → 5 再兜一口(嘴尖跟第 3 格同一點)、嘴袋更鼓 →
     6 仰頭吞、嘴袋那一團往脖子滑(嘴袋右緣往胸口鼓一個包)→ 7 收回站好、嘴袋扁回來、抬下巴瞇眼(滿意但臭臉)。
     第 4、5 格可以一直接著重複(口數多的食物):5 接 4 的位置、嘴袋都接得上。第 1、2、4 格整隻往右挪,嘴尖才不出畫布 */
  const EAT_SOFT = { tiltBody: 0, floor: true };
  const EAT_STAB = { sq: 0.9, sx: 1.03, tilt: -56, eyes: 'squeeze', tuft: -12, wing: 4 };
  const eat = [
    { tilt: -4, dx: 1.5, tuft: -2, wing: -2, pouch: [0, 0.5], eyes: 'open', soft: { jaw: 3 }, hold: 2 },
    { sq: 1.04, sx: 0.97, tilt: -24, dx: 8, tuft: 14, wing: -10, pouch: [3, -3], eyes: 'open', soft: { tiltBody: -4, jaw: 2 } },
    { sq: 1.06, sx: 0.95, tilt: -47, dx: 11, tuft: 22, wing: -16, pouch: [4, -5], eyes: 'open', soft: { tiltBody: -7, jaw: 13, puff: [1.08, 0.9] } },
    Object.assign({ pouch: [-2, 3], fx: ['impact'], soft: { tiltBody: -9, jaw: 2, heel: [0, 8], puff: [1.04, 1.02] } }, EAT_STAB),
    { sq: 1.01, sx: 0.99, tilt: -28, dx: 5.5, tuft: 12, wing: -6, pouch: [-3, 9], eyes: 'open', soft: { tiltBody: -4, puff: [1.1, 1.2] } },
    Object.assign({ pouch: [-1, 6], fx: ['impact'], soft: { tiltBody: -9, jaw: 2, heel: [0, 8], puff: [1.13, 1.27] } }, EAT_STAB),
    { sq: 1.07, sx: 0.98, tilt: 16, tuft: -14, wing: -8, pouch: [2, -3], eyes: 'hmph', soft: { tiltBody: 2, puff: [0.96, 0.93], lump: [155, 148, 13] } },
    { sq: 0.99, tilt: 6, tuft: 6, wing: 2, pouch: [0, 1.5], eyes: 'smug', soft: { puff: [0.97, 0.96] }, hold: 2 },
  ].map((f) => Object.assign({ pet: true }, f, { soft: Object.assign({}, EAT_SOFT, f.soft) }));

  /* nope 吃飽搖頭(6 格,每秒 8 張,靜止格 5):0 看到食物眉頭一皺(瞪)→ 1 頭轉開(嘴尖往上抬、閉眼),嘴袋往另一邊甩、嘴尖後面兩條弧線 →
     2 頭甩回來,嘴袋甩過頭 → 3 再轉開一次(小一點)→ 4 回正、嘴閉緊,嘴袋還在晃 → 5 抬下巴閉眼「哼」、鼻孔噴兩小段氣(停 2 拍) */
  const nope = [
    { tilt: -3, tuft: 2, wing: 0, pouch: [0, 0], eyes: 'glare' },
    { sq: 1.02, tilt: 17, dx: 4, tuft: -16, wing: -8, pouch: [-12, 9], eyes: 'hmph', fx: ['arc:1'], soft: { tiltBody: 4 } },
    { sq: 0.98, tilt: -7, dx: 2, tuft: 14, wing: 6, pouch: [11, -7], eyes: 'hmph', fx: ['arc:-1'], soft: { tiltBody: -2 } },
    { sq: 1.01, tilt: 10, dx: 2, tuft: -9, wing: -4, pouch: [-7, 6], eyes: 'hmph', soft: { tiltBody: 2 } },
    { tilt: 0, tuft: 5, wing: 2, pouch: [4, -3], eyes: 'hmph' },
    { tilt: 7, tuft: -3, wing: -2, pouch: [-1, 1], eyes: 'hmph', fx: ['huff'], hold: 2 },
  ].map((f) => Object.assign({ pet: true }, f, { soft: Object.assign({}, f.soft) }));

  /* cues:pet-ui.js 照這裡對格號和位置。eat.ready 食物飛過來時停的格;eat.bite 嘴尖碰到食物的格(各咬一口);
     eat.tip 第 3、5 格嘴尖的邏輯座標(兩格同一點,舞台上的食物照它擺);happy.spin 第一次吃到最愛時整張轉一圈的格
     (第 3 格:剛離地,跟小雞 happy 第 3 格同一個時機) */
  const CUES = (() => {
    const tip = (k) => softXF(eat[k]).body(BEAK_TIP).map((v) => Math.round(v * 10) / 10);
    const a = tip(3), b = tip(5);
    return Object.freeze({
      eat: Object.freeze({ ready: 0, bite: Object.freeze([3, 5]), tip: Object.freeze([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) }),
      happy: Object.freeze({ spin: 3 }),
    });
  })();

  /* ---------- 走路、跑步(walk、run) ----------
     面向左邊(嘴的方向),往左走;往右走時網站把畫布左右翻過來(PelicanArt.facing = 'left')。
     腳不滑:每格的 feetAt 是兩隻腳的腳掌在畫布上的位置 [[近的 x, 離地], [遠的 x, 離地]](邏輯座標,不跟著身體搬)。
     著地那隻腳每拍往右(往後)移 travel(走 10、跑 20),網站每拍把畫布往左搬同樣多(onTick 的 travel),腳就踩在地上不動。
     腿還是短火柴腿、三根腳趾:髖藏在肚子裡,兩隻髖前後只差 10(側面),遠的那隻細一點點;
     抬起來的腳腳趾往下垂、縮一點,最低的腳趾離地至少 2,不會看起來像在地上拖 */
  const STRIDE_HIPS = [[150, 226], [160, 226]];      // 髖(身體座標):[近的那隻, 遠的那隻];都在肚子裡面,上半段被身體的白蓋掉
  const STRIDE_MID = 155;                            // 兩隻髖中間;腳掌的位置以它(加上整隻挪的 dx)為中心
  const walkRock = (k) => 4 * Math.sin(Math.PI * 2 * (k + 0.5) / 8);   // 走路的前後搖擺:一步往後仰、一步往前傾(±4°)
  /* 走路(8 格、每秒 8 張,靜止格 0):0 前腳接觸、1 下壓(最低)、2 經過、3 抬高(最高)、4~7 換腳。
     一隻腳一圈 8 拍 [離中心多遠(往右為正), 離地多高]:0~3 格踩著,每拍往右 10(= travel);4 格腳跟抬起 3、腳趾還貼地
     (照樣往右 10,接觸那格前腳踩下、後腳腳尖還在地上);5~7 格抬起來往前擺回去。另一隻腳差 4 格。
     身體一步上下一次、前後搖約 ±4°,嘴袋慢半拍、呆毛再慢一拍,翅膀貼著身體輕晃;臉照待機 */
  const WALK_DX = 12.5;                              // 往前傾的那幾格嘴尖不出畫布(62 寬線最粗時也留 1 以上)
  const WALK_FOOT = [[-20, 0], [-10, 0], [0, 0], [10, 0], [20, 3], [8, 12], [-6, 14], [-16, 11]];
  const WALK_Y = [-3, 0, -5, -8];                    // 一步裡身體的高低:接觸、下壓(最低)、經過、抬高(最高)
  const WALK_SQ = [[0.985, 1.01], [0.95, 1.03], [1.01, 0.995], [1.035, 0.985]];   // [sq, sx]
  const walkY = (k) => WALK_Y[((k % 4) + 4) % 4];
  const walk = WALK_FOOT.map((footA, k) => {
    const footB = WALK_FOOT[(k + 4) % 8], N = STRIDE_MID + WALK_DX, [sq, sx] = WALK_SQ[k % 4];
    const d1 = walkY(k) - walkY(k - 1), d2 = walkY(k) - walkY(k - 2);
    return {
      pet: true, dx: WALK_DX, dy: walkY(k), sq, sx, tilt: -1.5 + walkRock(k),
      pouch: [-0.8 * walkRock(k - 1), -0.8 * d1],    // 嘴袋慢半拍:身體往下時嘴袋還在上面,往上時還在下面
      tuft: 3 - 1.4 * d2,                            // 呆毛再慢一拍
      wing: 1.5 * walkRock(k - 1),                   // 翅膀貼著身體輕晃
      eyes: 'open',
      feetAt: [[N + footA[0], footA[1]], [N + footB[0], footB[1]]],
    };
  });
  /* 跑步(6 格、每秒 12 張,靜止格 1):0 接觸(壓扁)、1 蹬地(拉長,後腳邊冒一小團煙)、2 騰空(兩腳都離地、地上留影子線)、3~5 換腳。
     整隻前傾約 15°(整隻往右挪 28,嘴尖才不出畫布);翅膀半張;嘴袋一直往後甩、呆毛往後倒;眉頭壓得更低。身後有速度線。
     一隻腳一圈 6 拍:0 接觸、1 蹬地(踩著,往右 20 = travel)、2 往後踢起來(離地)、3 收在肚子下、4 往前伸、5 準備落地;另一隻腳差 3 格 */
  const RUN_DX = 28;                                 // 前傾 15° 嘴尖會往左伸出去,整隻往右挪
  const RUN_N = 178;                                 // 前傾後兩隻髖在畫布上的中間
  const RUN_FOOT = [[-14, 0], [6, 0], [26, 21], [14, 18], [-6, 12], [-18, 12]];
  const RUN_BODY = [
    { dy: -2, sq: 0.93, sx: 1.035, tilt: -13, pouch: [16, -5], tuft: 26, wing: -26, fx: ['speed:1'] },
    { dy: -7, sq: 1.05, sx: 0.975, tilt: -16, pouch: [22, 4], tuft: 36, wing: -36, fx: ['speed:2', 'kick'] },
    { dy: -14, sq: 1.02, sx: 0.99, tilt: -15, pouch: [19, -1], tuft: 44, wing: -44, fx: ['speed:3', 'shadow'] },
  ];
  const run = RUN_FOOT.map((footA, k) => {
    const footB = RUN_FOOT[(k + 3) % 6], N = RUN_N;
    return Object.assign({
      pet: true, dx: RUN_DX, eyes: 'open', frown: 3, fan: 8, wingAt: [3, -4],
      feetAt: [[N + footA[0], footA[1]], [N + footB[0], footB[1]]],
    }, RUN_BODY[k % 3]);
  });
  /* 腳(走跑):腳掌在畫布上固定的位置(f.feetAt),髖跟著身體。遠的那隻先畫、細一點;
     抬起來的腳腳趾往下垂、縮一點(離地越高垂越多),最低的腳趾還在地面上方。
     離地 HEEL 以內是「腳跟抬起」:腳踝往上抬 lift、往後那根腳趾跟著腳跟抬,往前的兩根腳趾尖還貼在地上(整個腳掌只平移,不轉不縮)。
     踩著(含腳跟抬起)的腳線條抖動收小(PLANT_JIT 倍),腳掌每拍的位移跟 travel 差在 ±1 以內,看起來不滑 */
  const HEEL = 4, PLANT_JIT = 0.5;
  function strideLegs(ctx, r, f, affine) {
    [1, 0].forEach((i) => {
      const [x, lift] = f.feetAt[i], H = affine(STRIDE_HIPS[i]), w = i ? 0.88 : 1;
      const heel = lift > 0 && lift <= HEEL, j = lift <= HEEL ? PLANT_JIT : 1;
      const F = heel ? [x, GROUND] : [x, GROUND - lift], A = [x, GROUND - lift];   // F 腳趾的基準點、A 腳踝
      const up = heel ? 0 : Math.min(1, lift / 10), a = -30 * up * RAD, s = 1 - 0.4 * up;
      const T = (p) => { const q = rot([p[0] * s, p[1] * s], a); return [F[0] + q[0], F[1] + q[1]]; };
      const back = heel ? [F[0] + TOES[1][0], F[1] + TOES[1][1] - lift * 0.85] : T(TOES[1]);
      line(ctx, extend([H, A], 0, SMALL ? 0 : 2), r, LEG_W * w, 0.8 * j);
      if (SMALL) { line(ctx, [T(TOES[0]), A, back], r, TOE_W * w, 0.5 * j); return; }
      line(ctx, [T(TOES[0]), A, back], r, TOE_W * w, 0.8 * j);
      line(ctx, [A, T(TOES[2])], r, TOE2_W * w, 0.6 * j);
    });
  }
  /* 速度線:翅膀(半張時往右上翹)下面、屁股後面三條,[身體上的點(身體座標), 最長多長];右邊離畫布邊留 5 */
  const SPEED_LINES = [[[253, 176], 30], [[243, 207], 36], [[222, 231], 24]];

  /* ---------- 起飛、飛、落地、試飛失敗(takeoff、fly、land、flop) ----------
     長相照待機(外框、嘴袋、臉、呆毛、腳的畫法都是同一套),只多一樣新東西:飛的翅膀(長的、白色、尾端三片圓頭羽毛)。
     起飛三格、落地第 0 格、摔的第 0 格才畫遠的那隻翅膀(在身體後面,只露出一點);飛的時候只畫近的那隻(小尺寸才不亂)。
     每格多的欄位:fw 飛的翅膀 { a 往哪指(度,0 = 往後、負 = 往上、正 = 往下),len 長度倍數, bend 尾端多彎幾度(正 = 順時針),
     far 要不要畫遠的那隻 };fw2 遠的那隻另外給;feet 'stand' | 'tip' | 'reach' | 'tuck' | 'splay' | 'sit';
     tuck 腳收多少(0 往下垂、1 往後收平);legA、legL、toes 攤開的腳;splat、splatOut 嘴袋攤在地上多少、往前攤多遠 */

  /* 飛的翅膀,翼根在 (0, 0)、往 +x 伸(長 100 時):前緣(y 負的那邊)微微拱起,尾端三片圓頭羽毛往後扇開
     (最前面那片最長、順著翅膀伸出去,後面兩片一片比一片短、越來越往後緣斜,看起來是一把羽毛,不像手指),
     後緣幾個小波浪回到翼根。翼根兩端都藏在身體裡 */
  const FLY_WING = (() => {
    const lead = [[-8, -20], [8, -24.5], [28, -25.5], [48, -22.5], [62, -17.5], [70, -12.5]];
    const N1 = [76, -2.5], N2 = [71.5, 8], E = [62.5, 16.5];
    const tips = lobe(lead[lead.length - 1], N1, 27, -4)          // 最前面那片最長,順著翅膀
      .concat(lobe(N1, N2, 19, 22).slice(1))                        // 中間那片往後斜
      .concat(lobe(N2, E, 13, 46).slice(1));                        // 最後那片最短、最斜
    // 後緣:幾個小波浪(一根一根的羽毛),越靠翼根越淺
    const trail = [[55, 21], [49, 19], [42, 23], [35, 20.5], [27, 23.5], [19, 21], [10, 22.5], [-8, 20]];
    return lead.concat(tips.slice(1), trail);
  })();
  /* 翅膀中間那一道(覆羽的線):比 96 大時才畫 */
  const FLY_WING_MID = [[8, -4], [26, -7], [46, -6], [60, -2]];
  /* 肩膀(翼根)在身體上的位置:背的上半、右眼的右下方(翅膀才伸得出身體外面很多) */
  const SHOULDER = [206, 112];
  /* 把翅膀的點搬到畫面:span 往 a 度、前緣永遠朝頭(左)那邊;尾端照 bend 再彎(越靠尖端彎越多)。
     翅膀越長越寬一點(鵜鶘的翅膀又長又寬) */
  function flyWingMap(S, aDeg, L, bend) {
    const a = aDeg * RAD, d = [Math.cos(a), Math.sin(a)];
    const lead = aDeg <= 0 ? [Math.sin(a), -Math.cos(a)] : [-Math.sin(a), Math.cos(a)];
    const sx = L / 100, sy = 0.82 + 0.18 * Math.min(1.2, sx);
    return ([x, y]) => {
      const X = x * sx, Y = y * sy;
      const v = rot([d[0] * X - lead[0] * Y, d[1] * X - lead[1] * Y], (bend || 0) * RAD * Math.pow(Math.max(0, x) / 100, 2));
      return [S[0] + v[0], S[1] + v[1]];
    };
  }
  /* 畫一隻飛的翅膀(先塗白再描線)。far:遠的那隻(畫在身體後面,肩膀往右上挪、短一點;舉起來時再往後斜 10 度,從近的那隻後面露出來) */
  function flyWing(ctx, r, f, affine, th, far) {
    if (far && f.fw.far === false) return;
    const w = far ? (f.fw2 || f.fw) : f.fw;
    const k = far ? 0.9 : 1, L = 100 * (w.len || 1) * k;
    const aDeg = (far && !f.fw2 ? w.a + (w.a < 0 ? 10 : 6) : w.a) + th / RAD;   // 往下拍時遠的那隻再往下一點,藏在身體後面
    const S0 = affine(SHOULDER), S = far ? [S0[0] + 10, S0[1] - 6] : S0;
    const to = flyWingMap(S, aDeg, L, w.bend);
    const pts = FLY_WING.map(to);
    ctx.fillStyle = WHITE;
    fillPoly(ctx, pts);
    ctx.strokeStyle = INK;
    line(ctx, spline(pts, 6), r, 3.5, 0.8, true);
    if (!SMALL && !far) line(ctx, spline(FLY_WING_MID.map(to), 7), r, 2.2, 0.5);
  }
  /* 腳(起飛、飛、落地、摔)。feet:'stand' 站著(腳掌固定在待機的位置,身體怎麼挪都不滑)、'tip' 腳尖蹬地、
     'reach' 往前伸著地(腳掌也在待機的位置)、'tuck' 往後收(飛)、'splay' 摔的時候攤開、'sit' 坐著(照睡覺的畫法)。腳趾 96 以下只剩一筆 */
  const TUCK_HIPS = [[178, 233], [199, 229]];        // 收腳時的髖(肚子右下,腳才伸得出屁股)
  function toeFan(ctx, r, A, base, fan) {
    const T = ([deg, L]) => [A[0] + Math.cos((base + deg) * RAD) * L, A[1] + Math.sin((base + deg) * RAD) * L];
    if (SMALL) { line(ctx, [T(fan[0]), A, T(fan[2])], r, TOE_W, 0.5); return; }
    line(ctx, [T(fan[0]), A, T(fan[2])], r, TOE_W, 0.7);
    line(ctx, [A, T(fan[1])], r, TOE2_W, 0.5);
  }
  function airLegs(ctx, r, f, affine, th) {
    const mode = f.feet || 'stand';
    if (mode === 'sit') { legs(ctx, r, affine, 'sit', f.dx); return; }
    if (mode === 'tuck' || mode === 'splay') {
      const t = f.tuck === undefined ? 1 : f.tuck, thD = th / RAD;
      TUCK_HIPS.forEach((hp, i) => {
        const h = affine(hp);
        const ang = mode === 'splay' ? f.legA + i * 6 : thD + 84 - 66 * t + i * 4;
        const len = mode === 'splay' ? f.legL : 24 + 6 * t;
        const A = [h[0] + Math.cos(ang * RAD) * len, h[1] + Math.sin(ang * RAD) * len];
        line(ctx, extend([h, A], 0, 1), r, LEG_W, 0.7);
        toeFan(ctx, r, A, ang, f.toes || [[-30, 12], [-4, 13.5], [22, 10.5]]);
      });
      return;
    }
    LEGS.forEach(([hip, F]) => {
      const h = affine(hip);
      const T = (p) => [F[0] + p[0], GROUND + p[1]];
      if (mode === 'tip') {                                          // 腳跟抬起來,腳趾尖點地
        const A = [F[0] + 3, GROUND - 10];
        line(ctx, extend([h, A], 0, 1), r, LEG_W, 0.8);
        if (SMALL) { line(ctx, [T([-14, 0]), A, T([9, -6])], r, TOE_W, 0.5); return; }
        line(ctx, [T([-15, -0.4]), A, T([9, -6])], r, TOE_W, 0.7);
        line(ctx, [A, T([-6, 0.8])], r, TOE2_W, 0.5);
        return;
      }
      line(ctx, extend([h, F], 0, SMALL ? 0 : 2 + r() * 2), r, LEG_W, 0.8);
      const toes = mode === 'reach' ? [[-17, -5.5], [12.5, 0.6], [-10, 6]] : TOES;   // 往前伸:前面的腳趾翹起來,先用腳跟著地
      if (SMALL) { line(ctx, [T(toes[0]), F, T(toes[1])], r, TOE_W, 0.5); return; }
      line(ctx, [T(toes[0]), F, T(toes[1])], r, TOE_W, 0.8);
      line(ctx, [F, T(toes[2])], r, TOE2_W, 0.6);
    });
  }
  /* 嘴袋攤在地上(試飛失敗):嘴袋那一塊(嘴線下面、胸口左邊)越下面越往地面壓平,再往前(左)攤出去;嘴、臉、背不動 */
  function splat(body, s, out) {
    if (!s) return body;
    return (p) => {
      const q = body(p), w = smooth((p[1] - 116) / 84) * smooth((182 - p[0]) / 64) * s;
      return [q[0] - (out || 0) * Math.pow(w, 0.6), q[1] + Math.max(0, GROUND - 1.5 - q[1]) * w];   // 往前攤:中段就開始往外鼓,像攤開的一團
    };
  }

  /* 起飛(3 格、每秒 8 張,靜止格 0):蹲低、長翅膀往上舉(預備,停 2 拍)→ 腳尖蹬地、身體拉長、翅膀往下拍 → 離地、腳往後收、翅膀往上(接 fly 第 0 格)。
     電腦版 hop 只用第 1、2 格 */
  const takeoff = [
    { sq: 0.8, sx: 1.02, tilt: -2, dx: 5, eyes: 'squint', frown: 2, fw: { a: -58, len: 1.16, bend: 6 }, tuft: -8, pouch: [0, -4], hold: 2 },
    { sq: 1.12, sx: 0.95, dy: -6, tilt: 5, eyes: 'squeeze', feet: 'tip', fw: { a: 62, len: 1.2, bend: -14 }, tuft: 20, pouch: [0, 8] },
    { sq: 0.97, dy: -22, tilt: 2, dx: 4, eyes: 'squint', feet: 'tuck', tuck: 0.35, fw: { a: -56, len: 0.96, bend: 8 }, tuft: 10, pouch: [1, -3] },
  ].map((f) => Object.assign({ pet: true }, f));
  /* 飛(8 格,照 flyPlan 每秒 12 拍,第 k 格用 floor(k/2) 的線條,靜止格 0):身體壓扁成橫的(脖子縮起來、頭靠在背上)、往右挪(嘴尖不出畫布)、
     在畫布裡抬高(收起來的腳離地約 20)、長嘴平放在嘴袋上、腳往後收、眼睛半瞇的臭臉;
     下拍身體被推上去、壓扁,上拍往下沉;嘴袋和呆毛慢半拍(身體往上時往下墜、往下時往上甩)。
     0 翅膀最高、1 下拍中、2 下拍到底(身體抬)、3 上拍中(也當滑翔)、4 翅膀最高、5 下拍到底、6 收翅往下沉、7 大力拍救回(> <)。
     往下飛用第 0、1 格循環;試飛失敗用第 0~3 格往上、第 6 格往下掉 */
  const FLY_BASE = { pet: true, eyes: 'squint', feet: 'tuck', tuck: 1, sq: 0.9, sx: 1.05, tilt: -2, dx: 10, dy: -20 };
  const fly = [
    { fw: { a: -50, len: 1.12, bend: 4 }, sq: 0.93, dy: -18, tuft: 6, pouch: [1, -4] },                                      // 0 翅膀最高
    { fw: { a: 18, len: 0.76, bend: -14 }, sq: 0.9, dy: -22, tuft: 16, pouch: [0, 2] },                                       // 1 下拍中
    { fw: { a: 70, len: 1.2, bend: -12 }, sq: 0.86, sx: 1.06, dy: -28, tuft: 24, pouch: [0, 6] },                            // 2 下拍到底(身體抬)
    { fw: { a: -14, len: 0.8, bend: 8 }, sq: 0.93, dy: -22, tuft: 14, pouch: [1, 1] },                                       // 3 上拍中(滑翔也用這格)
    { fw: { a: -54, len: 1.18, bend: 6 }, sq: 0.94, dy: -18, tuft: 4, pouch: [1, -5] },                                      // 4 翅膀最高
    { fw: { a: 72, len: 1.22, bend: -14 }, sq: 0.84, sx: 1.06, dy: -30, tuft: 28, pouch: [0, 7] },                           // 5 下拍到底
    { fw: { a: 34, len: 0.62, bend: 8 }, sq: 1.03, sx: 0.99, tilt: -6, dy: -2, tuck: 0.6, tuft: -8, pouch: [1, -9], fx: ['fall'] },   // 6 收翅往下沉
    { fw: { a: 76, len: 1.2, bend: -12 }, sq: 0.82, sx: 1.07, dx: 12, dy: -26, eyes: 'squeeze', tuft: 30, pouch: [0, 8] },            // 7 大力拍救回
  ].map((f) => Object.assign({}, FLY_BASE, f, { fw: Object.assign({ far: false }, f.fw) }));   // 飛的時候不畫遠的那隻(小尺寸才不亂)
  /* 播放順序 [格, 抖動組, 這一拍的上下位移(螢幕 px;負 = 往上)]:拍兩下(0 1 2 3、4 5)、滑一段(3 停 2 拍);
     再拍一下、收翅往下沉(6 停 2 拍)、大力拍救回(7)。一圈 15 拍(1.25 秒),淨升 88(頭 12 拍淨升 83,小雞 80);
     pet-roam2 的 flyFrames 會等比放大 */
  const FLY_PLAN = [
    [0, 0, 3], [1, 0, -16], [2, 0, -20], [3, 0, 3], [4, 0, 3], [5, 0, -20], [3, 1, -6], [3, 1, -2],
    [0, 1, 3], [1, 1, -16], [2, 1, -18], [3, 1, 3], [6, 0, 6], [6, 0, 5], [7, 0, -16],
  ];
  /* 每一格建議的上下位移(螢幕 px,負 = 往上):下拍抬升、上拍和翅膀最高時下沉一點、第 6 格往下掉、第 7 格救回 */
  const FLY_RISE = [3, -16, -20, 3, 3, -20, 6, -16];
  /* 落地(4 格、每秒 8 張,靜止格 3):腳往前伸著地、翅膀往上張開煞車、嘴袋往前甩(身體還在後面)→ 壓扁冒煙 → 回彈、嘴袋往後甩 →
     收翅站好(停 2 拍,接 idle)。腳掌四格都在待機的位置;電腦版 hop 落地用第 0、1 格 */
  const land = [
    { sq: 1.04, sx: 0.98, tilt: 9, dx: 16, dy: -6, eyes: 'open', feet: 'reach', fw: { a: -86, len: 1.02, bend: -10 }, tuft: -22, pouch: [-9, -2] },
    { sq: 0.78, sx: 1.06, tilt: -2, dx: 10, eyes: 'squeeze', fw: { a: 40, len: 0.9, bend: 10, far: false }, tuft: 22, pouch: [-3, 10], fx: ['dust'] },
    { sq: 1.06, sx: 0.97, tilt: 3, eyes: 'open', wing: -18, wingAt: [4, -4], fan: 8, tuft: -14, pouch: [5, -6] },
    { eyes: 'open', tuft: 3, pouch: [0, 1], hold: 2 },
  ].map((f) => Object.assign({ pet: true }, f));
  /* 試飛失敗(4 格、每秒 8 張,靜止格 3):肚子朝下摔(頭朝下、翅膀一上一下亂張、嘴袋往上飛、腳往後翹、頭上往下掉的短線)→
     肚子著地壓扁、嘴袋啪地攤在地上、嘴袋前面和屁股後面各冒一團煙(停 2 拍)→ 嘴袋彈一下、眼睛擠成 > < → 坐起來斜眼瞄你(停 2 拍) */
  const flop = [
    { sq: 0.96, sx: 1.02, tilt: -14, dx: 30, dy: -12, eyes: 'shock', feet: 'splay', legA: -34, legL: 24,
      fw: { a: -84, len: 0.79, bend: 22 }, fw2: { a: -12, len: 0.86, bend: 18 }, tuft: -30, pouch: [6, -16], fx: ['fall'] },
    { sq: 0.6, sx: 1.06, tilt: -5, dx: 26, splat: 1, splatOut: 22, eyes: 'squeeze', feet: 'splay', legA: -6, legL: 26, toes: [[-84, 11], [-52, 12.5], [-20, 10]],
      fw: { a: -26, len: 0.72, bend: 10, far: false }, tuft: 30, fx: ['dustRear', 'puff'], hold: 2 },
    { sq: 0.68, sx: 1.05, tilt: -4, dx: 20, splat: 0.7, splatOut: 15, eyes: 'squeeze', feet: 'splay', legA: -14, legL: 24, toes: [[-80, 11], [-48, 12.5], [-16, 10]],
      fw: { a: -36, len: 0.74, bend: -10, far: false }, tuft: 10, pouch: [0, -5] },
    { sq: 0.92, tilt: 2, dx: 2, dy: 8, splat: 0.12, eyes: 'sideeye', feet: 'sit', wing: 12, tuft: -8, pouch: [0, 3], hold: 2 },
  ].map((f) => Object.assign({ pet: true }, f));

  /* ---------- 寵物姿勢的臉 ----------
     soft 的表情(96 以上)。眉毛跟 MOODS 一樣用待機的眉毛當底:[左眉 [內, 外], 右眉 [內, 外]] 各抬多少 */
  const PET_MOODS = {
    droop: [[9, -1], [9, -1]],        // 肚子餓:八字眉(內側抬高),還是那張臭臉
    droopblink: [[9, -1], [9, -1]],
    smug: [[-1, 1.5], [-1, 1.5]],     // 滿意但臭臉:V 字眉
    hmph: [[-2.5, 2], [-2.5, 2]],     // 哼:眉頭再壓一點
  };
  /* droop 眼皮半垂(上面一條往外側垂的眼皮,下面掛半個眼珠)、droopblink 閉眼(往下彎)、
     smug 瞇眼(平平的眼皮、下面半個眼珠)、hmph 閉眼哼(順著眉毛斜的一條線) */
  function softFace(ctx, r, kind) {
    const k = 1 + (INKW - 1) * 0.5, bw = 6 * PEN_W * (1 + (INKW - 1) * 0.6);
    ctx.fillStyle = INK; ctx.strokeStyle = INK;
    EYES.forEach((ex, i) => {
      const s = i ? -1 : 1;                                   // 往臉中間的方向
      const c = [ex, browUnder(i, ex, bw) + EYE_GAP + PUPIL[1] * k];   // 待機眼珠的中心
      const P = (pts) => pts.map(([u, v]) => [c[0] + u * k, c[1] + v * k]);
      /* 半垂的眼皮:先畫待機大小的眼珠,再用白色把上面那一截蓋掉,沿著蓋掉的邊畫一條眼皮線。lid:[外側, 中間, 內側] 的高度 */
      const lidded = (lid) => {
        pupil(ctx, r, [c[0] + s * 0.6, c[1] + 0.8], k);
        ctx.fillStyle = WHITE;
        fillPoly(ctx, P([[-s * 9, lid[0]], [0, lid[1]], [s * 9, lid[2]], [s * 9, -12], [-s * 9, -12]]));
        ctx.fillStyle = INK;
        line(ctx, P([[-s * 8.5, lid[0]], [0, lid[1]], [s * 8.5, lid[2]]]), r, 3.9, 0.4);
      };
      if (kind === 'droop') lidded([0.6, -1.6, -2.6]);              // 眼皮往外側垂(沒力氣)
      else if (kind === 'smug') lidded([-2.4, -0.4, 1.4]);          // 眼皮順著 V 字眉(瞇眼,滿意但臭臉)
      else if (kind === 'droopblink') line(ctx, P([[-s * 7.5, 1.5], [0, 3.6], [s * 7.5, 2.2]]), r, 3.6, 0.4);
      else if (kind === 'hmph') line(ctx, P([[-s * 7.5, -1.6], [0, 1.2], [s * 7.5, 2]]), r, 3.8, 0.4);
    });
    (PET_MOODS[kind] || PET_MOODS.smug).forEach(([dIn, dOut], i) => {
      const [a, b] = BROWS[i], inner0 = i ? a : b, outer0 = i ? b : a;
      taper(ctx, r, [inner0[0], inner0[1] - dIn], [outer0[0], outer0[1] - dOut], bw, bw * 0.72);
    });
  }
  /* soft 的表情(96 以下):跟 smallFace 一樣每隻眼睛一筆粗斜線(外側高、往臉中間壓低),表情只改這一筆和下面掛不掛半個眼珠 */
  function softSmallFace(ctx, r, kind) {
    const lw = Math.max(2.8 * 300 / SIZE, 6 * PEN_W * INKW * 0.6);
    const fat = (pts, w) => { const p = pts.map(([x, y]) => XF([x + (r() - 0.5) * 0.6, y + (r() - 0.5) * 0.6])); ctx.lineWidth = w; curve(ctx, p); ctx.stroke(); };
    const half = (m, rx, dy) => {
      const c = XF(m), h = [];
      for (let t = 0; t <= 180; t += 30) h.push([c[0] + Math.cos(t * RAD) * rx, c[1] + Math.sin(t * RAD) * dy]);
      ctx.beginPath(); h.forEach(([x, y], q) => (q ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    };
    ctx.strokeStyle = INK; ctx.fillStyle = INK;
    SMALL_EYES.forEach(([o, n], i) => {
      const s = i ? -1 : 1, m = [(o[0] + n[0]) / 2, (o[1] + n[1]) / 2];
      if (kind === 'glare') fat([[o[0], o[1] - 3], [n[0], n[1] + 3]], lw);
      else if (kind === 'hmph') fat([[o[0], o[1] + 2], [n[0], n[1] + 3]], lw);
      else if (kind === 'droopblink') fat([[o[0], o[1] + 8], [m[0], m[1] + 5], [n[0], n[1] + 1]], lw * 0.9);
      else if (kind === 'droop' || kind === 'smug') {
        const a = kind === 'droop' ? [o[0], o[1] + 9] : [o[0], o[1] + 2], b = kind === 'droop' ? [n[0], n[1] - 2] : [n[0], n[1] + 1];
        fat([a, b], lw);
        half([(a[0] + b[0]) / 2 + s * 2, (a[1] + b[1]) / 2 + lw * 0.3], Math.max(TINY ? 6.5 : 6, lw * 0.55), TINY ? lw * 0.5 + 6 : Math.max(7, lw * 0.65));
      } else fat([o, n], lw);
    });
  }
  /* 半瞇、嚇一下(96 以上):squint 眼皮壓在眉毛下面、只露出下半個眼珠(臭臉;frown 時眉頭再壓、眼睛跟著往下讓);
     shock 嚇一下(眼珠縮小、眉頭抬高,還是臭臉) */
  function lidFace(ctx, r, kind, frown) {
    const k = 1 + (INKW - 1) * 0.5, bw = 6 * PEN_W * (1 + (INKW - 1) * 0.6), fr = frown || 0;
    ctx.fillStyle = INK;
    EYES.forEach((ex, i) => {
      const lid = browUnder(i, ex, bw);
      const [[x0, y0], [x1, y1]] = BROWS[i], slope = (y1 - y0) / (x1 - x0), sa = Math.atan(slope);
      if (kind === 'shock') { pupil(ctx, r, [ex + (r() - 0.5) * 0.4, lid + EYE_GAP + 3 + PUPIL[1] * k * 0.7], k * 0.66); return; }
      const y = lid + EYE_GAP + 2.2 + fr * 0.5, half = [];
      for (let a = 0; a <= 180; a += 20) {
        const v = rot([Math.cos(a * RAD) * PUPIL[0] * k * 1.05, Math.sin(a * RAD) * PUPIL[1] * k * 0.78], sa);
        half.push([ex + v[0], y + v[1]]);
      }
      fillPoly(ctx, half);
      const c = Math.cos(sa) * 8 * k, s = Math.sin(sa) * 8 * k;
      line(ctx, [[ex - c, y - s + 0.4], [ex, y + 0.6], [ex + c, y + s + 0.4]], r, 3.6, 0.4);   // 眼皮:順著眉毛的斜度
    });
    const lift = kind === 'shock' ? [5, 2] : [-fr, fr * 0.5];   // [眉頭, 眉尾] 往上抬多少
    BROWS.forEach(([a, b], i) => {
      const outer = i ? b : a, inner = i ? a : b;
      taper(ctx, r, [inner[0], inner[1] - lift[0]], [outer[0], outer[1] - lift[1]], bw, bw * 0.72);
    });
  }
  /* 皺眉(96 以下,跑步):每隻眼睛一筆斜線,內側壓得更低;外側那端往臉中間收 4
     (前傾 15° 時左眼那筆會轉成跟上嘴的上緣接成一條線,收短才分得開) */
  function frownSmallFace(ctx, r, fr) {
    const lw = Math.max(2.8 * 300 / SIZE, 6 * PEN_W * INKW * 0.6);
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    SMALL_EYES.forEach(([o, n], i) => {
      const s = i ? -1 : 1;
      curve(ctx, [[o[0] + s * 4, o[1] + 1], [n[0], n[1] + fr * 0.7]].map(([x, y]) => XF([x + (r() - 0.5) * 0.6, y + (r() - 0.5) * 0.6])));
      ctx.stroke();
    });
  }
  /* 寵物姿勢的臉:新表情交給上面幾支;舊表情照舊交給 face。
     glare 皺眉瞪(待機的眼珠,眉頭壓低);eyes 是 open 又給了 frown 時眉頭往下壓(跑步) */
  const SOFT_EYES = ['droop', 'droopblink', 'smug', 'hmph', 'glare'];
  function petFace(ctx, r, f) {
    const kind = f.eyes || 'open', fr = f.frown || 0;
    if (kind === 'glare' && !SMALL) face(ctx, r, 'open', undefined, 3.5);
    else if (SOFT_EYES.indexOf(kind) >= 0) { if (SMALL) softSmallFace(ctx, r, kind); else softFace(ctx, r, kind); }
    else if (kind === 'squint' || kind === 'shock') { if (SMALL) smallFace(ctx, r, kind); else lidFace(ctx, r, kind, fr); }
    else if (fr && kind === 'open') { if (SMALL) frownSmallFace(ctx, r, fr); else face(ctx, r, 'open', undefined, fr); }
    else face(ctx, r, kind);
  }

  /* ---------- 寵物姿勢的特效 ----------
     都用同一支墨線、每格重抖,位置跟著身體(畫面座標)。舊的特效(sigh、dust、shadow…)照舊由 fx 畫;
     這裡的每一種收 (ctx, r, o),o = { k: { body, size }, f: 這一格, n: 冒號後面的數字, small: 96 以下 } */
  const PET_FX = {
    impact(ctx, r, o) {                // 嘴尖碰到地:兩邊各一條往外上方斜的短線
      const t = o.k.body(BEAK_TIP);
      line(ctx, [[t[0] - 5, t[1] - 5], [t[0] - 11, t[1] - 15]], r, 2.8, 0.5);
      line(ctx, [[t[0] + 8, t[1] - 1], [t[0] + 18, t[1] - 6]], r, 2.8, 0.5);
    },
    arc(ctx, r, o) {                   // 頭甩過去:嘴尖剛剛經過的地方留兩條弧線(以脖子為圓心;n = 1 頭剛往上甩、弧線在嘴尖下面,-1 往下甩、弧線在上面)
      const t = o.k.body(BEAK_TIP), c = o.k.body(NECK_PIVOT), a0 = Math.atan2(t[1] - c[1], t[0] - c[0]), R = Math.hypot(t[0] - c[0], t[1] - c[1]);
      [[14, 0.1, 0.42], [26, 0.14, 0.34]].forEach(([dr, s0, s1], j) => {
        if (o.small && j) return;
        const pts = [];
        for (let u = 0; u <= 4; u++) { const a = a0 - o.n * (s0 + (s1 - s0) * u / 4); pts.push([c[0] + Math.cos(a) * (R - dr), c[1] + Math.sin(a) * (R - dr)]); }
        line(ctx, pts, r, 2.4, 0.4);
      });
    },
    huff(ctx, r, o) {                  // 哼:上嘴靠嘴根那一段(鼻孔)往前上方噴出兩小段氣
      const b = o.k.body([78, 92]);
      line(ctx, [[b[0] - 5, b[1] - 5], [b[0] - 13, b[1] - 9], [b[0] - 20, b[1] - 9]], r, 2.6, 0.4);
      if (!o.small) line(ctx, [[b[0] - 1, b[1] - 11], [b[0] - 7, b[1] - 18], [b[0] - 13, b[1] - 20]], r, 2.4, 0.4);
    },
    speed(ctx, r, o) {                 // 跑步的速度線(身後,n 越大越長)
      SPEED_LINES.forEach(([p, len], i) => {
        if (o.small && i === 1) return;
        const q = o.k.body(p), x = q[0] + 7, L = Math.min(len * (0.55 + 0.15 * o.n), W - 5 - x);
        line(ctx, [[x, q[1]], [x + L * 0.5, q[1] + 0.6], [x + L, q[1] + 0.3]], r, 2.4, 0.5);
      });
    },
    kick(ctx, r, o) {                  // 蹬地那隻腳(這格離地 0)後面冒一小團煙:一個圓圓的小團,大的那邊在後面
      const foot = o.f.feetAt.filter(([, lift]) => !lift)[0];
      if (!foot) return;
      const x = foot[0] + 15, G = GROUND;
      line(ctx, [[x, G - 1], [x + 1.5, G - 7], [x + 6, G - 10.5], [x + 11, G - 9], [x + 13, G - 5.5], [x + 17.5, G - 8], [x + 21, G - 4.5], [x + 21.5, G - 0.5]], r, 2.4, 0.6);
      if (!o.small) line(ctx, [[x + 25, G - 12], [x + 30, G - 15]], r, 2.2, 0.5);
    },
    fall(ctx, r, o) {                  // 往下掉時頭頂和背上方的短直線
      [[96, 66], [250, 84]].forEach(([x, y], i) => {
        const p = o.k.body([x, y]);
        line(ctx, [[p[0], p[1] - 26 + i * 6], [p[0], p[1] - 8]], r, 2.4, 0.6);
      });
    },
    puff(ctx, r, o) {                  // 嘴袋攤地時前面冒的一團煙
      const x = Math.max(27, o.k.body([36, 214])[0] - 8);   // 最左那點離畫布邊留 7(62 寬線最粗時也不被切)
      line(ctx, [[x + 4, GROUND - 1], [x - 6, GROUND - 9], [x - 15, GROUND - 6], [x - 20, GROUND - 1]], r, 2.6, 1);
      if (!o.small) line(ctx, [[x - 4, GROUND - 15], [x - 11, GROUND - 22]], r, 2.2, 0.6);
    },
    dustRear(ctx, r, o) {              // 只有屁股那邊的落地煙(前面被攤開的嘴袋蓋住)
      const x = o.k.body([232, 230])[0] + 6;
      line(ctx, [[x, GROUND - 2], [x + 10, GROUND - 11], [x + 19, GROUND - 6], [x + 23, GROUND - 1]], r, 2.6, 1);
      if (!o.small) line(ctx, [[x + 4, GROUND - 16], [x + 10, GROUND - 22]], r, 2.2, 0.6);
    },
  };
  function petFx(ctx, r, f, k) {
    ctx.save();
    ctx.strokeStyle = INK; ctx.lineCap = ctx.lineJoin = 'round';
    const small = !!(k.size && k.size < 96);
    f.fx.forEach((e) => {
      const [name, arg] = e.split(':');
      if (Object.prototype.hasOwnProperty.call(PET_FX, name)) PET_FX[name](ctx, r, { k, f, n: +arg || 0, small });
    });
    ctx.restore();
  }

  /* ---------- hungry 肚子餓(照站長手繪草圖重畫:正面、攤在地上) ----------
     草圖在 寵物/參考/肚子餓_站長草圖.jpg。座標在草圖上量(線的中心),整張先擺正 4°(草圖整隻往右上歪:右眼、右翅、右邊身體底都比左邊高),
     再換成這裡的邏輯座標。只做工整化(線條順、左右合理),姿態和比例照草圖:
     - 身體:半圓頂,上面圓、底部平貼地(兩個下角圓圓地收進來),寬 178、高約寬的 0.69(像攤在地上的饅頭);看不到腳。
     - 呆毛:現有那撮(畫法不變),根在頭頂中間偏左一點,整撮往右倒、躺在頭頂上,大圈和右邊的小圈合起來像「3」。
     - 臉:八字眉(內端高、外端低,離眼睛一段);眼睛是一條粗的上眼皮(往外側斜下),下面掛實心半圓眼珠(貼著眼皮),右上一點白反光。
       臉在身體中線偏左 6(草圖長嘴往左下彎,臉跟著偏一點);兩隻眼睛擺成一樣高。
     - 長嘴:正面看縮成一條線,從兩眼之間偏左往下彎,經過嘴袋左上角,嘴尖點在地上。
     - 嘴袋:寬寬的碗,寬是身體的一半(草圖量 0.45,站長說嘴巴要寬一點,左右拉到 0.5);上緣斜斜一條(左低右高),
       下緣圓弧垂到身體底線下面(攤在身體前面的地上)。黃色蠟筆塗滿加墨線外框(同看書那隻嘴袋的畫法),中間幾條白色斜塗痕(空的)。
     - 翅膀:現有那隻(尾端三瓣、底邊一個凹口,畫法不變)攤在地上往外伸,根藏在身體後面(先畫翅膀再畫身體);
       左翅往左下斜、貼地,右翅從身體右側高一點的地方往右伸、比較平(照草圖,兩邊不對稱)。
     動作只動點不動筆粗:身體以底為準上下(sy)、左右(sx)伸縮,臉和呆毛跟著身體;嘴袋 lift 往上提(嘴尖跟著);
     翅膀 wing 尖端抬多少(底一直貼地);tuft 呆毛比平常多倒幾度;eyes:droop 半閉、meh 眼皮再垂一點、side 眼珠往右瞄+右眉挑高、blink 閉眼。 */
  const SKB = { cx: 150, bot: 244.5, rx: 89, ry: 97.5, cw: 25.6, ch: 25.5 };   // 身體:圓頂(半寬 rx、高 ry)+ 兩個下角(寬 cw、高 ch)
  function skBody(f) {
    const sx = f.sx || 1, sy = f.sy || 1;
    const B = { cx: SKB.cx, bot: SKB.bot, rx: SKB.rx * sx, ry: SKB.ry * sy, cw: SKB.cw * sx, ch: SKB.ch * sy };
    B.yw = B.bot - B.ch; B.top = B.yw - B.ry;
    const ky = (B.bot - B.top) / (SKB.ry + SKB.ch);
    B.at = ([x, y]) => [B.cx + (x - SKB.cx) * sx, B.bot + (y - SKB.bot) * ky];   // 第 0 格的點 → 這一格(底不動,跟著身體伸縮)
    B.dome = { cx: B.cx, cy: B.yw, rx: B.rx, ry: B.ry };                          // 圓頂 = ballPts 的上半圈
    return B;
  }
  /* 外框一圈:從底的中間往左,經過左下角、圓頂、右下角,回到底的中間(底的中間藏在嘴袋後面) */
  function skRing(B) {
    const out = [], xL = B.cx - B.rx + B.cw, xR = B.cx + B.rx - B.cw;
    for (let x = B.cx; x > xL; x -= 9) out.push([x, B.bot]);
    for (let t = 90; t > 0; t -= 15) out.push([xL - B.cw * Math.cos(t * RAD), B.yw + B.ch * Math.sin(t * RAD)]);
    ballPts(B.dome, 180, 360, 6).forEach((p) => out.push(p));
    for (let t = 15; t <= 90; t += 15) out.push([xR + B.cw * Math.cos(t * RAD), B.yw + B.ch * Math.sin(t * RAD)]);
    for (let x = xR - 9; x > B.cx; x -= 9) out.push([x, B.bot]);
    return out;
  }
  function skBodyDraw(ctx, r, B) {
    const ring = skRing(B);
    ctx.fillStyle = WHITE;
    fillPoly(ctx, ring);
    ctx.strokeStyle = INK;
    line(ctx, spline(ring.concat(ring.slice(0, 3)), 8), r, 4.4, 1.0, true);        // 一筆繞一圈,接頭多畫一點(接頭在底的中間)
    if (!TINY) {                                                                // 頭頂多描一次(偏上一點,同看書)
      const top = ballPts(B.dome, 222 + r() * 10, 310 - r() * 10, 6), n = top.length - 1;
      line(ctx, top.map(([x, y], i) => { const w = 0.3 + 0.7 * Math.sin(Math.PI * i / n); return [x + 0.8 * w, y - 2.8 * w]; }), r, 2.8, 0.9, true);
    }
  }
  /* 三個點對三個點的仿射(翅膀攤平用) */
  function affine3(P, Q) {
    const [[x0, y0], [x1, y1], [x2, y2]] = P, d = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1);
    const solve = (v0, v1, v2) => [(v0 * (y1 - y2) + v1 * (y2 - y0) + v2 * (y0 - y1)) / d, (v0 * (x2 - x1) + v1 * (x0 - x2) + v2 * (x1 - x0)) / d,
      (v0 * (x1 * y2 - x2 * y1) + v1 * (x2 * y0 - x0 * y2) + v2 * (x0 * y1 - x1 * y0)) / d];
    const a = solve(Q[0][0], Q[1][0], Q[2][0]), b = solve(Q[0][1], Q[1][1], Q[2][1]);
    return ([x, y]) => [a[0] * x + a[1] * y + a[2], b[0] * x + b[1] * y + b[2]];
  }
  /* 翅膀:現有翅膀(wingPts)的三個點(根 = 上緣起點、中間那片羽毛尖、根那邊 U 形的底)搬到草圖量的位置,其他點跟著(仿射,只動點)。
     根和 U 形的底都藏在身體裡面,露出來的是上緣、尾端三瓣和底邊(底邊的凹口就是草圖翅膀上那個「3」) */
  const SK_WING_PTS = wingPts(-22);   // 三瓣羽毛收攏一點(wingPts 的 fan 負的:每瓣短一點、方向集中),尖端圓一點,像草圖攤平的鰭
  const SK_WING_TIP = SK_WING_PTS.reduce((a, p) => (p[0] > a[0] ? p : a));
  const SK_WING_U = SK_WING_PTS.filter((p) => p[0] < 228).reduce((a, p) => (p[1] > a[1] ? p : a));
  const SK_WING = {
    R: [[224, 213], [281, 235.5], [220, 243]],     // 右翅:根、尖、U 形的底(根和 U 藏在身體裡)
    L: [[76, 214], [15, 243.7], [80, 243]],        // 左翅(左右翻過來)
  };
  function skWing(ctx, r, B, f, left) {
    const flip = ([x, y]) => (left ? [2 * WING_PIVOT[0] - x, y] : [x, y]);
    const grow = (B.rx - SKB.rx) * (left ? -1 : 1), up = f.wing || 0;
    const T = SK_WING[left ? 'L' : 'R'].map(([x, y], i) => [x + grow, y - [0.3, 1, 0][i] * up]);
    const m = affine3([SK_WING_PTS[0], SK_WING_TIP, SK_WING_U].map(flip), T);
    const pts = SK_WING_PTS.map((p) => m(flip(p)));
    ctx.fillStyle = WHITE;
    fillPoly(ctx, pts);
    ctx.strokeStyle = INK;
    line(ctx, spline(pts.concat([pts[0]]), 5), r, 3.4, 0.7, true);
  }
  /* 呆毛:現有那撮的兩個圈(TUFT1 大圈、TUFT2 小圈,線的粗細、塗白、根部多畫進頭裡都照 tuft())攤平躺在頭頂上:
     大圈壓扁拉長成一頂往右的帽子(M1:x' = a x + b y、y' = c x + d y,在草圖的帽子上量了 8 個點擬合),
     小圈搬到帽子右端下面(A2:仿射),兩個圈的右端合起來就是草圖的「3」。根在頭頂、中線往左 dx。
     在身體之前畫:伸進頭裡的那半被身體蓋住,帽子下面看得到頭頂那條線(草圖也是)。
     f.tuft:正的塌下去(帽子壓低)、負的彈起來(帽子抬高)。96 以下整撮放大一點、線細一點(同 tuft() 的小尺寸規則) */
  const SK_TUFT = { dx: -16, M1: [2.137, -0.099, 0.235, 0.463], A2: [[1.025, 0.146, 21.025], [0.253, 0.902, 6.631]] };
  function skTuftBase(B) {
    const dx = SK_TUFT.dx * B.rx / SKB.rx, c = Math.pow(Math.abs(dx) / B.rx, 1 / 0.92);
    return [B.cx + dx, B.yw - B.ry * Math.sqrt(1 - c * c) + 0.4];
  }
  function skTuft(ctx, r, B, f) {
    const base = skTuftBase(B), g = SMALL ? 1.2 : 1, fy = 1 - (f.tuft || 0) * 0.018, fx = 1 + (f.tuft || 0) * 0.004;
    const put = (u, v) => [base[0] + u * g * fx, base[1] + (v < 0 ? v * fy : v) * g];   // 只有頭頂上面那半跟著塌、彈
    const M = SK_TUFT.M1, A = SK_TUFT.A2;
    const a = spline(TUFT1.map(([x0, y0]) => { const x = x0 * TUFT_K, y = y0 * TUFT_K; return put(M[0] * x + M[1] * y, M[2] * x + M[3] * y); }), 7);
    const b = spline(TUFT2.map(([x0, y0]) => { const x = x0 * TUFT_K, y = y0 * TUFT_K; return put(A[0][0] * x + A[0][1] * y + A[0][2], A[1][0] * x + A[1][1] * y + A[1][2]); }), 6);
    const wk = TINY ? 0.6 : SMALL ? 0.78 : 1;
    ctx.fillStyle = WHITE;
    fillPoly(ctx, a); fillPoly(ctx, b);
    ctx.strokeStyle = INK;
    line(ctx, extend(a, 3 + r() * 2, 0), r, 3.5 * wk, 0.9, true);
    line(ctx, b, r, 3.3 * wk, 0.8, true);
  }
  /* 臉(第 0 格的畫面座標;左右對稱,中線 x)。brow、lid 是 [離中線多遠, 多高];pupil:[眼珠中心離中線, 半寬, 從眼皮往下多深] */
  const SKF = {
    x: 144,
    brow: [[14, 158.3], [30.4, 170.4]],                // 眉毛 [內, 外]:內端高、外端低(八字)
    lid: [[20.8, 175.7], [36.1, 181], [49.5, 184.3]],  // 上眼皮 [內, 中, 外]:往外側斜下
    pupil: [32.3, 8.6, 17.5],
  };
  const SK_LID_A = Math.atan2(SKF.lid[2][1] - SKF.lid[0][1], SKF.lid[2][0] - SKF.lid[0][0]);
  const skLidY = (d) => {                               // 眼皮在離中線 d 的地方有多高(折線內插,兩頭往外延)
    const L = SKF.lid, i = d < L[1][0] ? 0 : 1, [a, b] = [L[i], L[i + 1]];
    return a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]);
  };
  const SK_EYES = { droop: {}, meh: { drop: 2.5 }, side: { look: 4.5, browR: [3, 9] }, blink: { shut: true } };
  function skFace(ctx, r, B, f) {
    const e = SK_EYES[f.eyes] || SK_EYES.droop, drop = e.drop || 0, look = e.look || 0;
    if (SMALL) { skSmallFace(ctx, r, B, e); return; }
    const k = 1 + (INKW - 1) * 0.5, bw = 6 * PEN_W * (1 + (INKW - 1) * 0.6);
    ctx.fillStyle = INK; ctx.strokeStyle = INK;
    [-1, 1].forEach((sd) => {                                    // -1 左眼、1 右眼
      const P = ([d, y]) => B.at([SKF.x + sd * d, y]);
      const [li, lm, lo] = SKF.lid.map(([d, y]) => P([d, y + drop]));
      if (e.shut) {
        line(ctx, [lo, [lm[0], lm[1] + 3.2], [li[0], li[1] + 1.5]], r, 4.4, 0.4);   // 閉眼:眼皮閉成一條往下彎的線
      } else {
        // 眼珠:半個橢圓,平的一邊貼著眼皮(順著眼皮斜),圓的一邊往下垂;look 往右瞄
        const [pd, prx, pdp] = SKF.pupil, d = pd + sd * look, sa = sd * SK_LID_A;
        const c = P([d, skLidY(d) + drop]), dp = (pdp - drop) * k, rx = prx * k, half = [];
        for (let a = 0; a <= 180; a += 20) { const v = rot([Math.cos(a * RAD) * rx, Math.sin(a * RAD) * dp], sa); half.push([c[0] + v[0], c[1] + v[1]]); }
        ctx.fillStyle = INK;
        fillPoly(ctx, half);
        const h = rot([rx * 0.42, dp * 0.4], sa), hr = 1.8 * k, dot = [];  // 右上一點白反光
        for (let a = 0; a < 360; a += 45) dot.push([c[0] + h[0] + Math.cos(a * RAD) * hr, c[1] + h[1] + Math.sin(a * RAD) * hr]);
        ctx.fillStyle = WHITE;
        fillPoly(ctx, dot);
        ctx.fillStyle = INK;
        taper(ctx, r, li, lo, bw * 1.2, bw * 0.78);                       // 粗的上眼皮:內側粗、往外側收細
      }
      const lift = sd > 0 && e.browR ? e.browR : [0, 0];                    // [內, 外] 往上抬多少(挑眉)
      const [bi, bo] = SKF.brow;
      taper(ctx, r, P([bi[0], bi[1] - lift[0]]), P([bo[0], bo[1] - lift[1]]), bw, bw * 0.72);
    });
  }
  /* 96 以下的臉(沿用現有小尺寸的規則):每隻眼睛的眉毛和眼皮合成一筆粗斜線(外側低、往臉中間抬高,八字),下面掛半個眼珠 */
  function skSmallFace(ctx, r, B, e) {
    const lw = Math.max(2.8 * 300 / SIZE, 6 * PEN_W * INKW * 0.6), drop = e.drop || 0, look = e.look || 0;
    const fat = (pts, w) => { const p = pts.map(([x, y]) => [x + (r() - 0.5) * 0.6, y + (r() - 0.5) * 0.6]); ctx.lineWidth = w; curve(ctx, p); ctx.stroke(); };
    ctx.strokeStyle = INK; ctx.fillStyle = INK;
    [-1, 1].forEach((sd) => {
      const P = ([d, y]) => B.at([SKF.x + sd * d, y]);
      const lift = sd > 0 && e.browR ? e.browR[1] * 0.5 : 0;
      const o = P([SKF.lid[2][0] - 2, SKF.lid[2][1] - 2 + drop - lift]), n = P([SKF.lid[0][0] - 3, SKF.lid[0][1] - 9 + drop * 0.5 - lift]);
      if (e.shut) { const m = [(o[0] + n[0]) / 2, (o[1] + n[1]) / 2 + 4]; fat([[o[0], o[1] + 2], m, [n[0], n[1] + 3]], lw * 0.9); return; }
      fat([o, n], lw);
      const t = 0.55 + sd * look / 40, c = [o[0] + (n[0] - o[0]) * t + sd * look * 0.4, o[1] + (n[1] - o[1]) * t + lw * 0.3];
      const rx = Math.max(7, lw * (TINY ? 0.6 : 0.75)), dy = (TINY ? lw * 0.55 + 7 : Math.max(9.5, lw * 1.05)) * (drop ? 0.8 : 1), h = [];   // 眼珠比現有的小臉大一點(草圖眼珠是重點)
      for (let a = 0; a <= 180; a += 30) h.push([c[0] + Math.cos(a * RAD) * rx, c[1] + Math.sin(a * RAD) * dy]);
      ctx.beginPath(); h.forEach(([x, y], q) => (q ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    });
  }
  /* 嘴袋外框一圈(第 0 格):左上角 → 上緣往右上 → 右邊圓頭 → 碗底 → 左下回到左上角 */
  const SK_POUCH = [[108.3, 235.7], [119.2, 230.8], [132.7, 224.9], [146, 219.8], [159.3, 216.1], [172.4, 214.7], [180.5, 214.9], [189.3, 217.3],
    [195.5, 222.2], [197.3, 228.4], [195.1, 236.5], [189.6, 245.2], [181.6, 254.9], [172, 263.1], [160.2, 269], [147, 271.1], [135.7, 269.6],
    [126.4, 264.6], [119.7, 256.9], [114.7, 249.2], [111.1, 242.4]];
  const SK_POUCH_SPILL = [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.5, 0.5, 0.5, 0.6, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 1.5, 2.5, 2.5, 2]; // 每一點那邊可以塗出去多少
  const SK_POUCH_C = 152.8;
  /* 碗底最低只到 low:畫得很小時(走動那隻 75~90 px)一個螢幕像素等於 3~4 個邏輯單位,碗底的墨線(含筆粗的一半、抖動)會碰到畫布最下面一排;
     留一排半螢幕像素。96 以上 low 比碗底低,一個點都不動 */
  const skPouchLow = (size) => (size ? H - 1.5 * W / size - 4.2 * PEN_W * INKW / 2 - 0.9 : Infinity);
  const skPouchPts = (f, size) => { const low = skPouchLow(size); return SK_POUCH.map(([x, y]) => [SK_POUCH_C + (x - SK_POUCH_C) * (1 + (f.spread || 0)), Math.min(y - (f.lift || 0), low)]); };
  function skPouch(ctx, r, size, f) {
    const P = skPouchPts(f, size), n = P.length;
    const area = P.map(([x, y], i) => [x, y, SK_POUCH_SPILL[i]]);
    ctx.fillStyle = WHITE;
    fillPoly(ctx, area);
    pouchFill(ctx, r, size, area, 10.5, [P[0], P[n - 1], P[n - 2], P[n - 3], P[n - 4]]);   // 毛邊在左下那段
    skStreaks(ctx, r, P);
    ctx.strokeStyle = INK;
    line(ctx, extend(spline(P.concat([P[0]]), 7), 0, 2), r, 4.2, 0.9, true);              // 一筆從左上角繞一圈,接頭多畫一點
    return P;
  }
  /* 嘴袋中間幾條白色斜塗痕(草圖裡塗滿的墨中間留下的白縫):往右上斜約 60°,一條一條排開,兩頭離邊夠遠 */
  function skStreaks(ctx, r, P) {
    const n = TINY ? 2 : SMALL ? 3 : 5, xs = P.map((p) => p[0]), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    const poly = P.map(([x, y]) => [x, y, 0]), pad = SMALL ? 7 : 5;
    ctx.save();
    ctx.strokeStyle = WHITE;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.8, 2.4 * (1 + (INKW - 1) * 0.3));
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * (n > 1 ? 0.34 + 0.4 * i / (n - 1) : 0.5) + (r() - 0.5) * 3;
      const ch = chord(poly, [x, 0], [0, 1]);
      if (!ch) continue;
      const ang = -(56 + r() * 10) * RAD, d = [Math.cos(ang), Math.sin(ang)];
      const c = [x, ch[0] + (ch[1] - ch[0]) * (0.55 + (r() - 0.5) * 0.12)], g = chord(poly, c, d);
      if (!g) continue;
      const L = Math.min(16, (g[1] - g[0]) - 2 * pad), mid = (g[0] + g[1]) / 2;
      if (L < 4) continue;
      const bw = (r() - 0.5) * 2.4;
      const pts = [-1, -0.5, 0, 0.5, 1].map((u) => { const s = mid + u * L / 2; return [c[0] + d[0] * s - d[1] * bw * (1 - u * u), c[1] + d[1] * s + d[0] * bw * (1 - u * u)]; });
      curve(ctx, pts);
      ctx.stroke();
    }
    ctx.restore();
  }
  /* 長嘴(一條線):上端跟著臉,下端跟著嘴袋(提起來時嘴尖也離地) */
  const SK_BEAK = [[130.7, 186.7], [123.2, 203], [116, 217.6], [110.6, 230.5], [107.6, 239.6], [105.2, 246.9]];
  function skBeak(ctx, r, B, f) {
    const n = SK_BEAK.length - 1, lift = f.lift || 0;
    const pts = SK_BEAK.map((p, i) => {
      const a = B.at(p), t = i / n;
      return [a[0] * (1 - t) + p[0] * t, a[1] * (1 - t) + (p[1] - lift) * t];
    });
    ctx.strokeStyle = INK;
    line(ctx, extend(spline(pts, 8), 1, 1), r, 4.4, 1.0, true);
  }
  /* 嘆氣(畫法同 fx 的 sigh:一圈 + 一小段線,同樣的線粗):從嘴尖(貼地那頭)往左邊冒出來,n 越大越遠、越大;
     放在嘴袋左下、身體底線下面的地上(放在身體前面會像第三隻眼睛或單眼鏡),那段線連回嘴尖 */
  const SK_SIGH = [104, 249];
  function skSigh(ctx, r, n, lift) {
    const S = [SK_SIGH[0], SK_SIGH[1] - lift], x = S[0] - 9 - 8 * n, y = S[1] + 6 + 2.5 * n, s = 5 + 3 * n, ring = [];
    for (let i = 0; i <= 12; i++) ring.push([x + Math.cos(i / 12 * Math.PI * 2) * s, y + Math.sin(i / 12 * Math.PI * 2) * s * 0.8]);
    ctx.strokeStyle = INK;
    line(ctx, ring, r, 2.8, 0.5);
    line(ctx, [[x + s + 2.5, y - 2], [S[0] - 2, S[1] + 2]], r, 2.6, 0.4);
  }
  function drawSketchHungry(ctx, f, seed, size) {
    const rb = rng(seed), rp = rng(seed + 7919), rw = rng(seed + 15887), re = rng(seed + 31891);
    const B = skBody(f);
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.fillStyle = INK;
    XF = ID;
    skWing(ctx, rw, B, f, true);                                    // 翅膀先畫,根被身體蓋住
    skWing(ctx, rw, B, f, false);
    skTuft(ctx, rb, B, f);                                          // 呆毛也先畫:躺在頭頂上,伸進頭裡的那半被身體蓋住
    skBodyDraw(ctx, rb, B);
    skFace(ctx, rb, B, f);
    skPouch(ctx, rp, size, f);
    skBeak(ctx, rb, B, f);
    (f.fx || []).forEach((e) => { const [name, n] = e.split(':'); if (name === 'sigh') skSigh(ctx, re, +n || 1, f.lift || 0); });
    ctx.restore();
  }
  /* 8 格、基準 8 時每秒 4 張、靜止格 0、第 6 格停 2 拍(跟側面版一樣)。
     0 草圖本身(攤著、半閉眼)→ 1、2 吸氣(身體鼓一點、頭頂抬一點、嘴袋跟著提起一點、翅膀尖抬一點)→
     3、4 嘆氣(攤回去更扁、嘴袋落回地上、嘴邊冒一團氣、呆毛塌下去)→ 5 呆毛回彈 → 6 眼珠往右瞄、右眉挑高(停 2 拍)→ 7 眨眼 */
  const hungry = [
    { eyes: 'droop' },
    { sx: 1.008, sy: 1.035, lift: 1.5, wing: 1.2, tuft: -5, eyes: 'droop' },
    { sx: 1.015, sy: 1.07, lift: 3, wing: 2.5, tuft: -9, eyes: 'droop' },
    { sx: 1.018, sy: 0.965, wing: -0.5, tuft: 14, eyes: 'meh', fx: ['sigh:1'] },
    { sx: 1.03, sy: 0.935, spread: 0.02, wing: -1, tuft: 22, eyes: 'meh', fx: ['sigh:2'] },
    { sx: 1.006, sy: 0.985, tuft: -10, eyes: 'droop' },
    { tuft: 3, eyes: 'side', hold: 2 },
    { eyes: 'blink' },
  ].map((f) => Object.assign({ pet: true, front: true }, f));

  /* ---------- 過場:側面站著 ↔ 正面攤平(肚子餓)----------
     2026-12-03 站長:照動畫補幀的方式做,不能拿別的圖插進去;否決的圖(原本側面坐扁的餓肚子格)就是廢棄。做法(pose to pose):
     - 兩張關鍵格:A 側面站著(走路、待機的站姿)、B 正面攤平(hungry 第 0 格)。
     - 中間格是兩張關鍵格「之間」的畫,用同一支筆重畫:身體一圈、上嘴、嘴袋、眉眼、兩邊翅膀、呆毛、腳各自從 A 的位置移到 B 的位置,
       每個部位在兩張圖上取同樣多的點、一點對一點移過去(不是把畫好的圖縮放,也不是淡入淡出)。
     - 先轉過來、再沉下去(TURN_T):嘴先往臉這邊縮短(嘴尖橫著移,像把頭轉向你;turn 0→0.6),嘴和嘴袋之後才往下掉(drop 0.25→0.9),臉也是左右先動、上下後動;
       腳要到 0.5 才開始收、0.9 收完。所以前半段每一格都是「站著、正在轉過來」,不會出現側面坐在地上、頭垂到地的樣子(那是被否決的那張)。
       嘴尖走的是先橫後直的弧線;上嘴的上端一直接在臉上、下端跟著嘴袋,途中上嘴只會比兩張關鍵格短,不會變成一條長線。
     - 另一邊的翅膀從身體後面、跟這一邊翅膀對稱的位置滑出來,兩邊一起往下攤平;呆毛慢一點(0.2→0.95),根一直長在頭頂上。
     - 眼睛:預備的第二格閉上,整段中間格都閉著(線的位置從 A 的眨眼移到 B 的閉眼),落地回彈時才張開——只閉一次、張一次,不閃。
     - 前後各有預備與過頭:往下 = 先洩氣往下沉 → 往後仰拉高(閉眼)→ 掉(每格多掉一點)→ 著地壓扁 → 回彈 → 落定;
       往上 = 往下壓 → 撐 → 站起來(先快後慢)→ 拉過頭 → 回一點。預備與站起來用側面的畫法、著地與撐用正面的畫法,只改伸縮與角度。 */
  const mix = (a, b, u) => a + (b - a) * u;
  const mixP = (A, B, u) => [mix(A[0], B[0], u), mix(A[1], B[1], u)];
  const mixL = (A, B, u) => A.map((p, i) => mixP(p, B[i], u));
  const win = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  /* 把折線照長度平均取 n 個點(closed:頭尾相接的一圈,不重複起點) */
  function resample(pts, n, closed) {
    const P = closed ? pts.concat([pts[0]]) : pts, L = [0];
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const T = L[L.length - 1], out = [];
    for (let k = 0, j = 1; k < n; k++) {
      const d = T * k / (closed ? n : n - 1);
      while (j < L.length - 1 && L[j] < d) j++;
      out.push(mixP(P[j - 1], P[j], (d - L[j - 1]) / ((L[j] - L[j - 1]) || 1)));
    }
    return out;
  }
  const TURN_N = 72;                                 // 身體一圈取幾個點
  const TURN_CHEST = [[86.5, 213], [82.5, 197], [80.5, 179], [81.5, 159], [85, 139], [91, 119], [100, 99]];   // 胸口到額頭那一段(站著時藏在嘴袋和上嘴後面,轉過來才露出來)
  const TURN_T = { turn: [0, 0.6], drop: [0.25, 0.9], body: [0, 1], faceX: [0, 0.6], faceY: [0.2, 0.9], legs: [0.5, 0.9], wing: [0.1, 0.85], tuft: [0.2, 0.95] };
  const TURN_MIRROR = 185;                           // 另一邊翅膀一開始藏在哪:這一邊的翅膀對這條直線翻過去(整個在身體裡面,看不到)
  const TURN_BEHIND = 0.75;                          // t 過了這裡,這一邊的翅膀也改成先畫(根被身體蓋住,跟正面那張一樣)
  let TK = null;
  function turnKeys() {
    if (TK) return TK;
    const up = ([x, y]) => [x, y + DROP];            // 站著(不伸縮、不轉)時的畫面座標;整隻挪的 dx 畫的時候再加
    const B0 = skBody({});
    const bodyA = resample(spline(OUT_REST.concat(TURN_CHEST), 6).map(up), TURN_N, true);
    const ring = resample(spline(skRing(B0), 6), TURN_N, true);
    /* 兩圈的起點對齊:各自縮到同樣大小後,找點對點距離總和最小的那個起點 */
    const unit = (L) => {
      const xs = L.map((p) => p[0]), ys = L.map((p) => p[1]), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      return L.map(([x, y]) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)]);
    };
    const uA = unit(bodyA), uB = unit(ring);
    let best = 0, bestD = Infinity;
    for (let s = 0; s < TURN_N; s++) {
      let d = 0;
      for (let i = 0; i < TURN_N; i++) { const q = uB[(i + s) % TURN_N]; d += (uA[i][0] - q[0]) * (uA[i][0] - q[0]) + (uA[i][1] - q[1]) * (uA[i][1] - q[1]); }
      if (d < bestD) { bestD = d; best = s; }
    }
    const bodyB = bodyA.map((_, i) => ring[(i + best) % TURN_N]);
    /* 嘴和嘴袋:用「嘴的下緣」當尺(S 嘴尖那頭、E 另一頭),上嘴、下緣、碗都換成相對於這把尺的座標再一點對一點移 */
    const local = (S, E) => { const L = Math.hypot(E[0] - S[0], E[1] - S[1]), a = Math.atan2(E[1] - S[1], E[0] - S[0]); return (p) => { const v = rot([p[0] - S[0], p[1] - S[1]], -a); return [v[0] / L, v[1] / L]; }; };
    const SA = up(BEAK_LOW_PTS[0]), EA = up(BEAK_LOW_PTS[3]), SB = SK_POUCH[0], EB = SK_POUCH[7];
    const lA = local(SA, EA), lB = local(SB, EB);
    const m = affine3([SK_WING_PTS[0], SK_WING_TIP, SK_WING_U], SK_WING.R);
    const flip = ([x, y]) => [2 * WING_PIVOT[0] - x, y];
    const mL = affine3([SK_WING_PTS[0], SK_WING_TIP, SK_WING_U].map(flip), SK_WING.L);
    TK = {
      bodyA, bodyB, SA, EA, SB, EB,
      rimA: resample(BEAK_LOW.map(up), 12).map(lA), rimB: resample(spline(SK_POUCH.slice(0, 8), 5), 12).map(lB),
      bowlA: resample(BOWL.map(up), 24).map(lA), bowlB: resample(spline(SK_POUCH.slice(7).reverse(), 5), 24).map(lB),   // 碗:左上 → 碗底 → 右上
      topA: resample(BEAK_TOP.map(up), 10).map(lA), topB: resample(spline(SK_BEAK.slice().reverse(), 5), 10).map(lB),   // 上嘴:嘴尖 → 接臉的那頭
      wingA: WING.map(up), wingB: SK_WING_PTS.map(m),
      wingLA: WING.map(up).map(([x, y]) => [2 * TURN_MIRROR - x, y]), wingLB: SK_WING_PTS.map((p) => mL(flip(p))),
      tuftB: skTuftBase(B0),
    };
    return TK;
  }
  /* 一圈折線在 x 這條直線上最高的那一點(呆毛的根要一直長在頭頂上);x 在圈外時回最高點的高度 */
  function topAt(ring, x) {
    let y = Infinity;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
      y = Math.min(y, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]));
    }
    return y === Infinity ? Math.min.apply(null, ring.map((p) => p[1])) : y;
  }
  /* 中間格的臉:眉毛從 A 的 V 字移到 B 的八字;眼睛整段閉著,那條線的位置、彎度、粗細從 A 的眨眼移到 B 的閉眼。
     96 以下每隻眼睛一筆粗線(同兩張關鍵格的小臉),一樣從 A 移到 B */
  function turnFace(ctx, r, ux, uy, dx) {
    const k = 1 + (INKW - 1) * 0.5, bw = 6 * PEN_W * (1 + (INKW - 1) * 0.6), u = (ux + uy) / 2;
    const mixP = (A, B) => [mix(A[0], B[0], ux), mix(A[1], B[1], uy)], mixL = (A, B) => A.map((p, i) => mixP(p, B[i]));   // 左右跟著轉、上下跟著沉
    ctx.fillStyle = INK; ctx.strokeStyle = INK;
    if (SMALL) {
      const lw = Math.max(2.8 * 300 / SIZE, 6 * PEN_W * INKW * 0.6);
      SMALL_EYES.forEach(([o, n], i) => {
        const sd = i ? 1 : -1;
        const a = mixP([o[0] + dx, o[1] + DROP + 4], [SKF.x + sd * (SKF.lid[2][0] - 2), SKF.lid[2][1]]);
        const b = mixP([n[0] + dx, n[1] + DROP + 2], [SKF.x + sd * (SKF.lid[0][0] - 3), SKF.lid[0][1] - 6]);
        ctx.lineWidth = lw * 0.9;
        curve(ctx, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 4 * u], b].map(([x, y]) => [x + (r() - 0.5) * 0.6, y + (r() - 0.5) * 0.6]));
        ctx.stroke();
      });
      return;
    }
    [0, 1].forEach((i) => {
      const sd = i ? 1 : -1, [[x0, y0], [x1, y1]] = BROWS[i], slope = (y1 - y0) / (x1 - x0);
      const ex = EYES[i] + dx, bl = browUnder(i, EYES[i], bw) + DROP + 3, o6 = -sd * 6 * k;
      const [li, lm, lo] = SKF.lid.map(([d, y]) => [SKF.x + sd * d, y]);
      const A3 = [[ex + o6, bl + o6 * slope], [ex, bl + 3.5 * k], [ex - o6, bl - o6 * slope]];   // A 的眨眼線:外側 → 中間 → 內側
      const B3 = [lo, [lm[0], lm[1] + 3.2], [li[0], li[1] + 1.5]];                               // B 的閉眼線
      line(ctx, mixL(A3, B3), r, mix(3.2, 4.4, u), 0.4);
      const inA = i ? [x0, y0] : [x1, y1], outA = i ? [x1, y1] : [x0, y0];
      const inB = [SKF.x + sd * SKF.brow[0][0], SKF.brow[0][1]], outB = [SKF.x + sd * SKF.brow[1][0], SKF.brow[1][1]];
      taper(ctx, r, mixP([inA[0] + dx, inA[1] + DROP], inB), mixP([outA[0] + dx, outA[1] + DROP], outB), bw, bw * 0.72);
    });
  }
  /* 中間格各部位的位置(只算點,不畫;測試也量這裡)。t:0 = A(站著)、1 = B(攤平);dx:A 那一格整隻挪多少 */
  function turnGeom(t, dx) {
    const K = turnKeys(), sh = ([x, y]) => [x + dx, y], U = (name) => win(t, TURN_T[name][0], TURN_T[name][1]);
    const uB = U('body'), uTurn = U('turn'), uDrop = U('drop'), uK = (uTurn + uDrop) / 2, uFx = U('faceX'), uFy = U('faceY'), uW = U('wing');
    const ring = mixL(K.bodyA.map(sh), K.bodyB, uB);
    /* 下緣這把尺:嘴尖那頭 S 先橫著往臉這邊移(轉過來,嘴變短)、之後才往下掉;另一頭 E 跟著往下掉 */
    const SA = sh(K.SA), EA = sh(K.EA);
    const S = [mix(SA[0], K.SB[0], uTurn), mix(SA[1], K.SB[1], uDrop)], E = mixP(EA, K.EB, uDrop);
    const L = Math.hypot(E[0] - S[0], E[1] - S[1]), ang = Math.atan2(E[1] - S[1], E[0] - S[0]);
    const put = ([x, y]) => { const q = rot([x * L, y * L], ang); return [S[0] + q[0], S[1] + q[1]]; };
    const rim = mixL(K.rimA, K.rimB, uK).map(put), bowl = mixL(K.bowlA, K.bowlB, uK).map(put);
    let top = mixL(K.topA, K.topB, uK).map(put);
    const base = [mix(J[0] + dx, SK_BEAK[0][0], uFx), mix(J[1] + DROP, SK_BEAK[0][1], uFy)], n = top.length - 1, off = [base[0] - top[n][0], base[1] - top[n][1]];
    top = top.map(([x, y], i) => { const w = Math.pow(i / n, 1.5); return [x + off[0] * w, y + off[1] * w]; });   // 上端接在臉上
    return {
      uB, uK, uFx, uFy, uTurn, uDrop, uL: U('legs'), uT: U('tuft'), uW, ring, rim, bowl, top, base,
      wing: mixL(K.wingA.map(sh), K.wingB, uW), wingL: mixL(K.wingLA.map(sh), K.wingLB, uW),
      tuftX: mix(TUFT_BASE[0] + dx, K.tuftB[0], uB),
    };
  }
  /* 畫一張中間格。C = { dx, legs: [[髖 x, 髖 y, 腳掌 x], …] }(A 那一格的腳在哪) */
  function drawTurnMid(ctx, t, C, seed, size) {
    const rb = rng(seed), rp = rng(seed + 7919), rw = rng(seed + 15887), rl = rng(seed + 23869);
    const dx = C.dx || 0, G = turnGeom(t, dx), { ring, rim, bowl, top, base, uK } = G;
    setScale(size);
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.fillStyle = INK;
    XF = ID;
    /* 腳:最後才縮進肚子下面(腳踝往上收、腳趾縮短),上半段被身體的白蓋住 */
    const uL = G.uL;
    if (uL < 0.97) (C.legs || []).forEach(([hx, hy, fx]) => {
      const A = [fx, GROUND - 15 * uL], s = 1 - uL, T = ([x, y]) => [A[0] + x * s, A[1] + y * s];
      line(ctx, [[hx, hy], A], rl, LEG_W, 0.8);
      if (SMALL) { line(ctx, [T(TOES[0]), A, T(TOES[1])], rl, TOE_W, 0.5); return; }
      line(ctx, [T(TOES[0]), A, T(TOES[1])], rl, TOE_W, 0.8);
      line(ctx, [A, T(TOES[2])], rl, TOE2_W, 0.6);
    });
    const wingDraw = (pts, closed) => {
      ctx.fillStyle = WHITE; fillPoly(ctx, pts);
      ctx.strokeStyle = INK; line(ctx, closed ? spline(pts.concat([pts[0]]), 5) : spline(pts, 6), rw, mix(3.5, 3.4, G.uW), mix(0.8, 0.7, G.uW), true);
    };
    /* 另一邊的翅膀先畫(根被身體蓋住);快到底時這一邊的也先畫,跟正面那張一樣 */
    wingDraw(G.wingL, true);
    if (t >= TURN_BEHIND) wingDraw(G.wing, true);
    /* 身體:塗白、一筆繞一圈、頭頂多描一次 */
    ctx.fillStyle = WHITE; fillPoly(ctx, ring);
    ctx.strokeStyle = INK;
    line(ctx, spline(ring.concat(ring.slice(0, 3)), 8), rb, 4.4, 1.0, true);
    if (!TINY) {
      const hd = ring.slice(2, 13), n = hd.length - 1;
      line(ctx, hd.map(([x, y], i) => { const w = 0.3 + 0.7 * Math.sin(Math.PI * i / n); return [x + 0.8 * w, y - 2.8 * w]; }), rb, 2.8, 0.9, true);
    }
    if (t < TURN_BEHIND) wingDraw(G.wing, false);     // 這一邊的翅膀:還貼在身體前面
    /* 呆毛:根一直長在頭頂上;兩個圈從立著慢慢倒下去、攤成帽子(矩陣一格一格移) */
    const uT = G.uT, g = SMALL ? 1.2 : 1, kA = TUFT_K * (SMALL ? 1.3 : 1), kB = TUFT_K * g, co = Math.cos(TUFT_TILT * RAD), si = Math.sin(TUFT_TILT * RAD);
    const M1 = [kA * co, -kA * si, 0, kA * si, kA * co, 0].map((v, i) => mix(v, [SK_TUFT.M1[0] * kB, SK_TUFT.M1[1] * kB, 0, SK_TUFT.M1[2] * kB, SK_TUFT.M1[3] * kB, 0][i], uT));
    const M2 = [kA * co, -kA * si, 0, kA * si, kA * co, 0].map((v, i) => mix(v, [SK_TUFT.A2[0][0] * kB, SK_TUFT.A2[0][1] * kB, SK_TUFT.A2[0][2] * g, SK_TUFT.A2[1][0] * kB, SK_TUFT.A2[1][1] * kB, SK_TUFT.A2[1][2] * g][i], uT));
    const bx = G.tuftX, by = topAt(ring, bx) + 0.4;
    const loop = (pts, M) => pts.map(([x, y]) => [bx + M[0] * x + M[1] * y + M[2], by + M[3] * x + M[4] * y + M[5]]);
    const ta = spline(loop(TUFT1, M1), 7), tb = spline(loop(TUFT2, M2), 6), wk = TINY ? 0.6 : SMALL ? 0.78 : 1;
    ctx.fillStyle = WHITE; fillPoly(ctx, ta); fillPoly(ctx, tb);
    ctx.strokeStyle = INK;
    line(ctx, extend(ta, 3 + rb() * 2, 0), rb, 3.5 * wk, 0.9, true);
    line(ctx, tb, rb, 3.3 * wk, 0.8, true);
    /* 上嘴那一片先塗白(蓋住後面的身體外框),再畫臉,再畫嘴袋和嘴的線 */
    let j = 0;
    rim.forEach((p, i) => { if (Math.abs(p[0] - base[0]) < Math.abs(rim[j][0] - base[0])) j = i; });
    ctx.fillStyle = WHITE;
    fillPoly(ctx, top.concat(rim.slice(0, j + 1).reverse()));
    turnFace(ctx, rb, G.uFx, G.uFy, dx);
    const spA = (i) => (i < 3 ? 0 : i < 10 ? 0.7 : i < 12 ? 2 : i < 15 ? 3.5 : 9);
    const area = rim.slice(1).map(([x, y]) => [x, y, 0.35]).concat(bowl.slice().reverse().map(([x, y], i) => [x, y, mix(spA(i), SK_POUCH_SPILL[7 + Math.round(i * 13 / 23)], uK)]));
    ctx.fillStyle = WHITE;
    fillPoly(ctx, area);
    pouchFill(ctx, rp, size, area, mix(SWEEP.cell, 10.5, uK), bowl.slice(1, 11 - Math.round(5 * uK)));
    ctx.strokeStyle = INK;
    line(ctx, extend(top, 0, 2.5 + rb() * 2), rb, 4.4, 1.0, true);
    line(ctx, extend(rim, 0, 0.5 + rb()), rb, mix(4.6, 4.2, uK), 0.7, true);
    line(ctx, bowl, rb, 4.1, 0.9, true);
    ctx.restore();
  }
  /* 過場的格子表。a:側面的畫法(只給伸縮、角度…,腳和 dx 由 C 補)、m:中間格的 t、b:正面的畫法。一格 TURN_MS 毫秒 */
  const TURN_MS = 80, TURN_EDGE = 11;
  const TURN = {
    down: [
      { a: { sq: 0.93, sx: 1.05, tilt: -2, tuft: 7, pouch: [0, 2.5] } },                          // 預備一:洩氣,往下沉
      { a: { sq: 1.06, sx: 0.95, tilt: 6, tuft: -10, pouch: [2, -4], eyes: 'blink' } },           // 預備二:往後仰、拉高,眼睛閉上
      { m: 0.08 }, { m: 0.24 }, { m: 0.44 }, { m: 0.67 }, { m: 0.9 },                            // 轉過來、沉下去:頭頂每格多掉一點(5、9、12、13、13)
      { b: { sx: 1.08, sy: 0.88, spread: 0.05, wing: -1, tuft: -10, eyes: 'blink' } },            // 著地壓扁
      { b: { sx: 0.99, sy: 1.045, lift: 2, wing: 2, tuft: 14, eyes: 'meh' } },                    // 回彈,眼睛張開
      { b: { sx: 1.012, sy: 0.985, tuft: -5, eyes: 'meh' } },                                     // 落定
    ],
    up: [
      { b: { sx: 1.07, sy: 0.88, spread: 0.04, wing: -1.5, tuft: 12, eyes: 'blink' } },           // 預備:閉眼往下壓
      { b: { sy: 0.98, lift: 2, wing: -1, tuft: -4, eyes: 'blink' } },                            // 撐
      { m: 0.78 }, { m: 0.52 }, { m: 0.28 }, { m: 0.08 },                                         // 站起來、轉回側面:先快後慢
      { a: { sq: 1.07, sx: 0.94, tilt: 5, tuft: 14, pouch: [0, 5] } },                            // 拉過頭,眼睛張開
      { a: { sq: 0.975, sx: 1.02, tilt: -1, tuft: -5, pouch: [0, -2] } },                         // 回一點
    ],
  };
  /* A 那一頭的站法:walk 用走路的髖、腳掌踩在 feet 給的位置(都放到地上);其他用待機的腳 */
  function turnStance(pose, feet) {
    if (pose === 'walk') {
      const fa = (feet || walk[0].feetAt).map(([x]) => [x, 0]);
      return { dx: WALK_DX, feetAt: fa, legs: STRIDE_HIPS.map(([hx, hy], i) => [hx + WALK_DX, hy + DROP, fa[i][0]]) };
    }
    return { dx: 0, feetAt: null, legs: LEGS.map(([hip, F]) => [hip[0], hip[1] + DROP, F[0]]) };
  }
  function drawTurnStep(ctx, step, C, seed, size) {
    if (step.m !== undefined) { drawTurnMid(ctx, step.m, C, seed, size); return; }
    if (step.b) { drawPet(ctx, Object.assign({ pet: true, front: true }, step.b), seed, size); return; }
    const f = Object.assign({ pet: true, eyes: 'open', dx: C.dx }, C.feetAt ? { feetAt: C.feetAt } : {}, step.a);
    const tip = bodyXF(f).affine(BEAK_TIP)[0];
    if (tip < TURN_EDGE) f.dx += TURN_EDGE - tip;     // 壓扁變寬時嘴尖會往左伸:整隻往右讓,嘴尖離畫布左緣至少 TURN_EDGE(腳掌不跟著動)
    drawPet(ctx, f, seed, size);
  }

  /* 畫一格寵物姿勢。順序:遠的飛翅膀 → 腳 → 身體(塗白、嘴袋、外框)→ 小翅膀、呆毛、臉 → 近的飛翅膀 → 特效。
     外框和呆毛、臉,嘴袋,翅膀,腳,特效各用一串亂數(同一個種子畫出同一張):
     兩格共用種子時(跑步、飛)外框真的一樣,不會因為嘴袋或腳的形狀不同整串錯開 */
  function drawPet(ctx, f, seed, size, real) {
    if (f.front) { setScale(size, real); drawSketchHungry(ctx, f, seed, size); return; }   // 肚子餓(正面,照站長草圖):另外畫
    const rb = rng(seed), rp = rng(seed + 7919), rw = rng(seed + 15887), rl = rng(seed + 23869), re = rng(seed + 31891);
    setScale(size, real);
    const B = f.soft ? softXF(f) : bodyXF(f), th = B.th, affine = B.affine, body = splat(B.body, f.splat, f.splatOut);
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.fillStyle = INK;
    XF = ID;
    if (f.fw) flyWing(ctx, rw, f, affine, th, true);
    if (f.soft) plantLegs(ctx, rl, affine, f);
    else if (f.feetAt) strideLegs(ctx, rl, f, affine);
    else airLegs(ctx, rl, f, affine, th);
    XF = body;
    ctx.fillStyle = WHITE;
    fillPoly(ctx, WHITE_BODY);
    pouchFill(ctx, rp, size);
    if (f.soft && f.soft.flat) flatPouch(ctx, rp);
    drawOutline(ctx, rb);
    if (f.soft) openJaw(ctx, rb, f);
    if (!f.fw) wing(ctx, rw, f);
    const tip = tuft(ctx, rb, f, th);
    petFace(ctx, rb, f);
    XF = ID;
    if (f.fw) flyWing(ctx, rw, f, affine, th, false);
    if (f.fx) {
      fx(ctx, re, f.fx, { body, tip, size, dx: f.dx });   // 舊的特效;新的名字它不認得,不畫、也不用亂數
      petFx(ctx, re, f, { body, size });
    }
    ctx.restore();
  }

  /* 第五版的姿勢接在 idle 後面;第八版的白日夢、第九版的 gaze 接在後面;第九版(寵物)的 9 個姿勢再接在最後。
     種子不看這裡的順序,看 SEED_NO(第十版) */
  const POSES = { idle, happy, oops, read, sleep, daydream, gaze, hungry, eat, nope, walk, run, takeoff, fly, land, flop };
  /* 不想看動畫(減少動態)時每個姿勢顯示的那一格:
     happy 第 8 格(站著抬下巴、開心的眼睛、得意的短線)、oops 第 2 格(縮到最底、> <、線團和汗都在)、
     read 第 0 格(捧著書往下看)、sleep 第 3 格(吸飽氣、兩個 z)、daydream 第 0 格(三本書都在空中、張著眼往上看)、gaze 第 0 格。
     第九版(寵物):hungry 第 0 格(攤著、眼皮半垂)、eat 第 3 格(嘴尖碰地)、nope 第 5 格(抬下巴哼)、walk 第 0 格(前腳接觸)、
     run 第 1 格(蹬地,前傾、翅膀半張)、takeoff 第 0 格(蹲低舉翅)、fly 第 0 格(翅膀最高)、land 第 3 格(站好)、flop 第 3 格(坐起來斜眼) */
  const CALM = { idle: 0, happy: 8, oops: 2, read: 0, sleep: 3, daydream: 0, gaze: 0,
    hungry: 0, eat: 3, nope: 5, walk: 0, run: 1, takeoff: 0, fly: 0, land: 3, flop: 3 };
  /* 各動作在基準 fps = 8 時的播放速度;實際 = 呼叫者給的 fps × 這裡 / 8 */
  /* 第九版(寵物):fly 的 12 是每秒幾拍(照 flyPlan 播,不看 holds);walk、run 每拍都前進 travel,不能有 hold */
  const POSE_FPS = { idle: 5, happy: 8, oops: 4, read: 4, sleep: 3, daydream: 4, gaze: 4,
    hungry: 4, eat: 8, nope: 8, walk: 8, run: 12, takeoff: 8, fly: 12, land: 8, flop: 8 };
  const fpsFor = (pose, base) => base * (POSE_FPS[pose] || 8) / 8;

  /* 這一格畫多大:線條加粗倍數、小尺寸的畫法(第九版從 draw 抽出來,draw 和 drawPet 共用) */
  function setScale(size, real) {
    INKW = inkFor(size);
    TINY = !!size && size <= 64;
    SMALL = !!size && size <= 96;
    SIZE = real || size || 300;              // 顯示用時 size 是 PLAIN_MIN、real 才是畫布真的大小(gaze 的腳趾、尾巴照真的大小留邊)
  }
  /* 2026-12-04 站長:「餓扁的 線粗的都不適合(放大)」「要大的顯示的地方不要用 只有吉祥物可以用」。
     粗線版(150 以下加粗、96 以下換簡化臉、64 以下再省略)只給走動的那隻;其他地方畫的時候帶 display: true(animate、drawFrame),
     不管畫多大都照 PLAIN_MIN 以上那一套正常線版畫。餓扁那張(hungry)也只給走動的那隻,列在 mascotOnly,顯示的地方由呼叫端換成 idle */
  const PLAIN_MIN = 150, MASCOT_ONLY = Object.freeze(['hungry']);
  /* 外框:上嘴的上緣、頭頂的圓弧、頭頂多描的一筆、嘴的下緣、嘴袋的碗(第九版從 draw 抽出來,draw 和 drawPet 共用;畫法、亂數用量不變) */
  function drawOutline(ctx, r) {
    ctx.strokeStyle = INK;
    // 外框兩筆:上嘴的上緣在眉毛前面停(多畫出去一點,伸進頭裡),頭頂的圓弧從接頭處另起一筆
    line(ctx, extend(BEAK_TOP, 0, 2.5 + r() * 2), r, 4.4, 1.0, true);
    line(ctx, OUT_HEAD, r, 4.4, 1.0, true);
    // 頭頂到呆毛那一段多描一次(偏上一點、頭尾不一定對齊)
    // 第二筆兩頭貼回原來的線、中段離開約 2.5~3.5(像描第二次時手偏了一下;第三版收近,不像另一條頭的輪廓)
    const nH = HEAD_TOP.length, k0 = Math.floor(r() * nH * 0.3), k1 = nH - Math.floor(r() * nH * 0.2);
    const dx = 0.6 + r() * 1, dy = -2.4 - r() * 1.1, run = HEAD_TOP.slice(k0, k1);
    if (!TINY) line(ctx, run.map(([x, y], i) => { const w = 0.3 + 0.7 * Math.sin(Math.PI * i / Math.max(1, run.length - 1)); return [x + dx * w, y + dy * w]; }), r, 2.8, 0.9, true);
    // 嘴的下緣右端只多畫出去一點點就收掉(不往上勾);嘴袋的碗一筆畫完,右上端停在嘴線下面
    line(ctx, extend(BEAK_LOW, 0, 0.5 + r()), r, 4.6, 0.7, true);   // 第六版:加粗約 20%
    line(ctx, BOWL, r, 4.1, 0.9, true);
  }

  /* 畫一格。seed 決定這一格的抖動。第九版的寵物姿勢(f.pet)交給 drawPet;舊姿勢照舊往下走(畫法、亂數用量一筆沒變) */
  function draw(ctx, f, seed, size, plain) {
    const real = size;
    if (plain && size && size < PLAIN_MIN) size = PLAIN_MIN;   // 顯示用:小尺寸也照正常線版畫(只有留邊照真的大小)
    if (f.pet) { drawPet(ctx, f, seed, size, real); return; }
    const r = rng(seed);
    setScale(size, real);
    const { body, affine, th } = bodyXF(f);
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.fillStyle = INK;

    XF = ID;
    if (f.front) { drawRead(ctx, r, f, size); ctx.restore(); return; }   // 第六版:看書是正面,另外畫
    if (f.gz) gazeTail(ctx, r, affine);      // 第九版:尾巴先畫,根部被身體蓋住
    else if (f.lie) lieLegs(ctx, r, f);      // 第八版:趴著,腳往後伸出屁股
    else legs(ctx, r, affine, f.feet, f.dx); // 先畫腳,身體塗白時蓋住腳的上端

    XF = body;
    ctx.fillStyle = WHITE;
    fillPoly(ctx, WHITE_BODY);               // 身體、頭、上嘴、嘴袋整片先塗白
    pouchFill(ctx, r, size);
    drawOutline(ctx, r);
    if (f.gz) { XF = ID; gazeWing(ctx, r, f, body); XF = body; }   // 第九版:翅膀往前托著下巴
    else wing(ctx, r, f);
    const tip = tuft(ctx, r, f, th);
    if (f.gz) gazeFace(ctx, r, f.eyes || 'open');   // 第九版:粗線壓著半顆眼珠(抬眼看)
    else face(ctx, r, f.eyes || 'open');
    XF = ID;
    if (f.fx) fx(ctx, r, f.fx, { body, tip, size, dx: f.dx });
    if (f.gz) { gazeBook(ctx, r, f); gazeFeet(ctx, r); }   // 第九版:飄著的書;腳接在身體底線上(最後畫)
    if (f.books) dayBooks(ctx, r, f, size);  // 第八版:白日夢上方飄的書
    ctx.restore();
  }

  /* 第九版:每個姿勢的種子編號固定(以前用姿勢在清單裡的位置算,舊的六個編號不變)。
     第十版:寵物的九個保留寵物分支上照位置算的 6~14(站長看過的那幾張);hungry 跟 gaze 同是 6(說明見開頭第十版那段) */
  const SEED_NO = { idle: 0, happy: 1, oops: 2, read: 3, sleep: 4, daydream: 5, gaze: 6,
    hungry: 6, eat: 7, nope: 8, walk: 9, run: 10, takeoff: 11, fly: 12, land: 13, flop: 14 };
  const poseSeed = (seed, pose) => seed * 1000 + SEED_NO[pose] * 97;
  const frameSeed = (base, i, variant) => base + i * 13 + variant * 101;

  /* 每一格各畫 2 種抖動到離屏畫布,播的時候交替,線條會沸騰。用到哪一格才畫哪一格,畫過的留著重播 */
  function bake(pose, px, seedBase, size, padD, plain) {
    const slots = POSES[pose].map(() => [null, null]);
    return (i, b) => slots[i][b] || (slots[i][b] = (() => {
      const c = document.createElement('canvas');
      c.width = Math.round(W * px) + 2 * padD; c.height = Math.round(H * px) + padD;
      const ctx = c.getContext('2d');
      if (padD) ctx.translate(padD, padD);   // 留邊:圖整個往右下偏 padD 個裝置像素,畫法與縮放不變
      ctx.scale(px, px);
      draw(ctx, POSES[pose][i], frameSeed(seedBase, seedIndex(pose, i), b), size, plain);   // 第九版:跑步、飛兩格共用一組線條
      return c;
    })());
  }

  /* 把 hold 展開成播放順序:[格, 這格的第幾拍]。第九版:fly 照 flyPlan 的 [格, 抖動組] 播(拍兩下滑一段),不照 holds */
  function sequence(pose) {
    if (pose === 'fly') return FLY_PLAN.map(([k, j]) => [k, j]);
    const seq = [];
    POSES[pose].forEach((f, k) => { for (let j = 0; j < (f.hold || 1); j++) seq.push([k, j]); });
    return seq;
  }

  function animate(canvas, opt) {
    const o = Object.assign({ size: 180, fps: 8, pose: 'idle', seed: 7 }, opt || {});
    const dpr = Math.min(window.devicePixelRatio || 1, o.maxDpr || 3);   // maxDpr:限制解析度,省記憶體(每格預先畫好兩張)
    const px = o.size / W * dpr;
    // 留邊(pad,CSS px,0~8):畫布上、左、右各多一圈空白,小尺寸時呆毛、尾巴、左緣的筆畫才不會碰到最外一排像素;style 加大、用負邊距抵掉,圖在版面上的位置不變。沒給就跟以前一個字不差
    const padD = o.pad > 0 ? Math.round(Math.min(o.pad, 8) * dpr) : 0, padC = padD / dpr;
    canvas.width = Math.round(W * px) + 2 * padD; canvas.height = Math.round(H * px) + padD;
    canvas.style.width = (padD ? o.size + 2 * padC : o.size) + 'px'; canvas.style.height = (padD ? Math.round(o.size * H / W) + padC : Math.round(o.size * H / W)) + 'px';
    if (padD) { canvas.style.marginLeft = -padC + 'px'; canvas.style.marginTop = -padC + 'px'; }
    const ctx = canvas.getContext('2d');
    const one = o.variants === 1;            // 只用一種抖動(省一半記憶體)
    const cache = {};
    const framesOf = (p) => cache[p] || (cache[p] = bake(p, px, poseSeed(o.seed, p), o.size, padD, !!o.display));   // o.display:顯示用,畫正常線版(說明在 PLAIN_MIN)
    let pose = POSES[o.pose] ? o.pose : 'idle', fps = o.fps, i = 0, timer = null, seq = sequence(pose);
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    /* 第七版:看書是正面,跟其他(側面)姿勢互換時,上一張畫面用約 150 ms 淡出、新的淡入,整隻不會一下子跳過去。
       第八版:白日夢是趴著的,跟站著的(側面、正面)互換時也淡出淡入;站著的側面姿勢之間照舊直接換。
       減少動態時、或環境沒有 requestAnimationFrame 時不做 */
    const FADE_MS = 150, raf = typeof window.requestAnimationFrame === 'function' ? window.requestAnimationFrame.bind(window) : null;
    const scene = (p) => (POSES[p][0].front ? 'front' : POSES[p][0].lie ? 'lie' : 'side');
    const now = () => (window.performance && performance.now ? performance.now() : Date.now());
    let last = null, fade = null;
    function paint(img) {
      last = img;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const t = fade ? (now() - fade.t0) / FADE_MS : 1;
      if (t >= 1) { fade = null; ctx.drawImage(img, 0, 0); return; }
      ctx.globalAlpha = 1 - t; ctx.drawImage(fade.from, 0, 0);
      ctx.globalAlpha = t; ctx.drawImage(img, 0, 0);
      ctx.globalAlpha = 1;
    }
    function fadeFrom(p) {
      if (reduce || !raf || !last || scene(p) === scene(pose)) return;
      fade = { from: last, t0: now() };
      const step = () => { if (!fade || !last) return; paint(last); if (fade) raf(step); };
      raf(step);
    }
    function tick() {
      const fr = framesOf(pose);
      if (reduce) { paint(fr(CALM[pose] || 0, 0)); return; }
      const [k, j] = seq[i % seq.length];
      lastK = k;
      paint(fr(k, one ? 0 : (Math.floor(i / seq.length) + j) % 2));
      // 第九版:多回 travel(這一拍該往前搬幾個螢幕 px = travel[pose] × size / 300;走跑以外是 0)
      if (typeof o.onTick === 'function') o.onTick({ pose, frame: k, tick: i, travel: (TRAVEL[pose] || 0) * o.size / W });
      i++;
    }
    /* o.bridge(走動那隻用;2026-12-03 重做):走路、待機跟肚子餓(正面攤平)互換時不淡入淡出,改播 TURN 那一串格子(說明在 TURN 上面)。
       每一格都是當場用筆重畫的一張圖(畫在一張新的離屏畫布上再貼過來),不是把別的圖縮放。一格 TURN_MS 毫秒,用計時器推
       (不用 requestAnimationFrame:分頁不在前景時它會停,過場會卡住、新姿勢一直不開始);計時器被拖慢時照經過的時間跳格。
       過場中不叫 onTick(走動那隻這段時間不前進);stop()、show() 會中斷;過場還沒播完又設同一個姿勢時不重來;
       播到一半要換回去時,從反方向差不多的那一格接著播。減少動態、還沒畫過任何一格、沒給 o.bridge 時不做,照舊。
       2026-12-04 站長:「有一些時候走路吉祥物切換到餓扁的時候會用漸變而不是我們逐格變化」。原本只接走路、待機;
       走動那隻播完一串動作(落地、摔跤、吃、開心)或睡醒、跑到一半換成餓扁時走的是淡入淡出。
       現在所有站著的側面姿勢(scene 是 side 的)跟餓扁互換都播這一串;走路以外的姿勢從待機的站姿接(turnStance 對它們回待機的站姿) */
    const turnSide = (q) => scene(q) === 'side';
    let bridge = null, lastK = 0;
    function turnPlan(p) {
      if (!o.bridge || reduce || !last || p === pose) return null;
      const n = (d) => TURN[d].length - 1, from = bridge ? Math.round((1 - bridge.k / n(bridge.dir)) * n(bridge.dir === 'down' ? 'up' : 'down')) : 0;
      if (p === 'hungry' && turnSide(pose)) return { dir: 'down', k: from, C: bridge ? bridge.C : turnStance(pose, pose === 'walk' ? (walk[lastK] || walk[0]).feetAt : null) };
      if (pose === 'hungry' && turnSide(p)) return { dir: 'up', k: from, C: turnStance(p, null) };
      return null;
    }
    function turnImg(plan) {
      const c = document.createElement('canvas');                       // 每一格一張新的離屏畫布(畫完貼上去就丟,last 只留最後一張)
      c.width = canvas.width; c.height = canvas.height;
      const x = c.getContext('2d');
      if (padD) x.translate(padD, padD);
      x.scale(px, px);
      drawTurnStep(x, TURN[plan.dir][plan.k], plan.C, frameSeed(o.seed * 1000 + TURN_SEED * 97, plan.k + (plan.dir === 'up' ? 20 : 0), 0), o.size);
      return c;
    }
    function runTurn(plan) {
      const n = TURN[plan.dir].length, k0 = plan.k, t0 = now();
      bridge = plan;
      paint(turnImg(plan));
      timer = setInterval(() => {
        plan.k = Math.max(plan.k + 1, k0 + Math.floor((now() - t0) / TURN_MS));
        if (plan.k >= n) { start(); return; }
        paint(turnImg(plan));
      }, TURN_MS);
    }
    // 先開計時器再畫第一拍:onTick 裡又呼叫 setPose 時,裡面那次 start() 的 stop() 清得到這個計時器
    function start() { stop(); if (!reduce) timer = setInterval(tick, 1000 / fpsFor(pose, fps)); tick(); }
    function stop() { if (timer) clearInterval(timer); timer = null; bridge = null; }
    start();
    return {
      setPose(p) {
        if (!POSES[p] || (bridge && p === pose)) return;
        const plan = turnPlan(p);
        if (plan) { if (timer) clearInterval(timer); timer = null; fade = null; pose = p; seq = sequence(p); i = 0; runTurn(plan); return; }
        fadeFrom(p); pose = p; seq = sequence(p); i = 0; start();
      },
      setFps(n) { fps = n; start(); },
      // 停掉計時器,只畫指定的那一格;減少動態時一律畫該姿勢的靜止格
      show(k, variant, p) {
        if (p && POSES[p] && p !== pose) { pose = p; seq = sequence(p); i = 0; }
        stop();
        const n = POSES[pose].length;
        lastK = reduce ? (CALM[pose] || 0) : (((k | 0) % n) + n) % n;   // 之後從這一格接過場時,腳照這一格踩
        paint(framesOf(pose)(lastK, reduce || one ? 0 : (variant ? 1 : 0)));
      },
      stop,
      get pose() { return pose; },
      get fps() { return fpsFor(pose, fps); },
      reducedMotion: reduce,
    };
  }

  /* 給測試和印格子表用:把某個姿勢的第 k 格畫進 ctx(邏輯尺寸 W×H,呼叫的人自己縮放) */
  function drawFrame(ctx, pose, k, opt) {
    const o = Object.assign({ seed: 7, variant: 0, size: 180 }, opt || {});
    draw(ctx, POSES[pose][k], frameSeed(poseSeed(o.seed, pose), seedIndex(pose, k), o.variant), o.size, !!o.display);
  }

  /* 給測試和印格子表用:過場的第 k 格(dir 'down' 站著 → 攤平、'up' 攤平 → 站著;opt.pose 是側面那一頭的姿勢,opt.k 是走路當時的那一格、腳掌照那一格的位置踩)。opt.t 有給時改畫那個 t 的中間格 */
  const TURN_SEED = 15;
  function drawTurn(ctx, dir, k, opt) {
    const o = Object.assign({ seed: 7, variant: 0, size: 180, pose: 'walk' }, opt || {});
    const step = o.t === undefined ? TURN[dir][k] : { m: o.t };
    drawTurnStep(ctx, step, turnStance(o.pose, o.pose === 'walk' && o.k !== undefined ? walk[o.k].feetAt : null), frameSeed(o.seed * 1000 + TURN_SEED * 97, k + (dir === 'up' ? 20 : 0), o.variant), o.size);
  }

  window.PelicanArt = {
    animate,
    poses: Object.keys(POSES),
    drawFrame,
    drawTurn,
    turnCount: (dir) => (TURN[dir] ? TURN[dir].length : 0),
    turnSteps: (dir) => (TURN[dir] || []).map((st) => (st.m !== undefined ? { m: st.m } : st.a ? { a: Object.assign({}, st.a) } : { b: Object.assign({}, st.b) })),
    turnGeom: (t, pose) => turnGeom(t, turnStance(pose || 'walk', null).dx),   // 中間格各部位的點(測試量位置用)
    turnMs: TURN_MS,
    frameCount: (p) => (POSES[p] ? POSES[p].length : 0),
    holds: (p) => (POSES[p] ? POSES[p].map((f) => f.hold || 1) : []),
    calm: Object.assign({}, CALM),
    fps: Object.assign({}, POSE_FPS),        // 基準 8 時各動作的每秒張數
    facing: 'left',                          // 第九版:原圖面向哪邊(小雞沒有這欄,當作 'right');往右走時網站把畫布左右翻
    travel: Object.assign({}, TRAVEL),       // 第九版:走路/跑步每拍前進的邏輯像素(乘上 size / metrics.width 就是螢幕像素)
    cues: CUES,                              // 第九版:eat 張嘴等的格、咬一口的格、嘴尖位置;開心轉一圈的格
    flyRise: FLY_RISE.slice(),               // 第九版:fly 每格建議的上下位移(螢幕 px,負 = 往上)
    flyPlan: FLY_PLAN.map((p) => p.slice()), // 第九版:fly 的播放順序 [格, 抖動組, 這一拍的位移],飛行時照這個播(pet-roam2 的 flyFrames 會等比放大)
    seedIndex,                               // 第九版:第 k 格用哪一組線條(跑步、飛兩格共用一組)
    mascotOnly: MASCOT_ONLY,                 // 只有走動的那隻能用的姿勢(餓扁那張);卡片、面板、空狀態這些顯示的地方不用(說明在 PLAIN_MIN)
    version: 6,
    metrics: { width: W, height: H, ground: GROUND },   // ground = 腳底在畫布裡的高度(邏輯像素)
  };
})();
