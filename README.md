# 維港漫遊 · 2027

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/alex-au-922/harbour-walk)

![維港跨年夜 · 兩岸夜景同海上煙花](docs/screenshots/harbour.jpg)

行星光大道，搭天星小輪過海，再喺摩天輪揀個窗口位睇煙花。香港時間 **2027 年 1 月 1 日零時** 自動開始，放足十五分鐘。平時都可以自己開場。

預設配樂係原創器樂《Harbour Lights》，房主亦可以選用 YouTube。全房跟同一個時間開播，個人音量可以喺「選單」調校。

**每組朋友只需一個人安裝，連房主最多八人。** 收到朋友邀請？直接開邀請連結，填暱稱同 32 位房間密碼就玩得，唔使登記帳戶。

## 我想做房主

1. **撳 Deploy to Cloudflare。** 登入 [Cloudflare](https://dash.cloudflare.com/sign-up) 同 [GitHub](https://github.com/signup)，按提示授權。Cloudflare 會喺你嘅 GitHub 建立一份副本。唔使下載檔案、裝工具或買域名。
2. **設定房主密碼。** 保留新建 Worker 同資料庫嘅設定。喺 **Secrets** 填 `HOST_PASSWORD`，建議用密碼管理器產生 24 個隨機英數字元，自己保存。只限房主登入用。
3. **撳 Deploy。** 等部署完成，開畫面提供嘅 HTTPS 網址，用房主密碼登入。入場後，喺「選單」撳「複製連結」同「複製密碼」，將兩樣分開傳俾朋友。

<details>
<summary>第一次用 Cloudflare 或 GitHub？</summary>

- 兩個新帳戶都先驗證電郵。如果提示設定 [workers.dev 子網域](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)，揀個未用過嘅名。
- GitHub 可能要先授權，再安裝 Cloudflare Workers & Pages。搵唔到自己嘅帳戶，揀 [Add GitHub account](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)。
- [部署按鈕](https://developers.cloudflare.com/workers/platform/deploy-buttons/)會幫你建立資料庫同房間服務。資源名重複先改名。`HOST_PASSWORD` 接受 16 至 256 個字元，請放喺 [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)，唔好寫入 GitHub 或網址。
- Build command 預設係 `npm run build`，Deploy command 係 `npm run deploy`，後者會先更新 D1 資料表，再執行 `wrangler deploy`。如果畫面顯示 `npx wrangler deploy`，請改返 `npm run deploy`，等佢第一次可以建表。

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

## 開房試玩

- **邀請**　每間房有自己嘅 32 位密碼，包含大楷、小楷同數字。撳「顯示」可以核對，唔好將房主密碼傳俾朋友。第一次可以用無痕視窗做訪客試入房。
- **關房**　通常預設兩小時。香港時間 2026 年 12 月 31 日 18:00 至零時前開嘅房，預設最少開到 1 月 1 日 00:30。房主可以喺選單撳「更改」。只關瀏覽器唔會即刻散場。想即時作廢連結同密碼，請揀「即時關房」。下次開場會有新邀請。
- **再登入**　房主登入有效 12 小時，延長關房時間唔會延長登入。如果朝早已經試過，建議除夕夜另開無痕視窗登入，避免倒數期間要再登入。公用電腦請用無痕視窗，離開時關閉所有無痕分頁。更改密碼後，新連線要重新登入。已連接嘅玩家未必即時斷線。
- **私隱**　地圖、程式同素材可以公開讀取。邀請連結同密碼控制入房。房內玩家可以睇今場之前嘅聊天。防止連續試密碼用嘅來源標記會隨每場改變，房間唔會保存原始 IP。

[玩法同按鍵](docs/INTERACTIONS.md) · [煙花同配樂](docs/FIREWORKS.md) · [天星小輪](docs/FERRY.md) · [資料同素材來源](CREDITS.md)

## 免費額度

小型私人房間可以由 Workers Free 開始。呢份設定唔會代你訂購付費計劃。同一帳戶嘅其他專案亦會用到額度，已用付費方案請先查看帳戶用量同收費。

| 項目 | 免費方案同今個遊戲嘅用法 |
| --- | --- |
| [Workers](https://developers.cloudflare.com/workers/platform/limits/) | 每日 100,000 次請求，每個 HTTP 請求 10 ms CPU。每個版本最多 20,000 個靜態檔案，每檔最多 25 MiB。為設定內容安全政策，遊戲素材都會[先經 Worker](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)並計入請求。 |
| [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) | SQLite 模式，每日 100,000 次請求、13,000 GB-s。每 20 個收到嘅 WebSocket 訊息按 1 次運算請求計，連線另計。八人連續兩小時每秒每人傳 15 次移動，估計用約 43,200 次運算請求。由傍晚六點不停行到凌晨半點可超過免費額度。靜止時唔會不斷傳移動。 |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) | 每日讀 500 萬行、寫 10 萬行。每間房最多一行匯演設定。一般行路、對話、登入同換造型唔會寫 D1。 |
| [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) | 每月 3,000 分鐘，每次建置最多 20 分鐘。 |

## 如果入唔到

- 見唔到 `HOST_PASSWORD` 欄，請發佈者核對範本根目錄有冇 `.dev.vars.example`。部署失敗先開 Workers Builds 嘅紀錄。確認使用新建資料庫，D1 綁定叫 `DB`，Durable Object 綁定叫 `ROOM`、類別叫 `Harbour`，有 `LOGIN_LIMIT` 同 `ASSETS`。保留設定檔內嘅遷移，同時保留按鈕為你填入嘅資料庫 ID。
- 見到 503，先檢查 Worker 嘅 **Settings → Variables and Secrets**。確認 `HOST_PASSWORD` 係 Secret 並符合長度，同時檢查 `LOGIN_LIMIT` 仍然有綁定。儲存同部署新版本，唔好將值貼入問題報告。登入太多次會暫停一陣，[限速按 Cloudflare 節點計](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)。429 持續就要查每日額度。
- 訪客先核對今場邀請同密碼。見到「房主登入」就重新打開房主傳嚟嘅完整邀請連結，保留 `?join` 部分。舊邀請失效或者房滿要等房主處理。網絡封鎖 WebSocket 亦會令多人房無法連線。
