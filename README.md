# DDScreenShot 直播截圖

在 YouTube 直播或影片中一鍵截圖或錄成 GIF，並可回補前幾秒錯過的瞬間。適用 Chrome、Edge、Brave。

## 安裝

1. 到 [Releases](https://github.com/LeeKaiXuan/DDScreenShot/releases/latest) 下載 `DDScreenShot-v<版號>.zip`，解壓縮到固定的資料夾（安裝後不能移動或刪除）。
2. 開啟 `chrome://extensions`（Edge 為 `edge://extensions`）。
3. 開啟「開發人員模式」。
4. 按「載入未封裝項目」，選取解壓縮後的資料夾。
5. 重新整理已經開著的 YouTube 分頁。
6. 到瀏覽器的下載設定，關閉「下載前詢問每個檔案的儲存位置」，否則每次存檔都可能跳出視窗。

更新時，用新版的檔案取代同一個資料夾的內容，在擴充功能頁按重新載入，再重新整理 YouTube 分頁。自行修改程式碼後也一樣要重新載入。

## 教學

安裝後開啟任一部 YouTube 影片或直播，播放器右下角會多出四個按鈕：

![播放器上的四個按鈕：截圖、回補、錄製 GIF、回補 GIF](docs/buttons.png)

### 1. 截圖

看到想要的畫面時按 `S`，右上角出現「已儲存」就完成了。

![按 S 截圖](docs/screenshot.gif)

### 2. 回補錯過的畫面

慢了一步也沒關係，按 `Shift+S` 會列出前幾秒的畫面。

1. 用 `←` `→` 找到想要的那張。
2. 只要一張就直接按 `Enter`；想要多張，在每一張上按 `空白鍵` 勾選，最後再按 `Enter`。

雙擊縮圖可以直接儲存該張，`Esc` 取消。

![按 Shift+S 挑選前幾秒的畫面](docs/recall.gif)

### 3. 錄製 GIF

按 `G` 開始，再按一次 `G` 停止並存檔。錄滿 15 秒會自動停止，換影片時也會停止並存檔。

![按 G 開始與停止錄製](docs/gif-record.gif)

### 4. 把前幾秒做成 GIF

精彩畫面已經過去時，按 `Shift+G` 開啟前幾秒的循環預覽。

1. 用 `←` `→` 移到開頭，按 `[` 設為起點。
2. 移到結尾，按 `]` 設為終點。
3. 按 `空白鍵` 播放確認，再按 `Enter` 儲存。

不設起點和終點，就是整段存檔。

![按 Shift+G 裁剪並儲存 GIF](docs/gif-recall.gif)

在截圖的回補視窗（`Shift+S`）按 `G` 也能存成 GIF；先勾選兩張以上，則只取最早到最晚之間的範圍。

### 5. 調整回補秒數

預設 5 秒。在任一個回補視窗的下方可改成 5、10、15 或 30 秒，會記住並套用到所有分頁。

![在回補視窗把秒數改成 10 秒](docs/seconds.gif)

改完後從當下開始累積，已經錯過的畫面無法再補。例如改成 10 秒，要再播放一會兒才會有完整的 10 秒。

秒數越長越吃記憶體：1080p 每 5 秒約 150 MB。無損暫存預估超過 500 MB 時會自動改用 JPEG，例如 1080p 選 30 秒、1440p 選 10 秒以上。

## 快捷鍵

| 動作 | 一般 | 焦點在聊天室時 |
|---|---|---|
| 截取目前畫面（也可按工具列圖示） | `S` | `Alt+S` |
| 回補前幾秒 | `Shift+S` | `Alt+Shift+S` |
| 開始／停止錄製 GIF | `G` | `Alt+G` |
| 把前幾秒做成 GIF | `Shift+G` | `Alt+Shift+G` |

`Alt` 組合鍵可在 `chrome://extensions/shortcuts`（Edge 為 `edge://extensions/shortcuts`）修改。

## 常見問題

- **沒有出現按鈕**：安裝或更新後要重新整理 YouTube 分頁。
- **回補的長度不足**：剛開啟頁面、換影片或調長秒數後，要播放滿那麼久才有完整長度；廣告期間不會暫存。
- **`Alt` 快捷鍵沒反應**：到上面的快捷鍵設定頁，確認是否被其他插件占用。
- **每次存檔都跳出視窗**：關閉瀏覽器的「下載前詢問每個檔案的儲存位置」。

## 檔案

存到 `下載/DDScreenShot/`，檔名為 `日期-標題-時間軸`，例如 `20261224-標題-01h23m45s678.png`。
抓不到時間軸時（例如廣告期間）改用現實時間，例如 `213045678`。

- 截圖的解析度等於當下的播放畫質。
- 1440p 以下，回補存成無損 PNG；超過 1440p 或記憶體用量過高時改用 JPEG 暫存。
- GIF 預設長邊 480 像素、錄製每秒 15 張（回補為 10 張）、無限循環、沒有聲音，最多 256 色。畫面變化大時，15 秒約可達 10 MB。
- 受 DRM 保護的影片無法截圖。

## 隱私

不收集、也不傳送任何資料，擷取和編碼都在本機完成。

| 權限 | 用途 |
|---|---|
| `downloads` | 把截圖和 GIF 存到下載資料夾 |
| `storage` | 記住回補秒數 |
| `www.youtube.com` | 在播放器加上按鈕並擷取畫面 |

## 調整

可選秒數、每秒張數、記憶體上限、GIF 尺寸與長度、資料夾名稱等都在 `src/config.js`。

## 新增網站

1. 參考 `src/adapters/youtube.js` 開頭的介面說明，新增一個轉接器。
2. 在 `manifest.json` 的 `host_permissions` 與 `content_scripts` 加入該網站。

## 開發

分支、版號、發布與測試方式見 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 授權

程式碼以 [MIT](LICENSE) 授權。這是非官方專案，與 YouTube、Google 無關；擷取內容的著作權屬於原作者，使用前請確認符合相關規範。

教學圖片取自 *Big Buck Bunny*，(c) copyright 2008, Blender Foundation / [www.bigbuckbunny.org](https://www.bigbuckbunny.org)，以 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 授權；畫面經過擷取、縮小並加上按鍵提示。
