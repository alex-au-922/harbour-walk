# 維港漫遊 · 用 Cloudflare 開房

每班朋友只需一個房主安裝。**如果你收到邀請**，打開房主傳嚟嘅完整連結，填暱稱同今場 32 位房間密碼就可以入房。訪客唔使開 GitHub 或 Cloudflare 帳戶。

**房主由呢度開始**　[準備副本](#copy) → [匯入同部署](#build) → [建立資料表](#database) → [設定房主密碼](#password) → [雙人試玩](#check)

呢條路線由你先建立 GitHub 副本，再畀 Cloudflare 讀取。已經有副本就由第 2 步開始。就算副本嘅 README 有橙色部署掣，都唔使撳。

> **實測範圍**　2026 年 12 月 31 日用另一個 Cloudflare 帳戶，匯入一份由 Git 推送嘅私人副本。部署完成後驗證咗雙人入房、聊天、煙花時間同步同關房。公開 Fork 係另一種建立副本嘅方法，今次未實測。文末另有[範本按鈕說明](#template)。

<a id="copy"></a>

## 1. 喺 GitHub 準備一份副本

先登入自己嘅 [GitHub](https://github.com/) 同 [Cloudflare](https://dash.cloudflare.com/)。新帳戶要先驗證電郵。Cloudflare 如果叫你揀 `workers.dev` 子網域，揀個未有人用嘅名就得，唔使買域名。

以下兩個方法揀一個。用新名，例如 `my-harbour-2027`。如果已經有同名專案，改用另一個未用過嘅名。

### 公開副本 · 用瀏覽器

喺[原版 GitHub](https://github.com/alex-au-922/harbour-walk) 撳 **Fork → Create a new fork**，Owner 揀自己，複製 `main`。完成後核對網址入面嘅擁有者係你。[公開倉庫嘅 fork 一定係公開](https://docs.github.com/en/pull-requests/reference/forks)。想保留私人副本，或者你本身係原版擁有者，就用下面嘅方法。

### 私人副本 · 用 Git

喺 [GitHub 新建倉庫](https://github.com/new)，Owner 揀自己，揀 **Private**。唔好加入 README、.gitignore 或授權檔。複製新倉庫嘅 HTTPS 網址。

喺已經登入 GitHub 嘅 Git 環境，逐行執行下面嘅指令。**先將第三行嘅網址換成你啱啱建立嘅空白私人倉庫網址**。如果任何一步失敗，先停低核對資料，唔好強行覆蓋已有倉庫。

```sh
git clone --single-branch --branch main --no-tags https://github.com/alex-au-922/harbour-walk.git my-harbour-2027
cd my-harbour-2027
git remote add private-copy https://github.com/YOUR-USERNAME/my-harbour-2027.git
git push private-copy main:main
```

去自己嘅 GitHub 副本，確認 `main` 根目錄見到 `package.json`、`wrangler.jsonc` 同 `migrations/0001_show.sql`。唔好將房主密碼寫入倉庫。

<a id="build"></a>

## 2. 用 Cloudflare 匯入副本

> **先核對資料庫。** 喺自己副本嘅 [wrangler.jsonc](../wrangler.jsonc) 搵 `d1_databases`。`DB` 嘅 `database_id` 應該係 `00000000-0000-0000-0000-000000000000`。如果已經有實際 ID，下面嘅指令會沿用嗰個資料庫。想全新安裝，請改用未部署過嘅原版副本，同一個未用過嘅 Worker 名。

1. 喺 [Cloudflare Dashboard](https://dash.cloudflare.com/) 核對帳戶，揀 **Workers & Pages → Create application → From Git repository → Continue with GitHub**。
2. 首次連接要按 GitHub 提示完成登入同授權。如果用緊 **Only select repositories**，喺 [GitHub Apps](https://github.com/settings/installations) 搵 **Cloudflare Workers & Pages → Configure**，保留原有選項，只加今次嘅副本。儲存後返 Cloudflare 重新載入清單。
3. 喺 **Select a repository** 揀自己嘅副本，撳 **Next**。確認擁有者同倉庫名，揀 `main`，根目錄保持預設。呢個匯入頁面冇 D1 同房主密碼欄係正常嘅。
4. Worker 名填 `my-harbour-2027`。**如果改名，記住同步更改下面 Build command 入面嘅 `my-harbour-2027`**。名稱用小寫英數字同連字號。

**Build command**　複製下面完整一行，取代預設值。

```sh
npm run build && node -e 'const f=require("fs"),p="wrangler.jsonc",c=JSON.parse(f.readFileSync(p));c.name="my-harbour-2027";if(c.d1_databases[0].database_id==="00000000-0000-0000-0000-000000000000"){c.d1_databases=[{binding:"DB"}]};f.writeFileSync(p,JSON.stringify(c))'
```

**Deploy command**　用以下一行。

```sh
npx wrangler deploy
```

建置指令會編譯遊戲，喺建置環境設定 Worker 名稱，將範本嘅全零資料庫 ID 換成只指定 `DB` 嘅綁定，等 Wrangler [自動配置 D1](https://developers.cloudflare.com/workers/wrangler/configuration/#automatic-provisioning)。唔會改你 GitHub 入面嘅檔案。

只部署主分支就關閉 **Enable Preview builds**。要直接使用遊戲登入頁，保持 **Protect with Cloudflare Access** 關閉。唔好將房主密碼填入 Build variables。核對完撳 **Deploy**，等 **Deployments** 顯示成功。

> 呢個階段開新網址，可能會見到「房主未完成安裝設定」同 HTTP 503。繼續完成第 3、4 步。

<a id="database"></a>

## 3. 喺新 D1 建立煙花資料表

去新 Worker 嘅 **Bindings**，核對有 `ROOM`、`DB`、`LOGIN_LIMIT` 同 `ASSETS`。由 `DB` 打開連住嘅新 D1 資料庫。自動建立嘅名稱通常係 Worker 名加 `-db`，以實際綁定為準。**唔好揀其他專案嘅資料庫。**

![喺新 D1 揀 Console](screenshots/install/console.jpg)

喺 **Console** 貼上以下 [migrations/0001_show.sql](../migrations/0001_show.sql) 嘅建表語句，執行一次。

```sql
CREATE TABLE IF NOT EXISTS harbour_show (
  room TEXT PRIMARY KEY,
  start_ms INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  video_id TEXT,
  new_year_id TEXT
) WITHOUT ROWID;
```

![執行成功提示](screenshots/install/sql-result.jpg)

<a id="password"></a>

## 4. 設定房主密碼

返去新 Worker，揀 **Settings → Runtime variables and secrets → Add variable**。部分介面會顯示 **Variables and Secrets**。

| 欄位 | 點填 |
| --- | --- |
| Environment | 只揀 **Production** |
| Key | `HOST_PASSWORD` |
| Type | **Secret**，見到核取方格就先勾選 |
| Value | 用密碼管理器產生並保存 24 個隨機英數字元。可用長度係 16 至 256 個字元。 |

**下圖係未勾 Secret 嘅畫面。請先勾右下角 Secret，再輸入密碼。**

![填寫密碼前嘅欄位](screenshots/install/secret-before.jpg)

撳 **Add 1 variable and deploy** 或儲存並部署，等畫面顯示 **Value encrypted**。重新開啟新 Worker 嘅 HTTPS 網址，應該見到「房主登入」。

![只顯示 Value encrypted](screenshots/install/secret-saved.jpg)

<a id="check"></a>

## 5. 試埋訪客同煙花

1. 房主登入，輸入暱稱，等場景載入。喺「選單」撳「複製連結」同「複製密碼」，分開傳送。**只分享今場嘅 32 位房間密碼，房主密碼自己保管。**
2. 用另一個瀏覽器或無痕視窗做訪客，開邀請連結，輸入另一個暱稱同房間密碼。兩邊開「選單」，應該都見到 **2 / 8 人**。訪客會見到「房主在線」。

| 房主 | 訪客 |
| --- | --- |
| ![房主見到兩人同可以更改關房時間](screenshots/install/host.png) | ![訪客見到兩人同房主在線](screenshots/install/guest.png) |

3. 各自按 Enter 傳一句訊息，確認對方睇到。房主揀「選單 → 煙花匯演 → 1 分鐘」，影片網址留空，撳「全房一齊開始」。兩邊應該一齊倒數開場。呢一步會用到 D1。
4. 試完由房主撳「即時關房」再確認。舊邀請應該失效。只關分頁會保留房間，直至到鐘或房主確認關房。

<a id="help"></a>

## 如果卡住

| 情況 | 檢查位置 |
| --- | --- |
| 清單搵唔到副本 | 核對 GitHub 擁有者，再跟第 2 步加返指定 repo。唔好貿然移除其他專案共用嘅 GitHub App。 |
| 建置失敗 | 開 **Deployments → Build** 睇第一個錯誤。核對 Worker 名、Build command 入面嘅名稱、分支同兩條指令。 |
| 設定密碼後仍然 503 | 確認執行時 Production Secret 嘅名稱、長度、最新部署狀態同 `LOGIN_LIMIT` 綁定。唔好將密碼貼入問題報告。 |
| 入到房但開唔到煙花 | 核對 `DB` 指向今次新建嘅 D1，再檢查第 3 步有冇成功建立 `harbour_show`。 |
| 訪客見到「房主登入」 | 重新複製完整邀請連結，保留 `?join` 部分。確認今場未關房，密碼係今場嗰組。 |

<a id="template"></a>

## 另一個方法 · 自動建立副本

如果揀用 [README](../README.md#我想做房主) 入面嘅 **Deploy to Cloudflare** 按鈕，Cloudflare 會嘗試代你建立新倉庫。呢個方法嘅指令同第 2 步唔同，唔好混用。

- **範本表單**要同時見到新建 D1 同 `HOST_PASSWORD`。想私人副本就勾 **Create private Git repository**。核對 Build command 係 `npm run build`，Deploy command 係 `npm run deploy`，後者包含建表步驟。部署成功就去[雙人試玩](#check)。
- 如果授權後只見到 **Select a repository**，已有副本就由[第 2 步](#build)繼續。未有副本而想用範本，可以返 README 再撳一次原本嘅部署掣。
- 如果出現 **Your GitHub authorization has expired**，先核對有冇建立部分資源。今次實測呢個方法喺建立副本時出錯，改用[自行準備副本](#copy)再匯入就成功。重裝 GitHub App 可能影響其他專案，請先睇[官方授權說明](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)。

[返遊戲首頁](../README.md) · [玩法同按鍵](INTERACTIONS.md) · [煙花同配樂](FIREWORKS.md)
