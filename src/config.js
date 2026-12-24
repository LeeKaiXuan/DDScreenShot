// 改這裡再重新載入插件即可。bufferSeconds 只是預設值，在回補視窗選過秒數後以選的為準。
globalThis.DDScreenShot = {
  config: {
    folder: 'DDScreenShot',       // 「下載」資料夾底下的子資料夾
    bufferSeconds: 5,             // 可回補的秒數
    bufferSecondsOptions: [5, 10, 15, 30], // 回補視窗裡可選的秒數
    bufferFps: 10,                // 每秒暫存幾張
    losslessMaxPixels: 2560 * 1440, // 超過此解析度時，回補改用 JPEG 暫存
    losslessMaxBytes: 500 * 1024 ** 2, // 無損暫存預估超過這個記憶體用量時，也改用 JPEG
    jpegQuality: 0.95,
    gifMaxSide: 480,              // GIF 長邊的像素；越大檔案越大
    gifFps: 15,                   // 錄製 GIF 時每秒幾張（回補做成的 GIF 沿用 bufferFps）
    gifMaxSeconds: 15,            // 錄到這個長度自動停止
    maxTitleLength: 80,
  },
  adapters: [],
};
