// 在網頁本身的環境執行：只有這裡能呼叫 YouTube 播放器的方法。
// 事件派送是同步的，所以內容腳本送出 request 後會立刻收到 response。
document.addEventListener('ddscreenshot:request', () => {
  let info = {};
  try {
    const player = document.getElementById('movie_player');
    info = {
      playerTime: player?.getCurrentTime?.(),
      title: player?.getVideoData?.()?.title,
    };
  } catch {
    // 播放器尚未就緒或介面改版：回傳空資料，由內容腳本採用備援
  }
  document.dispatchEvent(new CustomEvent('ddscreenshot:response', { detail: JSON.stringify(info) }));
});
