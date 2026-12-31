# 維港漫遊 · 素材同出處

## 原創素材使用許可

在《維港漫遊》專案權利人有權授權嘅範圍內，你可以隨遊戲複製、打包、部署、分發、展示及播放本專案嘅原創美術、音效同配樂《Harbour Lights》，包括商用遊戲部署。請保留遊戲內嘅鳴謝、素材來源同本使用許可。唔可以將素材拆出嚟單獨售賣，亦唔可以將佢哋放入素材包出售。

呢份許可唔改變原創程式碼嘅 [MIT 授權](LICENSE)，亦唔授予第三方素材、地圖、測繪數據、相片、商標或 YouTube 影片嘅權利。相關內容各自按下列來源同原有條款使用。

## 海濱版地圖同場景

- © 香港特別行政區政府地政總署。資料來源為香港特別行政區政府及[空間數據共享平台（CSDI）](https://portal.csdi.gov.hk/)。原始數據嘅知識產權屬政府及相關機構所有。請保留來源同權利聲明，並留意[平台使用條款](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC)。
- [三維空間數據 API](https://tools.csdi.gov.hk/csdi-webpage/apidoc/3d-spatial-data-api)、[三維單體化模型](https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1671676915450_88604)、[五米數碼地形模型](https://www.landsd.gov.hk/en/spatial-data/open-data/kf_dtm.html)、[三維行人道路網絡](https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637222018065_52265)。按海濱範圍裁剪、重設座標及精簡幾何，並製作夜間燈光、碰撞範圍同遊戲路線。原始數據同本遊戲用途有別，展現嘅位置及外觀只供模擬。
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，依 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。香港資料摘自 [Geofabrik](https://download.geofabrik.de/asia/china/hong-kong.html)，2026 年 12 月 28 日取用。轉換、裁剪嘅 OSM 圖層沿用 ODbL。可直接下載[遊戲所用嘅機讀圖層](public/city/bay/shore.bin)（gzip 壓縮嘅 JSON）。
  - OSM 衍生資料包括 `land`、`coast`、`piers`、`green`、`water`、`streets`、`trees`、`ferry`、`drives`。平面座標以米為單位，由香港 1980 方格網座標換算，東距為 835520 − x，北距為 817180 ＋ z。
  - 同檔另附遊戲嘅水池高度對照同碰撞資料。政府測繪數據各自按原條款使用。
- [香港摩天輪資料](https://www.discoverhongkong.com/tc/place-to-go/travel.guide-the-hong-kong-observation-wheel.html)、[旅發局冬日活動相片](https://www.discoverhongkong.com/content/dam/dhk/zh_tc/corporate/newsroom/press-release/hktb/2026/11-Hong-Kong-WinterFest-Photo-Release-C.pdf#page=3)同街景只供參考。天星小輪、舖位、裝飾同燈效係遊戲內重製。無收錄 Google 街景圖。日照跟香港時間變化，文化中心節日投影同煙花按遊戲時間演出。
- 地政總署模型只保留形狀。打包時驗證每個模型嘅影像數量為零，並核對幾何資料後面無額外內容。外牆、石板、玻璃、百葉、文化中心展板、路面同標線用遊戲內幾何或程式繪製。樓內景觀同招牌屬創作。
- 樹枝同葉片及樹皮、草地、泥土用固定種子生成，合共 28 個 WebP，包含不同精細度同表面法線。用 Node.js 同 cwebp 可以離線重建。
- 鐘樓參照[古物古蹟辦事處](https://www.amo.gov.hk/en/historic-buildings/monuments/kowloon/monuments_43/index.html)，中環碼頭參照[電影服務統籌科實景庫](https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1467)。[海事廣場](https://www.hkmaritimemuseum.org/hong-kong-maritime-museum-jockey-club/anchor-plaza)亦參照[建築圖](https://www.hkmaritimemuseum.org/_files/ugd/d6d758_20ee8a3b234a4e3e99805af96d7b6a74.pdf)。
- [K11 MUSEA](https://www.k11musea.com/en/shop/lv-the-place-hong-kong/) 海旁嘅小火車聖誕樹參照[尖沙咀冬日佈置](https://hk.ulifestyle.com.hk/activity/detail/20125031/尖沙咀聖誕燈飾-大聖誕活動推介-太空館極光幻境水晶球-k-musea-lv聖誕樹-聖誕市集)。遊戲內樹身、軌道、車廂、字牌同燈飾由程式重建。中環海旁樹、[嘉年華](https://www.aiacarnival.com/getting-here)同人流係遊戲場景，臨時攤位同實際展區會有差異。
- 兩岸樓頂、玻璃幕牆同水面效果配合煙花演出。中環廣場彩色報時參考[香港天文台](https://www.hko.gov.hk/en/gts/time/hktime_CentralPlaza.htm)。遊戲自編燈光表演，無收錄官方燈光匯演聲軌。

## 經典海旁相片（海濱版無收錄）

| 專案檔案 | 原相同作者 | 授權 |
| --- | --- | --- |
| `public/central.webp` | [Night view of Hong Kong from Tsim Sha Tsui](https://commons.wikimedia.org/wiki/File:Night_view_of_Hong_Kong_from_Tsim_Sha_Tsui.jpg) · Przemek Jaczewski（PrzemekJaczewski），2016-05-21 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `public/east.webp` | [View of Wan Chai from Tsim Sha Tsui at night](https://commons.wikimedia.org/wiki/File:2024-12-27_View_of_Wan_Chai_from_Tsim_Sha_Tsui_at_night.jpg) · Alexey Komarov（Alexkom000），2024-12-27 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `public/west.webp` | [View of Central and Sheung Wan from Kowloon Public Pier at night 1](https://commons.wikimedia.org/wiki/File:2024-12-27_View_of_Central_and_Sheung_Wan_from_Kowloon_Public_Pier_at_night_1.jpg) · Alexey Komarov（Alexkom000），2024-12-27 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

經典版嘅三張相經縮放同 WebP 轉檔，程式再按視角投影、調色、混合邊位，生成海面及地面反光。經典版嘅截圖同示範片係經處理嘅合成畫面，原攝影師並無為呢個項目背書。保留以上作者、來源、授權連結同改動說明。另存圖片有 PNG 文字資料，平台轉檔可能會移除，公開分享時請一併附上呢份出處。

## 場景、聲效同參考資料

- 企鵝、木櫈、渡輪、鐘樓同文化中心用幾何模型同程式材質繪製。花崗石、棕櫚葉同松枝素材由 OpenAI ImageGen 為呢個場景產生。海濱版柚木、樅樹枝、衣料、髮絲、虹膜及虛構人物素材由 Gemini 為項目生成，再按模型對位。紋理細節同材質反光由程式計算。
- 海浪、腳步、船笛同煙花聲由 Web Audio 合成。人聲底音使用 unfa 嘅 [Another Crowd](https://commons.wikimedia.org/wiki/File:211146_unfa_another-crowd.flac)（CC0），由 FFmpeg 腳本剪輯、重疊、調速、濾波及首尾淡化。人聲跟附近同層街坊、乘客同玩家嘅距離調整，無錄取玩家交談。
- 參考[香港天文台天氣相片](https://www.hko.gov.hk/en/wxinfo/ts/index_webcam.htm)嘅能見度同夜色，[尖沙咀海旁參考相](https://www.cestee.com/destination/hong-kong/tsim-sha-tsui)嘅欄杆及行人空間。夜景相有年份差異。鐘樓、文化中心、穹頂、碼頭同海岸線嘅距離、比例同燈光經藝術調整，遊戲無接駁即時影像。
- 參照[旅發局尖沙咀冬日活動](https://www.discoverhongkong.com/tc/events/hong-kong-winterfest/winter-wonderland-in-tsim-sha-tsui.html)、[實地夜景](https://www.instagram.com/p/DgfIExdEkCc/)、[外牆投影](https://www.threads.com/@stoo_kirakira/post/DhVau9FDzZ_)同[海上看煙花嘅角度](https://www.instagram.com/laughtraveleat/reel/C1iwdbWpXQ6/)。遊戲用原創星光圖案，經典版虛擬樹燈可以開關，實地開放及演出日期以主辦單位為準。專案無收錄社交平台照片、影片、帳戶資料或音樂。
- 煙花分五節，靈感來自[香港政府新聞網 2025 年元旦報道](https://www.news.gov.hk/chi/2025/01/20250101/20250101_091521_397.html)同[旅發局倒數活動](https://www.discoverhongkong.com/eng/events/new-year-countdown.html?wcmmode=disabled)。花款、節奏、發放位置同聲效係獨立創作。遊戲嘅演出時間表同視角只適用於呢個虛擬場景。
- 前端使用 three.js，Worker 以 jose 簽發同核實房主登入憑證。隨附[兩個套件嘅 MIT 授權](THIRD_PARTY_NOTICES.txt)。其他工具版本見 `package-lock.json`。

## 角色、相機同夜空

- `public/complexion.webp` 由兩張為呢個項目生成嘅虛構成年人像組成，大小 1774 × 887。面部座標將皮膚同眼睛細節對準頭模。遊戲按視角、日夜同膚色重新計算受光。耳側輪廓同髮線參考 [Web éclat](https://eclat.hpplus.jp/beauty/hair/21730/)、[美的](https://www.biteki.com/539838/) 同 [Hiro Ginza](https://www.hiroginza.com/haircatalog/23930/) 嘅公開相片，無收錄原相。
- [用相片捏面](docs/SELFIE.md)使用 MediaPipe Tasks Vision 0.10.34 同 Google [Face Landmarker float16 v1](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task)。參閱[授權同聲明](docs/LICENSE-MEDIAPIPE.txt)及[上游說明](https://github.com/google-ai-edge/mediapipe/issues/6355#issuecomment-5997480830)。模型檔 SHA-256 為 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`。遊戲無借用玩家相片作底圖。

- 頭部幾何由 [MPFB 嘅 CC0 資料](https://github.com/makehumancommunity/mpfb2/blob/33c2ef9af463d4e3c245026dfb5e27902584102c/LICENSE.md#c-the-license-for-the-bundled-assets)製作。原始資料嘅版權持有人為 Data Collection AB、Joel Palmius 同 Jonas Hauquier（2020）。離線工具只保留頭部，混合六款成年面形參數，再調整輪廓、眼皮、嘴唇同下顎，預先計算環境遮蔽同近遠兩款網格。發行包附有處理後嘅幾何資料，遊戲運行時毋須下載原始模型。
- 眼白、虹膜邊緣同眼神光參考 [Epic 眼睛結構](https://dev.epicgames.com/documentation/en-us/unreal-engine/photorealistic-character?application_version=4.27)。面部明暗參考 [GDC 角色造型分享](https://media.gdcvault.com/gdc2015/presentations/Motomura_Junya_GuiltyGearXrd.pdf)，近鏡用光參考 [PlayStation 相片模式示範](https://blog.playstation.com/2022/09/07/the-last-of-us-part-i-photo-mode-detailed/)。髮型、服飾、動作、織紋同光影由遊戲程式產生。曾以 [Rockstar 公開相簿](https://www.rockstargames.com/VI/media/screenshots)對照人像受光，遊戲冇用入面嘅相片、角色或模型。
- 跑步步幅、著地同轉彎姿勢參考 [Ubisoft 動作製作介紹](https://news.ubisoft.com/en-au/article/34p0AE9BiBlHg1w300ZfS8/bringing-emotion-into-action-a-history-of-animation-at-ubisoft) 同 [Epic 步幅調整](https://dev.epicgames.com/documentation/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)。
- [中環海濱冬日活動](https://www.discoverhongkong.com/tc/events/hong-kong-winterfest/winter-wonderland-in-central.html)提供燈飾氣氛參考。聖誕樹、花環同投影嘅位置同圖案有藝術調整。
- 日照角度按[美國海軍天文台太陽近似公式](https://aa.usno.navy.mil/faq/sun_approx)同[恆星時](https://aa.usno.navy.mil/faq/GAST)估算。日出、過中天、日落同月出時間比對香港天文台 [2026](https://www.hko.gov.hk/en/gts/astron2026/files/HKO_almanac_2026.pdf#page=20) 及 [2027 年曆](https://www.hko.gov.hk/en/gts/astron2027/files/HKO_almanac_2027.pdf#page=6)。時間按香港時區顯示，天氣同雲層屬場景創作。
- 月球位置使用 Jean Meeus《Astronomical Algorithms》第 47 章嘅主要週期項近似計算。[觀測地點](https://www.weather.gov.hk/en/gts/astronomy/astro_portal.html)同[月出月落對照時間](docs/CITY.md#月相同月光)取自香港天文台。地平線折射採用[美國海軍天文台嘅標準近似值](https://aa.usno.navy.mil/faq/RST_defs)。

## 煙花配樂

《Harbour Lights》為維港漫遊製作，使用 OpenAI Sound 生成嘅兩分鐘原創器樂。遊戲用 MP3 循環播放。房主另外指定嘅 YouTube 影片由官方播放器播放，唔會收錄喺遊戲包。
