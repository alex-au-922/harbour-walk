# 維港漫遊 · 2027

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/alex-au-922/harbour-walk)

![維港跨年夜 · 兩岸夜景同海上煙花](docs/screenshots/harbour.jpg)

**想同朋友睇維港煙花，又唔想同人逼？** 開個 browser，約埋朋友一齊倒數。你喺尖沙咀海旁，朋友坐緊中環摩天輪，隔住個海都睇到同一場煙花。散場再搭天星小輪過海，影張合照。

**今晚 4 至 8 個人一齊行兩個鐘、睇埋煙花，預計一蚊都唔使。** [以 Cloudflare Free 開一間房、帳戶仲有足夠免費額度計。](#開房要幾錢)

按 **1:1 地圖比例** 重現維港兩岸嘅尖沙咀同中環海濱。連天星小輪都照住[北星號嘅長闊](https://www.eeb.gov.hk/sites/default/files/en/node5762/0236_StarFerry_FR_ES_ENG.pdf#page=9)建模，長 35.63 米，闊 8.57 米。

香港時間 **2027 年 1 月 1 日零時** 自動開始，放足十五分鐘。平時都可以自己開場。

預設配樂係原創器樂《Harbour Lights》，房主亦可以選用 YouTube。全房跟同一個時間開播，個人音量可以喺「選單」調校。

**每組朋友只需一個人安裝，連房主最多八人。** 收到朋友邀請？直接開邀請連結，填暱稱同 32 位房間密碼就玩得，唔使登記帳戶。

## 我想做房主

1. **撳本頁頂嘅 Deploy to Cloudflare。** 登入 [Cloudflare](https://dash.cloudflare.com/sign-up) 同 [GitHub](https://github.com/signup)，按提示授權。唔使下載檔案、裝工具或買域名。
2. **確認用緊自動安裝表單。** 第一次授權 GitHub 後，如果見到 **Select a repository**，先停一停。一般匯入頁可能冇新建 D1 資料庫同 `HOST_PASSWORD` 欄。返嚟呢個 GitHub 頁面，**再撳一次原本嘅 Deploy to Cloudflare**，揀啱啱連接嘅 GitHub 帳戶。
3. **揀副本名稱，設定房主密碼。** Cloudflare 會喺你嘅 GitHub 建立副本。如果帳戶已有同名倉庫，幫新副本改另一個名。保留新建 Worker 同 D1 資料庫嘅設定，喺 **Secrets** 填 `HOST_PASSWORD`。建議用密碼管理器產生 24 個隨機英數字元，自己保存。
4. **撳 Deploy。** 完成後開畫面提供嘅 HTTPS 網址，用房主密碼登入。喺「選單」撳「複製連結」同「複製密碼」，將兩樣分開傳俾朋友。

<details>
<summary>第一次用 Cloudflare 或 GitHub？</summary>

- 兩個新帳戶都先驗證電郵。如果提示設定 [workers.dev 子網域](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)，揀個未用過嘅名。
- GitHub 可能要先授權，再安裝 Cloudflare Workers & Pages。搵唔到自己嘅帳戶，揀 [Add GitHub account](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)。
- [部署按鈕](https://developers.cloudflare.com/workers/platform/deploy-buttons/)會幫你建立資料庫同房間服務。資源名重複先改名。`HOST_PASSWORD` 接受 16 至 256 個字元，請放喺 [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)，唔好寫入 GitHub 或網址。
- Build command 預設係 `npm run build`，Deploy command 係 `npm run deploy`，後者會先更新 D1 資料表，再執行 `wrangler deploy`。如果畫面顯示 `npx wrangler deploy`，請返嚟撳返安裝掣，確認見到新建 D1 同 `HOST_PASSWORD` 欄位先部署。

</details>

## 同朋友漫遊維港

| 中環海濱 · 香港摩天輪 | 尖沙咀 · 天星碼頭 |
| :---: | :---: |
| ![中環海濱嘅香港摩天輪](docs/screenshots/central.jpg) | ![尖沙咀天星碼頭](docs/screenshots/stars.jpg) |
| 車門開咗就行入去。企住睇景，或者揀個窗口位坐低。 | 跟住上層或下層指示，沿跳板行上船，搭天星小輪過海。 |
| **二人合照** | **尖沙咀 · 大聖誕樹** |
| ![兩位朋友嘅遊戲合照](docs/screenshots/portraits.jpg) | ![尖沙咀海旁嘅大聖誕樹](docs/screenshots/tree.jpg) |
| 同朋友企埋一齊，喺「選單」揀「相機」，按 `P` 影相。 | 撳小地圖搜尋「大聖誕樹」，由 K11 MUSEA 出發去打卡。 |

遊戲實拍 · [© 香港特別行政區政府地政總署](https://www.landsd.gov.hk/) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)

<details>
<summary>點樣量度 1:1？</summary>

我哋用[香港 1980 方格網](https://www.geodetic.gov.hk/tc/gi/refdoc.htm)，地圖上每個水平單位對應一米。以下係用[地政總署三維行人網絡](https://data.gov.hk/en-data/dataset/hk-landsd-openmap-3d-pedestrian-network)對照遊戲地圖嘅兩個例子。

| 量度位置 | 地政資料 | 遊戲地圖 |
| --- | ---: | ---: |
| 星光大道兩段相連嘅行人路，沿路量度平面距離 | 327.57 米 | 327.75 米 |
| 尖沙咀同中環七號碼頭兩個上層通道起點之間嘅直線距離 | 1,102.46 米 | 1,102.49 米 |

可步行範圍集中喺兩岸海旁。部分通道、室內、節日裝飾同渡輪靠泊路線按玩法調整。船程約 85 秒，班次以遊戲時間表為準。
</details>

## 有咩玩

- **同行同聊天**　連房主最多八人。按 `Enter` 打字，`H` 揮手，`1` 至 `7` 做動作。按 `G` 換衫、揀髮型，亦可以用相片捏面，原相留喺自己部機。
- **搵路同睇景**　撳小地圖或按 `M` 搜尋景點、街名同揀路線。用方向鍵或 `W A S D` 行路，連按兩下再按住就跑。手機喺左下角拖動行路。拖曳轉方向，`V` 切換第一身同第三身，`B` 鳥瞰。
- **搭天星小輪**　尖沙咀天星碼頭同中環七號碼頭每五分鐘輪流開船。尖沙咀逢 00、10、20、30、40、50 分開，中環逢 05、15、25、35、45、55 分開。上、下層都可以沿跳板行入，企住睇景或揀位坐，按 `F` 睇船期同座位。
- **行港島海濱**　去中環嘉年華行攤位、睇旋轉飛椅同馬戲大帳篷。摩天輪開門時行入去，每卡最多四人。可以企、指住空位坐低、起身換位。車廂、船艙同海旁長櫈都可以用 `E` 坐低或起身。
- **合照同打卡**　去星光大道、大聖誕樹或鐘樓廣場，喺「選單」→「相機」揀人像近鏡、維港合照或廣角合照。按 `P` 儲存 PNG。地圖、模型同聲效來源可喺「選單」→「鳴謝」查看。
- **煙花同燈光**　房主可以開 1 至 30 分鐘手動場，配合幻彩詠香江同三隊無人機。1 月 1 號煙花由香港時間 2026 年 12 月 31 日 23:59:50 倒數，零時開始，00:15 完場。想預留 YouTube 配樂，房主喺倒數前貼連結，撳「留俾1月1號」。冇預留就播原創配樂。
- **無人機定時場**　遊戲內香港時間 2026 年 12 月 30 日同 2027 年 1 月 1 日兩晚，20:00 同 21:00 各演十五分鐘。地圖揀「尖東海旁 · 銅鑼灣無人機」睇。跨年倒數同零時場冇無人機。

## 兩分鐘試玩 · Chrome 做房主，Safari 做訪客

兩邊都要支援 **WebGL 2**。實際表現視乎裝置、瀏覽器同設定，將兩個視窗並排留喺前景，唔好最小化或切去其他分頁。等兩邊載入場景後先開始計時。

1. **入房**　Chrome 用房主密碼登入。複製今場邀請連結，喺 Safari 開啟，用另一個暱稱同 32 位房間密碼入房。
2. **頭 30 秒**　兩邊按 `R` 返尖沙咀觀景台，望向海面。Chrome 按 `H` 揮手，Safari 按 `Enter` 打句招呼，再按 `Enter` 送出。睇吓兩邊有冇同步。
3. **跟住一分鐘**　Chrome 開「選單」→「煙花匯演」，揀「1 分鐘」，網址留空，撳「全房一齊開始」。五秒後兩邊應該一齊放煙花，播預設原創配樂。Safari 喺「選單」將「配樂」靜音，Chrome 應該照有聲。再撳一次喇叭恢復聲音。環境聲、人聲同配樂可以分開較。
4. **最後試配樂**　完場後，Chrome 可以貼一條容許嵌入嘅 YouTube 影片，撳「試播」。試播只限房主部機。正式用影片開場時，每部機會自行連接 YouTube，跟房間時鐘自動播。瀏覽器擋住自動播放先需要點一下畫面開聲，或撳播放器上方嘅「撳一下播放」。

## 房間管理同私隱

- **邀請**　每間房有自己嘅 32 位密碼，包含大楷、小楷同數字。撳「顯示」可以核對，唔好將房主密碼傳俾朋友。第一次可以用無痕視窗做訪客試入房。
- **關房**　通常預設兩小時。香港時間 2026 年 12 月 31 日 18:00 至零時前開嘅房，預設最少開到 1 月 1 日 00:30。房主可以喺選單撳「更改」。只關瀏覽器唔會即刻散場。想即時作廢連結同密碼，請揀「即時關房」。下次開場會有新邀請。
- **再登入**　房主登入有效 12 小時，延長關房時間唔會延長登入。如果朝早已經試過，建議除夕夜另開無痕視窗登入，避免倒數期間要再登入。公用電腦請用無痕視窗，離開時關閉所有無痕分頁。更改密碼後，新連線要重新登入。已連接嘅玩家未必即時斷線。
- **私隱**　地圖、程式同素材可以公開讀取。邀請連結同密碼控制入房。房內玩家可以睇今場之前嘅聊天。防止連續試密碼用嘅來源標記會隨每場改變，房間唔會保存原始 IP。

[玩法同按鍵](docs/INTERACTIONS.md) · [煙花同配樂](docs/FIREWORKS.md) · [天星小輪](docs/FERRY.md) · [資料同素材來源](CREDITS.md)

## 開房要幾錢？

**八個人玩兩個鐘，用全新 Workers Free 帳戶預計合共 US$0。** 朋友用邀請連結入房，唔使各自付費。用預設 `workers.dev` 網址同遊戲原創配樂，唔使買域名。

如果由除夕 18:00 玩到翌日 00:30，八個人全程行緊，**預計用咗免費房間每日請求額度約 94%**。同一帳戶之前開過房、經常停步再起行、做動作或者重連，都有機會超額中斷。香港時間朝早 8 點先重設，過咗午夜仍然計同一日。

| 八人一房，每場長度 | 每場房間請求估算 | Free 每日一場 | 每月 30 場房間請求估算 | Paid 每月 30 場總額 |
| --- | ---: | ---: | ---: | ---: |
| 15 分鐘 | 3,620 | US$0 | 108,600 | US$5.00 |
| 2 小時 | 28,904 | US$0 | 867,120 | US$5.00 |
| 6 小時 | 86,696 | US$0 | 2,600,880 | US$5.30 |
| 6.5 小時 | 93,920 | US$0 | 2,817,600 | US$5.30 |

上表按每人每秒傳 10 次普通移動、每 30 秒校時一次、每人接駁一次估算。未計其他操作。假設同一帳戶每日只開一場，其他資源都喺內含額度內。Paid 已包每月 US$5 基本費，每月只玩一場亦要 US$5。以上係美元、未計稅，實際收費以帳戶用量為準。Free 超額唔會自動升級。

如果 20 組朋友各自用自己嘅 Free 帳戶安裝，每組玩兩個鐘，符合上面假設就合共 US$0。同一帳戶開多間房就會共用額度。

<details>
<summary>Chrome、Safari 點計訊息？長場仲有幾多餘額？</summary>

**每條連線分開計。** 用 Chrome 做房主、Safari 做訪客同時入房，就係兩個玩家。房間每收到一個位置更新，就計一個入站 WebSocket 訊息。就算轉發畀另外七個人，出站廣播都唔會乘七收費。企定、坐船或者坐摩天輪，位置冇變就唔會重複上傳。

- 一至五人時，普通移動最密每 65 毫秒傳一次。六至八人改為每 96 毫秒，穩定 60 fps 行路約每秒 10 次。瀏覽器、裝置同畫面更新速度會影響實際次數。其他玩家嘅畫面平滑延遲分別係 78 同 115 毫秒，喺本機處理，唔會另外傳訊息。
- 聊天、查聊天紀錄、手勢、換衫、坐低、上落船、傳送、停步補發最後位置同索取配樂等，都可能即時發訊息。遊戲校時用嘅 JSON `ping` 亦計入站，返到分頁會再對時。WebSocket 協議本身嘅 Ping 同房間送出嘅配樂分段就唔計入站。
- [Durable Objects 計費](https://developers.cloudflare.com/durable-objects/platform/pricing/)將 20 個入站訊息折算成 1 次運算請求。接駁同重連每次另計 1 次，房間鬧鐘觸發亦另計。以 6.5 小時為例，`8 × 10 × 23,400 ÷ 20 = 93,600` 次移動請求，加 312 次校時請求同 8 次接駁，合共 93,920 次。
- Cloudflare 嘅分析頁會顯示未折算嘅訊息量。上面一場 6.5 小時，連校時有 1,878,240 個入站訊息，計費先除以 20。
- **普通移動嘅理論上限**按每人每秒 `1,000 ÷ 96` 次計。八人連續行 6 小時最多約 90,000 次移動請求，6.5 小時約 97,500 次。連上表校時同接駁分別係 90,296 同 97,820 次。後者只餘約 2,180 次請求畀其他用量。即時操作可以超出普通移動頻率，呢個數唔係全房用量上限。

</details>

<details>
<summary>月費、其他限額同 Cloudflare 官方收費表</summary>

[Workers Paid](https://developers.cloudflare.com/workers/platform/pricing/) 每月基本費包首 100 萬次房間請求。按 [Durable Objects 進位方式](https://developers.cloudflare.com/durable-objects/platform/pricing/)，每月 30 場、每場 6.5 小時，扣除內含額度後餘 1,817,600 次，向上計兩個 100 萬單位。每單位 US$0.15，所以係 `US$5 + 2 × US$0.15 = US$5.30`。每月 30 場、每場兩小時就未用完首 100 萬次。

| 項目 | 同一帳戶共用嘅額度同今個遊戲嘅用法 |
| --- | --- |
| [Workers](https://developers.cloudflare.com/workers/platform/limits/) | Free 每日 100,000 次 HTTP 請求，每次 10 ms CPU。登入、建立 WebSocket 同素材下載都會[先經 Worker](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)。連線後嘅訊息唔會逐個再計 Workers 請求。Paid 每月包 1,000 萬次請求同 3,000 萬 CPU 毫秒。 |
| [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) | 房間請求同 Workers 分開計。Free 每日 100,000 次、13,000 GB-s。Paid 每月包 100 萬次、400,000 GB-s。同房時間毋須乘八。就算成場 6.5 小時都計活躍，按 128 MB 計約 2,995 GB-s，30 場約 89,856 GB-s。 |
| [房間 SQLite 儲存](https://developers.cloudflare.com/durable-objects/platform/pricing/#storage-billing) 同 [D1](https://developers.cloudflare.com/d1/platform/pricing/) | Free 兩項各有每日讀 500 萬行、寫 10 萬行同合共 5 GB 儲存空間。房間設定同鬧鐘會用到儲存。每間房最多一行 D1 匯演設定，一般行路、對話、登入同換造型唔會寫 D1。 |
| [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) | Free 每月 3,000 分鐘，每次建置最多 20 分鐘。Free 每個版本最多 20,000 個靜態檔案，每檔最多 25 MiB。 |

</details>

## 如果入唔到

- 見唔到 `HOST_PASSWORD` 欄，請發佈者核對範本根目錄有冇 `.dev.vars.example`。部署失敗先開 Workers Builds 嘅紀錄。確認使用新建資料庫，D1 綁定叫 `DB`，Durable Object 綁定叫 `ROOM`、類別叫 `Harbour`，有 `LOGIN_LIMIT` 同 `ASSETS`。保留設定檔內嘅遷移，同時保留按鈕為你填入嘅資料庫 ID。
- 見到 503，先檢查 Worker 嘅 **Settings → Variables and Secrets**。確認 `HOST_PASSWORD` 係 Secret 並符合長度，同時檢查 `LOGIN_LIMIT` 仍然有綁定。儲存同部署新版本，唔好將值貼入問題報告。登入太多次會暫停一陣，[限速按 Cloudflare 節點計](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)。429 持續就要查每日額度。
- 訪客先核對今場邀請同密碼。見到「房主登入」就重新打開房主傳嚟嘅完整邀請連結，保留 `?join` 部分。舊邀請失效或者房滿要等房主處理。網絡封鎖 WebSocket 亦會令多人房無法連線。

## 授權

本專案嘅 [MIT 授權](LICENSE) 只適用於原創程式碼。

**原創素材**　原創美術、音效同音樂《Harbour Lights》可以隨遊戲部署，包括商用遊戲部署。要保留鳴謝，唔可以拆售素材。

地圖、測繪數據、相片、模型、紋理、遊戲截圖等輸出素材同第三方內容唔屬於程式碼嘅 MIT 授權。使用時請遵守各自嘅條款，詳見[素材同出處](CREDITS.md)及[第三方授權聲明](THIRD_PARTY_NOTICES.txt)。
