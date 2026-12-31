# 海濱步行核對

## 喺遊戲睇邊度

按 `M` 揀落腳點。要重看路面，可以用第一身，行到近處再向下望。海濱版附有一組路線定位參數，方便重現同一段路。例如本機單人模式嘅 [民光街過路位](http://127.0.0.1:8787/?city=1&area=bay&solo=1&view=first&at=walk-102-a-22)、[尖東站樓梯](http://127.0.0.1:8787/?city=1&area=bay&solo=1&view=first&at=walk-671-b-22) 同 [梳士巴利道天橋](http://127.0.0.1:8787/?city=1&area=bay&solo=1&view=first&at=walk-1218-a-22)。

- `walk-102-a-22` 指遊戲第 102 段，正向 22% 位置。`b` 由另一邊起步，`g` 朝腳下。請用 1 到 99 間嘅整數。角色依照平時落腳同碰撞規則入場。
- 天星碼頭行人通道、樓梯、潮水跳板、船艙同座位分開處理。船隻同摩天輪會移動，體驗方式見 [渡輪](FERRY.md) 同 [遊玩指南](INTERACTIONS.md)。
- 由星光大道沿途可見手印、美食車同 [K11 MUSEA 海旁節日裝置參考](https://hk.ulifestyle.com.hk/activity/detail/20125031/尖沙咀聖誕燈飾-大聖誕活動推介-太空館極光幻境水晶球-k-musea-lv聖誕樹-聖誕市集)。轉動樹身、山景、小火車與燈飾均由遊戲建立。節慶布置及營運場景屬冬日版本。

## 兩類證據

**現場樣貌**　另附嘅 Harbour Atlas 解壓後用瀏覽器打開 `index.html`。每條可通行路段有來回同俯視遊戲圖、航拍位置、現場來源連結、判讀同限制。可按編號、地區同對照程度篩選。實景網頁由原提供者提供，打開連結需要上網。按「逐格圖」可以查路線以外嘅可站位置及上下層。

| 標記 | 可以由資料確認嘅範圍 |
| --- | --- |
| 直接對照 | 有同位置實景可辨識鋪面或相關構造。核對範圍以逐條備註為準。 |
| 部分對照 | 可辨識部分路面、樓層或構件，其餘可能被樹冠、車輛或上蓋遮擋。部分依據同層三維資料或航拍，詳見來源。 |
| 附近參照 | 只可核實鄰近環境。實際地磚、顏色、寬度或級數仍有推算成分。 |

**高度點睇**　截圖標高提示會比較原路網線同落腳點。遊戲跟實際梯級、斜板同平台面行，落腳高度可以同原線唔同。請一併睇承托測試、腳底差距同各段備註。

**能否通行**　1,267 段保留打包時嘅編號。開放 1,263 段，另外三條 1881 室內線（255、295、553）及一條尖東地下線（635）受實體牆或樓板限制，遊戲關閉導航。兩個方向都會調用遊戲實際行步函數，另外驗轉角、離開中線、斜行、腳底承托、樑底同路旁幾何。房間玩家同車流碰撞由其他測試覆蓋。

- 沿路測試之外，再按水平網格抽查可站立高度同往四個方向行走嘅結果。天橋同橋底可以係同一坐標兩個高度。原位企得穩，仍可能因為圍欄、斜路或店牆而行唔到隔籬。
- 航拍覆核以 2025 年 1 月 11 日嘅 [地政總署真正射影像](https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1701762716904_4826) 為底。整個平面有影像覆蓋，地下、上蓋下面及每平方米嘅物料未必影得到。逐格圖嘅幾何狀態同地面實景等級分開列。
- 香港 1980 方格網坐標為 E = 835520 − x，N = 817180 + z，高度為 y。長度單位係米。角色身高可選，模型亦會為動畫同通道調整。樓宇、馬路、船體同視角只可當近似比例。場景唔適用於實地導航。

## 材質同來源

[地政總署三維行人網絡](https://data.gov.hk/en-data/dataset/hk-landsd-openmap-3d-pedestrian-network) 同 [單體化模型](https://data.gov.hk/tc-data/dataset/hk-landsd-openmap-3d-visualisation-map-individualised-models) 用嚟定位同量度。海濱包會逐個檢查近景模型，拒絕夾帶原始外牆影像。樓面用分層幾何、窗框、玻璃、金屬、鋪面同程式光影表達。遊戲會按距離切換細節。民光街嘅「望左／望右」、方向箭嘴、過路點、分隔島同燈控黃紋分開計算，參照[運輸署道路標記](https://www.td.gov.hk/filemanager/en/content_5055/V3_11_2025.pdf)。木紋、植物、衣料同角色仍有生成貼圖，詳見[素材同出處](../CREDITS.md)。

## 喺本機重跑

用 Node.js 22.22 或同等版本，先做一次 `npm ci`。以下指令喺專案根目錄執行，輸出到 `deliver`，毋須再下載相片或地圖。每次重跑前可以指定新目錄保留上次數據。

```sh
node --experimental-transform-types tools/auditRoutes.mjs deliver
node --experimental-transform-types tools/auditContinuity.mjs deliver
node --experimental-transform-types tools/auditTurns.mjs deliver/turns.json
node --experimental-transform-types tools/auditGuide.mjs deliver/guide.json
node --experimental-transform-types tools/auditGuide.mjs deliver/express.json 1.1544
node --experimental-transform-types tools/auditWalkSupport.mjs deliver/support.json
node --experimental-transform-types tools/auditSideMesh.mjs deliver/side.json --pitch=.2 --reach=1.25 --step=.05 --radius=.06
```

`tools/sourceEdges.json` 保留地政原線編號及原資料網址。`edges.json` 記錄遊戲線，`paths.csv.gz` 同 `free.csv.gz` 分別係路線及路外打點，`continuity-summary.json` 列出實際移動結果。側面檢查以指定淨距測模型，欄杆、動態人流同新增裝飾另有個別測試。完整現場判讀、遊戲圖同航拍裁圖保留喺 Atlas，純幾何測試唔會重新製作呢啲圖。

© 香港特別行政區政府地政總署　·　© [OpenStreetMap 貢獻者](https://www.openstreetmap.org/copyright)
