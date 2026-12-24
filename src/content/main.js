// 串接：找到影片 → 掛按鈕與快捷鍵 → 截圖 / 回補 → 存檔。
(() => {
  const { config, naming, frames, ui } = DDScreenShot;
  const ERRORS = {
    NO_FRAME: '目前沒有可擷取的畫面',
    PROTECTED: '此影片受版權保護，無法截圖',
    NO_BUFFER: '還沒有可回補的畫面（廣告期間不會暫存）',
    STALE: '插件已更新，請重新整理頁面',
  };

  let adapter = null;
  let contentKey = null;
  let picking = false;

  const buffer = new frames.FrameBuffer(
    config,
    (seconds) => adapter.describe(seconds),
    () => Boolean(adapter?.isBufferable()),
  );
  const buttons = ui.createButtons({ onCapture: capture, onRecall: recall });

  function explain(error) {
    if (error?.name === 'SecurityError') return '此網站限制讀取影片畫面，無法截圖';
    return ERRORS[error?.message] || `截圖失敗：${error?.message || error}`;
  }

  async function save(blob, info) {
    if (!chrome.runtime?.id) throw new Error('STALE');
    const filename = `${config.folder}/${naming.buildFilename(info, config.maxTitleLength)}`;
    const url = URL.createObjectURL(blob);
    try {
      const result = await chrome.runtime.sendMessage({ type: 'save', url, filename });
      if (!result?.ok) throw new Error(result?.error || 'DOWNLOAD_FAILED');
      return result.path.split(/[\\/]/).pop();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function report(notice, work) {
    try {
      notice.done(`已儲存 ${await work()}`);
    } catch (error) {
      notice.fail(explain(error));
    }
  }

  async function capture() {
    if (!adapter || picking) return;
    const video = adapter.findVideo();
    try {
      const canvas = frames.grab(video); // 先定格，其餘都可以慢慢來
      const info = { date: new Date(), ext: 'png', ...adapter.describe(video.currentTime) };
      const notice = ui.toast('儲存中…', { image: canvas, anchor: video });
      await report(notice, async () => save(await frames.toPng(canvas), info));
    } catch (error) {
      ui.toast('', { anchor: video }).fail(explain(error));
    }
  }

  async function recall() {
    if (!adapter || picking) return;
    const video = adapter.findVideo();
    if (!buffer.entries.length) {
      const reason = video?.mediaKeys ? new Error('PROTECTED') : buffer.error || new Error('NO_BUFFER');
      ui.toast('', { anchor: video }).fail(explain(reason));
      return;
    }
    picking = true;
    let chosen = [];
    try {
      chosen = await ui.pick(buffer.hold(), frames.render);
    } finally {
      picking = false;
      buffer.resume();
    }
    for (const entry of chosen) {
      const notice = ui.toast('儲存中…', { image: await frames.render(entry), anchor: video });
      await report(notice, async () => {
        const { blob, ext } = await frames.encodeEntry(entry);
        return save(blob, { ...entry, ext });
      });
    }
  }

  function isTyping(event) {
    const target = event.composedPath()[0];
    return target instanceof HTMLElement &&
      (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  }

  addEventListener('keydown', (event) => {
    if (!adapter || picking || event.code !== 'KeyS' || event.repeat) return;
    if (event.ctrlKey || event.altKey || event.metaKey || isTyping(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.shiftKey) recall();
    else capture();
  }, true);

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'capture') capture();
    if (message?.type === 'recall') recall();
  });

  // YouTube 是單頁應用，播放器也可能重建，因此定期對齊狀態
  function sync() {
    adapter = DDScreenShot.adapters.find((a) => a.matches(location)) || null;
    if (!adapter) {
      buffer.detach();
      buttons.remove();
      return;
    }
    const key = adapter.contentKey();
    if (key !== contentKey) {
      contentKey = key;
      buffer.clear();
    }
    buffer.attach(adapter.findVideo());
    adapter.mountButtons(buttons);
  }

  setInterval(sync, 1000);
  document.addEventListener('yt-navigate-finish', sync);
  sync();
})();
