// 播放器按鈕、存檔提示、回補挑選視窗。
// 提示與挑選視窗放在 popover（top layer）裡，全螢幕時也看得到。
(() => {
  const SVG = 'http://www.w3.org/2000/svg';
  const ICONS = {
    capture: ['M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.200L15 4H9Zm3 4.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9Zm0 2a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z'],
    gif: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm0 2v10h16V7H4Z',
      'M6 9h4v1.500H7.500v3h1V12H10v3H6V9Zm5.500 0H13v6h-1.500V9Zm3 0H18v1.500h-2v1h1.500V13H16v2h-1.500V9Z'],
    stop: ['M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z'],
    recall: ['M12 4a8 8 0 1 1-7.750 6h2.100A6 6 0 1 0 12 6v3.500L6.500 5 12 .5V4Z', 'M11 8.500h1.800v4l3 1.800-.9 1.500L11 13.500v-5Z'],
  };

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'currentColor');
    svg.style.cssText = 'width:24px;height:24px;display:block;pointer-events:none';
    for (const d of ICONS[name]) {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('d', d);
      svg.append(path);
    }
    return svg;
  }

  function createButtons({ onCapture, onRecall, onGif }) {
    const make = (name, label, handler) => {
      const button = el('button', { type: 'button', title: label }, icon(name));
      button.setAttribute('aria-label', label);
      button.style.cssText =
        'all:unset;cursor:pointer;width:40px;height:100%;display:inline-flex;' +
        'align-items:center;justify-content:center;color:#fff';
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        button.blur(); // 避免之後按空白鍵又觸發按鈕
        handler();
      });
      // 播放器會攔截雙擊切換全螢幕，連點截圖時不該觸發
      button.addEventListener('dblclick', (event) => event.stopPropagation());
      return button;
    };
    const gifButton = make('gif', '', onGif);
    const setRecording = (on) => {
      gifButton.replaceChildren(icon(on ? 'stop' : 'gif'));
      gifButton.title = on ? '停止錄製並儲存 GIF (G)' : '錄製 GIF (G)';
      gifButton.setAttribute('aria-label', gifButton.title);
      gifButton.style.color = on ? '#ff4e45' : '#fff';
    };
    setRecording(false);
    const group = el('div', { id: 'ddscreenshot-buttons' },
      make('capture', '截取目前畫面 (S)', onCapture),
      make('recall', '回補前幾秒 (Shift+S)', onRecall),
      gifButton);
    group.style.cssText = 'display:inline-flex;align-items:center;height:100%;vertical-align:top';
    return { group, setRecording };
  }

  const CSS = `
    :host { all: initial; }
    :host, .toasts, .picker { font: 14px/1.4 "Segoe UI", "Microsoft JhengHei UI", sans-serif; color: #f1f1f1; }
    .toasts { position: fixed; display: flex; flex-direction: column; gap: 8px; width: 300px; pointer-events: none; }
    .toast { display: flex; gap: 10px; align-items: center; padding: 8px; background: #1b1b1bf2;
      border: 1px solid #ffffff24; border-radius: 8px; box-shadow: 0 4px 16px #0008; }
    .toast canvas { width: 96px; border-radius: 4px; flex: none; }
    .toast div { min-width: 0; overflow-wrap: anywhere; font-size: 12px; }
    .toast.recording::before { content: ''; flex: none; width: 10px; height: 10px; border-radius: 50%; background: #ff4e45; }
    .toast.error { border-color: #ff6b6b; }
    .backdrop { position: fixed; inset: 0; background: #000a; display: grid; place-items: center; pointer-events: auto; }
    .picker { box-sizing: border-box; width: min(1100px, 94vw); max-height: 94vh; display: flex; flex-direction: column;
      gap: 12px; padding: 16px; background: #1b1b1b; border-radius: 12px; outline: none; }
    .preview { flex: 1 1 auto; min-height: 0; display: flex; justify-content: center; background: #000; border-radius: 6px; }
    .preview canvas { max-width: 100%; max-height: 62vh; object-fit: contain; }
    .strip { flex: none; display: flex; gap: 6px; overflow-x: auto; padding: 4px; color-scheme: dark; }
    .thumb { all: unset; position: relative; flex: none; width: 128px; cursor: pointer; border-radius: 4px;
      outline: 2px solid transparent; background: #333; aspect-ratio: 16 / 9; overflow: hidden; }
    .thumb canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
    .thumb.selected { outline-color: #3ea6ff; }
    .thumb.current { outline-color: #fff; }
    .thumb .time { position: absolute; left: 4px; bottom: 4px; padding: 0 4px; font-size: 11px; background: #000b; border-radius: 3px; }
    .thumb .check { position: absolute; right: 4px; top: 4px; width: 20px; height: 20px; display: grid; place-items: center;
      border-radius: 50%; background: #0009; border: 1px solid #fff; box-sizing: border-box; font-size: 12px; color: transparent; }
    .thumb.selected .check { background: #3ea6ff; color: #000; }
    .footer { flex: none; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .hint { flex: 1; color: #aaa; font-size: 12px; }
    .footer button { font: inherit; padding: 8px 16px; border: 0; border-radius: 18px; cursor: pointer; background: #3a3a3a; color: #f1f1f1; }
    .footer button.primary { background: #3ea6ff; color: #0b0b0b; font-weight: 600; }
    .footer button:disabled { opacity: .4; cursor: default; }
    .footer button:focus-visible { outline: 2px solid #fff; }
  `;

  let host;
  let root;
  let toasts;

  function ensureHost() {
    if (!host) {
      host = el('div', { id: 'ddscreenshot-overlay', popover: 'manual' });
      host.style.cssText =
        'position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;' +
        'border:0;background:transparent;overflow:hidden;pointer-events:none';
      root = host.attachShadow({ mode: 'closed' });
      toasts = el('div', { className: 'toasts' });
      root.append(el('style', { textContent: CSS }), toasts);
    }
    if (!host.isConnected) document.documentElement.append(host);
    return root;
  }

  // 重新顯示一次，確保疊在之後才進入全螢幕的元素之上
  function raise() {
    ensureHost();
    if (host.matches(':popover-open')) host.hidePopover();
    host.showPopover();
  }

  function lowerIfEmpty() {
    if (!toasts.childElementCount && !root.querySelector('.backdrop') && host.matches(':popover-open')) host.hidePopover();
  }

  function thumbnail(source, width) {
    const canvas = el('canvas', { width, height: Math.round((width * source.height) / source.width) });
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  // 回傳 { update(text), done(text), fail(text) } 以更新同一則提示
  function toast(text, { image, anchor, recording = false } = {}) {
    // 挑選視窗開著時不重新疊放，以免焦點被移走
    if (!root?.querySelector('.backdrop')) raise();
    const rect = anchor?.getBoundingClientRect();
    toasts.style.top = `${Math.max(12, (rect?.top ?? 0) + 12)}px`;
    toasts.style.right = `${Math.max(12, innerWidth - (rect?.right ?? innerWidth) + 12)}px`;

    const label = el('div', { textContent: text });
    const node = el('div', { className: 'toast' });
    node.classList.toggle('recording', recording);
    node.setAttribute('role', 'status');
    if (image) node.append(thumbnail(image, 192));
    node.append(label);
    toasts.append(node);
    while (toasts.childElementCount > 4) toasts.querySelector('.toast:not(.recording)').remove();

    const close = (ms) => setTimeout(() => { node.remove(); lowerIfEmpty(); }, ms);
    return {
      update(message, recording = false) {
        node.classList.toggle('recording', recording);
        label.textContent = message;
      },
      done(message) { label.textContent = message; close(2000); },
      fail(message) { label.textContent = message; node.classList.add('error'); close(5000); },
    };
  }

  // 顯示挑選視窗；回傳 { entries, gif }：選取的項目（取消則為空陣列），以及是否要做成 GIF
  function pick(entries, render) {
    raise();
    const { formatStreamTime } = DDScreenShot.naming;
    const newest = entries.at(-1).at;
    const previousFocus = document.activeElement;

    return new Promise((resolve) => {
      let current = entries.length - 1;
      let closed = false;
      const selected = new Set();

      const preview = el('div', { className: 'preview' });
      const strip = el('div', { className: 'strip' });
      const hint = el('div', { className: 'hint' });
      const saveButton = el('button', { className: 'primary', type: 'button' });
      const gifButton = el('button', { type: 'button', disabled: entries.length < 2 });
      const cancelButton = el('button', { type: 'button', textContent: '取消 (Esc)' });
      const picker = el('div', { className: 'picker', tabIndex: -1 }, preview, strip,
        el('div', { className: 'footer' }, hint, cancelButton, gifButton, saveButton));
      picker.setAttribute('role', 'dialog');
      picker.setAttribute('aria-label', '回補前幾秒的畫面');
      const backdrop = el('div', { className: 'backdrop' }, picker);

      const thumbs = entries.map((entry, i) => {
        const node = el('button', { className: 'thumb', type: 'button', tabIndex: -1 },
          el('span', { className: 'time', textContent: entry.at === newest ? '最新' : `−${((newest - entry.at) / 1000).toFixed(1)}s` }),
          el('span', { className: 'check', textContent: '✓' }));
        node.addEventListener('click', (event) => {
          current = i;
          if (event.target.className === 'check' || event.ctrlKey) toggle(i);
          update();
        });
        node.addEventListener('dblclick', (event) => {
          if (event.target.className !== 'check') finish({ entries: [entry] });
        });
        return node;
      });
      strip.append(...thumbs);

      function toggle(i) {
        if (!selected.delete(i)) selected.add(i);
      }

      async function update() {
        thumbs.forEach((node, i) => {
          node.classList.toggle('current', i === current);
          node.classList.toggle('selected', selected.has(i));
        });
        thumbs[current].scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const entry = entries[current];
        const position = entry.streamSeconds == null ? '' : `${formatStreamTime(entry.streamSeconds)}　`;
        hint.textContent = `${position}${entry.jpeg ? 'JPEG' : '無損 PNG'}　←→ 移動・空白鍵 多選・Enter 儲存`;
        saveButton.textContent = selected.size ? `儲存 ${selected.size} 張 (Enter)` : '儲存這張 (Enter)';
        gifButton.textContent = selected.size > 1 ? '選取範圍存成 GIF (G)' : '整段存成 GIF (G)';

        const wanted = current;
        const canvas = await render(entry);
        if (closed || wanted !== current) return; // 已經移到別張
        preview.replaceChildren(thumbnail(canvas, canvas.width));
      }

      function finish(result) {
        if (closed) return;
        closed = true;
        removeEventListener('keydown', onKey, true);
        removeEventListener('keyup', swallow, true);
        backdrop.remove();
        lowerIfEmpty();
        previousFocus?.focus?.({ preventScroll: true });
        resolve(result);
      }

      const cancel = () => finish({ entries: [] });
      const save = () => finish({
        entries: selected.size ? [...selected].sort((a, b) => a - b).map((i) => entries[i]) : [entries[current]],
      });
      // 選了兩張以上時，取最早到最晚之間的整段
      const saveGif = () => {
        if (entries.length < 2) return;
        const range = selected.size > 1 ? entries.slice(Math.min(...selected), Math.max(...selected) + 1) : entries;
        finish({ entries: range, gif: true });
      };

      function swallow(event) {
        event.stopImmediatePropagation();
      }

      function onKey(event) {
        event.stopImmediatePropagation(); // 不讓播放器的快捷鍵同時動作
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        const last = entries.length - 1;
        const actions = {
          ArrowLeft: () => { current = Math.max(0, current - 1); },
          ArrowRight: () => { current = Math.min(last, current + 1); },
          Home: () => { current = 0; },
          End: () => { current = last; },
          Space: () => toggle(current),
          Enter: save,
          NumpadEnter: save,
          KeyG: saveGif,
          Escape: cancel,
        };
        const action = actions[event.code];
        if (!action) return;
        event.preventDefault();
        action();
        if (!closed) update();
      }

      saveButton.addEventListener('click', save);
      gifButton.addEventListener('click', saveGif);
      cancelButton.addEventListener('click', cancel);
      backdrop.addEventListener('click', (event) => { if (event.target === backdrop) cancel(); });
      addEventListener('keydown', onKey, true);
      addEventListener('keyup', swallow, true);

      root.append(backdrop);
      picker.focus();
      update();

      // 縮圖逐張補上，從最新的開始，不擋住操作
      (async () => {
        for (let i = entries.length - 1; i >= 0 && !closed; i--) {
          const { width, height } = entries[i];
          thumbs[i].prepend(thumbnail(await render(entries[i], 256, Math.round((256 * height) / width)), 256));
          await new Promise((r) => setTimeout(r));
        }
      })().catch(() => {});
    });
  }

  DDScreenShot.ui = { createButtons, toast, pick };
})();
