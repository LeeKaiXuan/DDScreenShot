// 之後的設定頁會覆寫這些值；目前直接改這裡再重新載入插件即可。
globalThis.DDScreenShot = {
  config: {
    folder: 'DDScreenShot',       // 「下載」資料夾底下的子資料夾
    bufferSeconds: 5,             // 可回補的秒數
    bufferFps: 10,                // 每秒暫存幾張
    losslessMaxPixels: 2560 * 1440, // 超過此解析度時，回補改用 JPEG 暫存
    jpegQuality: 0.95,
    gifMaxSide: 480,              // GIF 長邊的像素；越大檔案越大
    gifFps: 15,                   // 錄製 GIF 時每秒幾張（回補做成的 GIF 沿用 bufferFps）
    gifMaxSeconds: 15,            // 錄到這個長度自動停止
    maxTitleLength: 80,
  },
  adapters: [],
};
