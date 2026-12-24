// 串接：找到影片 → 掛按鈕與快捷鍵 → 截圖 / 回補 / 錄製 GIF → 存檔。
(() => {
  const { config, naming, frames, gif, ui } = DDScreenShot;
  const ERRORS = {
    NO_FRAME: '目前沒有可擷取的畫面',
    PROTECTED: '此影片受版權保護，無法截圖',
    NO_BUFFER: '還沒有可回補的畫面（廣告期間不會暫存）',
    TOO_SHORT: '錄到的畫面太少，無法製作 GIF（影片需要正在播放）',
    STALE: '插件已更新，請重新整理頁面',
  };

  let adapter = null;
  let contentKey = null;
  let picking = false;
  let recording = null; // 錄製中的 { check(), finish() }

  const buffer = new frames.FrameBuffer(
    config,
    (seconds) => adapter.describe(seconds),
    () => Boolean(adapter?.isBufferable()),
  );
  const buttons = ui.createButtons({
    onCapture: capture,
    onRecall: () => recall(),
    onGif: toggleGif,
    onGifRecall: recallGif,
  });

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

  // 選過的秒數存在瀏覽器裡，所有分頁共用
  function applySettings({ bufferSeconds }) {
    if (config.bufferSecondsOptions.includes(bufferSeconds)) config.bufferSeconds = bufferSeconds;
  }

  function setBufferSeconds(bufferSeconds) {
    applySettings({ bufferSeconds });
    chrome.storage?.local.set({ bufferSeconds }).catch(() => {}); // 存不進去時，至少這個分頁有效
  }

  chrome.storage.local.get('bufferSeconds').then(applySettings, () => {});
  chrome.storage.local.onChanged.addListener((changes) => applySettings({ bufferSeconds: changes.bufferSeconds?.newValue }));

  // picker 決定用哪一種挑選視窗
  async function recall(picker = ui.pick, minimum = 1) {
    if (!adapter || picking) return;
    const video = adapter.findVideo();
    if (buffer.entries.length < minimum) {
      const reason = video?.mediaKeys ? new Error('PROTECTED') : buffer.error || new Error('NO_BUFFER');
      ui.toast('', { anchor: video }).fail(explain(reason));
      return;
    }
    picking = true;
    let chosen;
    try {
      chosen = await picker(buffer.snapshot(), frames.render, {
        value: config.bufferSeconds,
        options: config.bufferSecondsOptions,
        onChange: setBufferSeconds,
      });
    } finally {
      picking = false;
    }
    if (chosen.gif) {
      const { date, title, streamSeconds } = chosen.entries[0];
      const notice = ui.toast('製作 GIF…', { image: await frames.render(chosen.entries[0]), anchor: video });
      await saveGif(notice, () => frames.clipFromEntries(chosen.entries, config.gifMaxSide), { date, title, streamSeconds });
      return;
    }
    for (const entry of chosen.entries) {
      const notice = ui.toast('儲存中…', { image: await frames.render(entry), anchor: video });
      await report(notice, async () => {
        const { blob, ext } = await frames.encodeEntry(entry);
        return save(blob, { ...entry, ext });
      });
    }
  }

  function saveGif(notice, getClip, info) {
    return report(notice, async () => {
      const clip = await getClip();
      if (clip.frames.length < 2) throw new Error('TOO_SHORT');
      const blob = await gif.encode(clip.frames, clip.width, clip.height,
        (progress) => notice.update(`製作 GIF… ${Math.round(progress * 100)}%`));
      return save(blob, { ...info, ext: 'gif' });
    });
  }

  function recallGif() {
    recall(ui.pickRange, 2);
  }

  function toggleGif() {
    if (recording) recording.finish();
    else if (adapter && !picking) startGif();
  }

  function startGif() {
    const video = adapter.findVideo();
    const key = adapter.contentKey();
    const isCurrent = () => adapter?.contentKey() === key && adapter.findVideo() === video;
    let notice;
    let shownSeconds = -1;

    function onFrame(duration) {
      const seconds = Math.floor(duration / 1000);
      if (seconds === shownSeconds) return;
      shownSeconds = seconds;
      notice.update(`錄製中 ${seconds} / ${config.gifMaxSeconds} 秒，按 G 停止`, true);
    }

    function finish(error) {
      if (!recording) return;
      recording = null;
      buttons.setRecording(false);
      const clip = recorder.stop();
      notice.update('製作 GIF…');
      if (error) notice.fail(explain(error));
      else saveGif(notice, () => clip, info);
    }

    let recorder;
    let info;
    try {
      recorder = new frames.GifRecorder(video, config, { isCurrent, onFrame, onEnd: finish });
      info = { date: new Date(), ...adapter.describe(video.currentTime) };
    } catch (error) {
      ui.toast('', { anchor: video }).fail(explain(error));
      return;
    }
    notice = ui.toast('錄製中，按 G 停止', { anchor: video, recording: true });
    recording = { check: () => { if (!isCurrent()) finish(); }, finish: () => finish() };
    buttons.setRecording(true);
  }

  function isTyping(event) {
    const target = event.composedPath()[0];
    return target instanceof HTMLElement &&
      (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  }

  addEventListener('keydown', (event) => {
    if (!adapter || picking || event.repeat || !['KeyS', 'KeyG'].includes(event.code)) return;
    if (event.ctrlKey || event.altKey || event.metaKey || isTyping(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.code === 'KeyG') event.shiftKey ? recallGif() : toggleGif();
    else if (event.shiftKey) recall();
    else capture();
  }, true);

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'capture') capture();
    if (message?.type === 'recall') recall();
    if (message?.type === 'gif') toggleGif();
    if (message?.type === 'gif-recall') recallGif();
  });

  // YouTube 是單頁應用，播放器也可能重建，因此定期對齊狀態
  function sync() {
    adapter = DDScreenShot.adapters.find((a) => a.matches(location)) || null;
    recording?.check();
    if (!adapter) {
      buffer.detach();
      buttons.group.remove();
      return;
    }
    const key = adapter.contentKey();
    if (key !== contentKey) {
      contentKey = key;
      buffer.clear();
    }
    buffer.attach(adapter.findVideo());
    adapter.mountButtons(buttons.group);
  }

  setInterval(sync, 1000);
  document.addEventListener('yt-navigate-finish', sync);
  sync();
})();
