// 負責下載存檔，以及把全域快捷鍵與工具列點擊轉給目前分頁。
const waiting = new Map(); // downloadId -> resolve

chrome.downloads.onChanged.addListener((delta) => {
  const state = delta.state?.current;
  if (state === 'complete' || state === 'interrupted') waiting.get(delta.id)?.();
});

async function save({ url, filename }) {
  const id = await chrome.downloads.download({
    url, filename, conflictAction: 'uniquify', saveAs: false,
  });
  const finished = new Promise((resolve) => waiting.set(id, resolve));
  try {
    let [item] = await chrome.downloads.search({ id });
    if (item?.state === 'in_progress') {
      await finished;
      [item] = await chrome.downloads.search({ id });
    }
    if (item?.state !== 'complete') throw new Error(item?.error || 'DOWNLOAD_FAILED');
    return { ok: true, path: item.filename };
  } finally {
    waiting.delete(id);
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'save') return;
  save(message).then(sendResponse, (e) => sendResponse({ ok: false, error: String(e?.message || e) }));
  return true;
});

// 分頁沒有載入內容腳本（非支援網站）時會失敗，忽略即可
const forward = (tab, type) => tab?.id != null && chrome.tabs.sendMessage(tab.id, { type }).catch(() => {});

chrome.commands.onCommand.addListener((command, tab) => forward(tab, command));
chrome.action.onClicked.addListener((tab) => forward(tab, 'capture'));
