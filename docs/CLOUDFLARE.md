# 維港漫遊 · 3 步開房

**收到朋友邀請？** 開完整邀請連結，填暱稱同今場嘅 **32 位房間密碼** 就玩得。訪客唔使裝嘢，亦唔使 GitHub 或 Cloudflare 帳戶。

**想做房主？** 每班朋友一個人做一次就得。先登入 [GitHub](https://github.com/) 同 [Cloudflare](https://dash.cloudflare.com/)。新帳戶按提示驗證電郵同揀個未用過嘅 `workers.dev` 子網域，唔使買域名。

[① 複製遊戲](#copy)　→　[② 匯入 Cloudflare](#build)　→　[③ 設定房主密碼](#password)　·　[雙人試玩](#check)　·　[排錯](#help)

<a id="copy"></a>

## 1. 複製遊戲

用瀏覽器打開 [GitHub Fork 頁面](https://github.com/alex-au-922/harbour-walk/fork)，Owner 揀自己，複製 `main`，撳 **Create fork**。確認副本顯示喺你嘅 GitHub 帳戶之下。已經有最新版副本可以直接去第 2 步。

[公開 repo 嘅 Fork 會公開](https://docs.github.com/en/pull-requests/reference/forks)。密碼留喺 Cloudflare，唔好寫入 GitHub。

<a id="private"></a>

<details>
<summary>想要私人副本，或者你本身係原版擁有者？用 Git 複製。</summary>

喺 [GitHub 新建倉庫](https://github.com/new)，Owner 揀自己，揀 **Private**。唔好加入 README、.gitignore 或授權檔。複製新倉庫嘅 HTTPS 網址。

喺已經登入 GitHub 嘅 Git 環境，逐行執行下面嘅指令。**先將第三行嘅網址換成你啱啱建立嘅空白私人倉庫網址**。如果任何一步失敗，先停低核對資料，唔好強行覆蓋已有倉庫。

```sh
git clone --single-branch --branch main --no-tags https://github.com/alex-au-922/harbour-walk.git my-harbour-2027
cd my-harbour-2027
git remote add private-copy https://github.com/YOUR-USERNAME/my-harbour-2027.git
git push private-copy main:main
```

去自己嘅 GitHub 副本，確認 `main` 根目錄見到 `package.json`、`wrangler.jsonc` 同 `migrations/0001_show.sql`。

</details>

<a id="build"></a>

## 2. 匯入 Cloudflare

喺 [Cloudflare Dashboard](https://dash.cloudflare.com/) 揀啱帳戶，跟 **Workers & Pages → Create application → From Git repository → Continue with GitHub**。授權後揀自己嘅副本，撳 **Next**。

**搵唔到副本？** 去 [GitHub Apps](https://github.com/settings/installations) 揀 **Cloudflare Workers & Pages → Configure**。如果用緊 **Only select repositories**，保留原有選項，加今次嘅副本。儲存後返原本 Cloudflare 匯入分頁，重新載入一次。

喺設定頁填好以下三格。專案名要揀個未用過嘅名。

| 欄位 | 填呢個 |
| --- | --- |
| Project name | `my-harbour-2027` |
| Build command | `npm run build:cf` |
| Deploy command | `npx wrangler deploy` |

想改名，例如 Project name 填 `my-harbour-abc`，就將 Build command 改成 `npm run build:cf -- my-harbour-abc`。用小寫英文字母、數字同連字號。

有分支選項就揀 `main`，冇就確認 GitHub 預設分支係 `main`。根目錄用預設值。只部署主分支就關閉 **Enable Preview builds**。用遊戲登入頁就保持 **Protect with Cloudflare Access** 關閉。

撳 **Deploy**，等部署成功。呢頁冇密碼欄係正常嘅，唔好將密碼填入 Build variables。

<a id="database"></a>

> 確認副本嘅 `package.json` 有 `build:cf`。新版會[自動配置 D1](https://developers.cloudflare.com/workers/wrangler/configuration/#automatic-provisioning)，第一次儲存煙花設定時自動建表。唔使打開 D1 Console。未設房主密碼之前，網址會顯示「房主未完成安裝設定」或 503，做埋第 3 步就得。

<a id="password"></a>

## 3. 設定房主密碼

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

## 開房邀請朋友，一齊試煙花

1. 用房主密碼登入自己嘅 Worker 網址，輸入暱稱，等場景載入。喺「選單」撳「複製連結」同「複製密碼」，分開傳送。**只分享今場嘅 32 位房間密碼，房主密碼自己保管。**
2. 想自己試兩人入房，用另一個瀏覽器或無痕視窗做訪客，開邀請連結，輸入另一個暱稱同房間密碼。兩邊開「選單」，應該都見到 **2 / 8 人**。訪客會見到「房主在線」。

| 房主 | 訪客 |
| --- | --- |
| ![房主見到兩人同可以更改關房時間](screenshots/install/host.png) | ![訪客見到兩人同房主在線](screenshots/install/guest.png) |

3. 各自按 Enter 傳一句訊息，確認對方睇到。房主揀「選單 → 煙花匯演 → 1 分鐘」，影片網址留空，撳「全房一齊開始」。兩邊應該一齊倒數開場。
4. 試完由房主撳「即時關房」再確認。舊連結可能仍然開到暱稱頁，但用舊密碼提交後應該顯示「房間已經關閉」。只關分頁會保留房間，直至到鐘或房主確認關房。

**房主由邊個做？** 用房主密碼登入嘅人先可以做房主。每間房同時只得一個房主，可以開煙花、更改關房時間同關房。房主離線，訪客都唔會接手。關房再開會有新連結同房間密碼，房主密碼照舊。

<a id="help"></a>

## 如果卡住

| 情況 | 檢查位置 |
| --- | --- |
| 清單搵唔到副本 | 核對 GitHub 擁有者，再跟第 2 步加返指定 repo。唔好貿然移除其他專案共用嘅 GitHub App。 |
| 建置失敗 | 開 **Deployments → Build** 睇第一個錯誤。核對 Project name 同上面兩條指令。見到 `Missing script: "build:cf"` 代表副本太舊，請用最新版。已有實際 D1 ID 嘅設定會停止匯入，請用全新副本，保留原來嘅資料庫。 |
| 設定密碼後仍然 503 | 確認執行時 Production Secret 嘅名稱、長度、最新部署狀態同 `LOGIN_LIMIT` 綁定。唔好將密碼貼入問題報告。 |
| 入到房但開唔到煙花 | 用房主身份試開。去 Worker 嘅 **Bindings** 核對 `DB` 指向今次嘅 D1，亦有 `ROOM`、`LOGIN_LIMIT` 同 `ASSETS`。剛部署好未開過煙花，資料庫可以係空嘅。 |
| 訪客見到「房主登入」 | 重新複製完整邀請連結，保留所有參數，包括 `join=`。確認今場未關房，密碼係今場嗰組。 |

<a id="template"></a>

## 另一個方法 · 自動建立副本

如果揀用 [README](../README.md#我想做房主) 入面嘅 **Deploy to Cloudflare** 按鈕，Cloudflare 會嘗試代你建立新倉庫。呢個方法嘅指令同第 2 步唔同，唔好混用。

- **範本表單**要同時見到新建 D1 同 `HOST_PASSWORD`。想私人副本就勾 **Create private Git repository**。核對 Build command 係 `npm run build`，Deploy command 係 `npm run deploy`，後者包含建表步驟。部署成功就去[雙人試玩](#check)。
- 如果授權後只見到 **Select a repository**，已有副本就由[第 2 步](#build)繼續。未有副本而想用範本，可以返 README 再撳一次原本嘅部署掣。
- 如果出現 **Your GitHub authorization has expired**，先核對有冇建立部分資源。今次實測呢個方法喺建立副本時出錯，改用[自行準備副本](#copy)再匯入就成功。重裝 GitHub App 可能影響其他專案，請先睇[官方授權說明](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)。

**測試範圍**　私人副本經 Cloudflare 匯入、設定房主密碼、雙人入房、聊天、同步煙花同關房已經喺雲端試過，當次係手動建表。新版短指令同空白 D1 自動建表已通過本機建置同雙人模擬測試。公開 Fork 同新版完整雲端流程尚未實測。

[返遊戲首頁](../README.md) · [玩法同按鍵](INTERACTIONS.md) · [煙花同配樂](FIREWORKS.md)
