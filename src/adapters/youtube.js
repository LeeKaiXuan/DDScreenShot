// 網站轉接器。新增網站時照這個介面再寫一個檔案，並加進 manifest 即可：
//   matches(location)  這個網址是否適用
//   contentKey()       目前內容的識別；改變時清空回補暫存
//   findVideo()        要擷取的 <video>，沒有則回傳 null
//   describe(seconds)  { title, streamSeconds }；seconds 為 video 的時間
//   isBufferable()     目前畫面是否該放進回補暫存
//   mountButtons(el)   把按鈕群組放進播放器
(() => {
  function queryPlayer() {
    let info = {};
    const receive = (event) => {
      try { info = JSON.parse(event.detail) || {}; } catch { /* 忽略格式不符的回應 */ }
    };
    document.addEventListener('ddscreenshot:response', receive, { once: true });
    document.dispatchEvent(new CustomEvent('ddscreenshot:request'));
    document.removeEventListener('ddscreenshot:response', receive);
    return info;
  }

  const player = () => document.getElementById('movie_player');
  const isAd = () => Boolean(player()?.classList.contains('ad-showing'));
  const pageTitle = () => document.title.replace(/^\(\d+\)\s*/, '').replace(/\s*-\s*YouTube$/, '');

  // 影片頁、/live/影片，以及 /@頻道/live 這類直接連到頻道直播的網址
  const PATHS = /^\/(watch|live\/|(@[^/]+|(c|channel|user)\/[^/]+)\/live\/?$)/;

  DDScreenShot.adapters.push({
    matches: (loc) => loc.hostname === 'www.youtube.com' && PATHS.test(loc.pathname),

    contentKey: () => new URLSearchParams(location.search).get('v') || location.pathname,

    findVideo: () => player()?.querySelector('video.html5-main-video') || null,

    describe(seconds) {
      const info = queryPlayer();
      const video = this.findVideo();
      // 直播的播放器時間 = video 時間 + 固定偏移；廣告期間沒有對應的時間軸
      const offset = info.playerTime - video?.currentTime;
      return {
        title: info.title || pageTitle(),
        streamSeconds: !isAd() && Number.isFinite(offset) ? seconds + offset : null,
      };
    },

    isBufferable: () => !isAd(),

    mountButtons(group) {
      const controls = player()?.querySelector('.ytp-right-controls');
      if (controls && group.parentElement !== controls) controls.prepend(group);
    },
  });
})();
