# DDScreenShot 直播截圖

在 YouTube 直播或影片中一鍵截圖，並可回補前 5 秒錯過的瞬間。適用 Chrome、Edge、Brave。

## 安裝

1. 開啟 `chrome://extensions`（Edge 為 `edge://extensions`）。
2. 開啟「開發人員模式」。
3. 按「載入未封裝項目」，選取這個資料夾。
4. 重新整理已經開著的 YouTube 分頁。
5. 到瀏覽器的下載設定，關閉「下載前詢問每個檔案的儲存位置」，否則每次存檔都可能跳出視窗。

修改程式碼後，要在擴充功能頁按重新載入，再重新整理 YouTube 分頁。

## 使用

| 動作 | 觸發方式 |
|---|---|
| 截取目前畫面 | 播放器的相機按鈕、`S`、`Alt+S`、工具列圖示 |
| 回補前 5 秒 | 相機旁的倒轉按鈕、`Shift+S`、`Alt+Shift+S` |

焦點在聊天室時，請用 `Alt` 開頭的快捷鍵。`Alt` 組合鍵可在 `chrome://extensions/shortcuts` 修改；沒反應時也請到該頁確認是否被其他插件占用。

挑選視窗：`←` `→` 移動、`空白鍵` 多選、`Enter` 儲存、`Esc` 取消；雙擊縮圖直接儲存該張。

## 檔案

存到 `下載/DDScreenShot/`，檔名為 `日期-標題-時間軸`，例如 `20261224-標題-01h23m45s678.png`。
抓不到時間軸時（例如廣告期間）改用現實時間，例如 `213045678`。

- 解析度等於當下的播放畫質。
- 1440p 以下，回補存成無損 PNG；超過 1440p 時改用 JPEG 暫存。
- 受 DRM 保護的影片無法截圖。

## 調整

秒數、每秒張數、資料夾名稱等都在 `src/config.js`。

## 新增網站

1. 參考 `src/adapters/youtube.js` 開頭的介面說明，新增一個轉接器。
2. 在 `manifest.json` 的 `host_permissions` 與 `content_scripts` 加入該網站。

## 測試

用瀏覽器開啟 `tests/naming.html` 可檢查命名規則。
