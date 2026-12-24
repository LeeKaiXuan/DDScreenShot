// 檔名規則：日期-標題-timestamp。純函式，不依賴網頁或擴充功能 API。
(() => {
  const FULL_WIDTH = {
    '<': '＜', '>': '＞', ':': '：', '"': '＂', '/': '／',
    '\\': '＼', '|': '｜', '?': '？', '*': '＊',
  };
  const pad = (n, width = 2) => String(n).padStart(width, '0');

  function sanitizeTitle(title, maxLength = 80) {
    const clean = String(title ?? '')
      .replace(/\s+/g, ' ')
      .replace(/[\p{Cc}\p{Cf}]/gu, '')
      .replace(/[<>:"/\\|?*]/g, (c) => FULL_WIDTH[c]);
    // 依碼位截斷，避免把 emoji 切成亂碼
    const cut = Array.from(clean).slice(0, maxLength).join('');
    return cut.replace(/^[\s.]+|[\s.]+$/g, '') || 'untitled';
  }

  const formatDate = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

  const formatClock = (d) =>
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}${pad(d.getMilliseconds(), 3)}`;

  function formatStreamTime(seconds) {
    const ms = Math.round(seconds * 1000);
    const h = Math.floor(ms / 3600000);
    const m = Math.floor(ms / 60000) % 60;
    const s = Math.floor(ms / 1000) % 60;
    return `${pad(h)}h${pad(m)}m${pad(s)}s${pad(ms % 1000, 3)}`;
  }

  // streamSeconds 抓不到時（null / NaN / 負值）改用現實時間
  function buildFilename({ date, title, streamSeconds, ext }, maxTitleLength) {
    const hasStreamTime = Number.isFinite(streamSeconds) && streamSeconds >= 0;
    const stamp = hasStreamTime ? formatStreamTime(streamSeconds) : formatClock(date);
    return `${formatDate(date)}-${sanitizeTitle(title, maxTitleLength)}-${stamp}.${ext}`;
  }

  DDScreenShot.naming = { sanitizeTitle, formatDate, formatClock, formatStreamTime, buildFilename };
})();
