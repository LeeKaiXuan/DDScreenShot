// 擷取當下畫面、持續暫存最近幾秒的畫面，以及錄製 GIF 用的連續畫面。
(() => {
  // 能直接複製並還原的格式；其他格式（或讀不出格式時）改用 JPEG 暫存
  const RAW_FORMATS = new Set(['I420', 'I422', 'I444', 'NV12', 'RGBA', 'RGBX', 'BGRA', 'BGRX']);

  function assertCapturable(video) {
    if (!video || video.readyState < 2 || !video.videoWidth) throw new Error('NO_FRAME');
    if (video.mediaKeys) throw new Error('PROTECTED');
  }

  function drawToCanvas(source, width, height) {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, width, height);
    return canvas;
  }

  // drawImage 是同步的：按下的瞬間就定格，之後再慢慢編碼
  function grab(video) {
    assertCapturable(video);
    return drawToCanvas(video, video.videoWidth, video.videoHeight);
  }

  class FrameBuffer {
    constructor(config, describe, isBufferable) {
      Object.assign(this, { config, describe, isBufferable });
      this.video = null;
      this.entries = [];
      this.pool = [];       // 回收的 ArrayBuffer，避免每秒配置數十 MB
      this.busy = false;
      this.generation = 0;  // clear() 後，尚未完成的擷取一律作廢
      this.lastSample = -Infinity;
      this.pausedAt = null;
      this.pausedTotal = 0; // 暫停時間不計入「前幾秒」
      this.onPause = () => { this.pausedAt ??= performance.now(); };
      this.onPlay = () => {
        if (this.pausedAt != null) this.pausedTotal += performance.now() - this.pausedAt;
        this.pausedAt = null;
      };
    }

    attach(video) {
      if (video === this.video) return;
      this.detach();
      this.video = video;
      if (!video) return;
      video.addEventListener('pause', this.onPause);
      video.addEventListener('playing', this.onPlay);
      this.pausedAt = video.paused ? performance.now() : null;
      this.schedule();
    }

    detach() {
      if (this.video) {
        this.video.cancelVideoFrameCallback(this.handle);
        this.video.removeEventListener('pause', this.onPause);
        this.video.removeEventListener('playing', this.onPlay);
      }
      this.video = null;
      this.clear();
    }

    clear() {
      this.generation++;
      this.entries = [];
      this.pool = [];
      this.lastSample = -Infinity;
    }

    schedule() {
      this.handle = this.video.requestVideoFrameCallback((now, meta) => {
        this.schedule();
        this.sample(now, meta.mediaTime);
      });
    }

    async sample(now, mediaTime) {
      const { video, config } = this;
      const interval = 1000 / config.bufferFps;
      if (this.busy || video.paused || video.mediaKeys || !this.isBufferable()) return;
      if (now - this.lastSample < interval - 8) return; // 8ms 容差，吸收影格間隔的抖動
      this.lastSample = now;

      const generation = this.generation;
      this.busy = true;
      try {
        const info = { at: now - this.pausedTotal, date: new Date(), ...this.describe(mediaTime) };
        const pixels = await this.store(video);
        if (generation !== this.generation) return;
        this.entries.push({ ...info, ...pixels });
        this.evict(info.at - config.bufferSeconds * 1000);
        this.error = null;
      } catch (e) {
        this.error = e; // 例如跨網域影片；單張失敗不影響後續
      } finally {
        this.busy = false;
      }
    }

    async store(video) {
      const frame = new VideoFrame(video);
      try {
        const width = frame.displayWidth;
        const height = frame.displayHeight;
        const { losslessMaxPixels, losslessMaxBytes, bufferFps, bufferSeconds } = this.config;
        const small = frame.codedWidth * frame.codedHeight <= losslessMaxPixels;
        const size = small && RAW_FORMATS.has(frame.format) ? frame.allocationSize() : Infinity;
        if (size * bufferFps * bufferSeconds <= losslessMaxBytes) {
          const data = this.takeBuffer(size);
          const init = {
            format: frame.format,
            codedWidth: frame.visibleRect.width,
            codedHeight: frame.visibleRect.height,
            displayWidth: width,
            displayHeight: height,
            colorSpace: frame.colorSpace.toJSON(),
            timestamp: 0,
          };
          init.layout = await frame.copyTo(data);
          return { width, height, data, init };
        }
        const canvas = drawToCanvas(frame, width, height);
        const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality: this.config.jpegQuality });
        return { width, height, jpeg };
      } finally {
        frame.close();
      }
    }

    takeBuffer(size) {
      const i = this.pool.findIndex((b) => b.byteLength === size);
      return i >= 0 ? this.pool.splice(i, 1)[0] : new ArrayBuffer(size);
    }

    evict(oldest) {
      while (this.entries.length && this.entries[0].at < oldest) {
        const { data, shared } = this.entries.shift();
        if (data && !shared && this.pool.length < 2) this.pool.push(data);
      }
    }

    // 目前暫存的快照；之後照常繼續累積。交出去的畫面不再回收，以免內容被新畫面覆寫
    snapshot() {
      for (const entry of this.entries) entry.shared = true;
      return [...this.entries];
    }
  }

  // 把暫存的一張畫在 canvas 上（可縮小，供縮圖使用）
  async function render(entry, width = entry.width, height = entry.height) {
    const source = entry.jpeg
      ? await createImageBitmap(entry.jpeg)
      : new VideoFrame(entry.data, entry.init);
    try {
      return drawToCanvas(source, width, height);
    } finally {
      source.close();
    }
  }

  const toPng = (canvas) => canvas.convertToBlob({ type: 'image/png' });

  // JPEG 暫存的畫面直接存原檔，轉成 PNG 只會變大
  async function encodeEntry(entry) {
    if (entry.jpeg) return { blob: entry.jpeg, ext: 'jpg' };
    return { blob: await toPng(await render(entry)), ext: 'png' };
  }

  const MAX_GAP = 1000; // 緩衝或暫停造成的空檔，在 GIF 裡最多停留這麼久

  function gifSize(width, height, maxSide) {
    const scale = Math.min(1, maxSide / Math.max(width, height));
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
  }

  // 一段 GIF 素材：{ width, height, frames: [{ pixels, ms }] }，只存縮小後的畫面
  class Clip {
    constructor(width, height, maxSide) {
      Object.assign(this, gifSize(width, height, maxSide), { frames: [], duration: 0, lastAt: null });
    }

    add(pixels, at) {
      const last = this.frames.at(-1);
      if (last) {
        last.ms = Math.min(at - this.lastAt, MAX_GAP);
        this.duration += last.ms;
      }
      // 最後一張沒有下一張可以參考，先假設與前一張一樣久
      this.frames.push({ pixels, ms: last?.ms ?? 100 });
      this.lastAt = at;
    }
  }

  async function clipFromEntries(entries, maxSide) {
    const clip = new Clip(entries[0].width, entries[0].height, maxSide);
    for (const entry of entries) {
      const canvas = await render(entry, clip.width, clip.height);
      clip.add(canvas.getContext('2d').getImageData(0, 0, clip.width, clip.height).data, entry.at);
    }
    return clip;
  }

  // 持續錄到 stop()。onFrame 在每張之後呼叫；isCurrent() 為 false（換了影片）、
  // 錄滿或出錯時呼叫 onEnd(error)
  class GifRecorder {
    constructor(video, config, { isCurrent, onFrame, onEnd }) {
      assertCapturable(video);
      Object.assign(this, { video, config, isCurrent, onFrame, onEnd });
      this.clip = new Clip(video.videoWidth, video.videoHeight, config.gifMaxSide);
      this.context = new OffscreenCanvas(this.clip.width, this.clip.height)
        .getContext('2d', { willReadFrequently: true });
      this.context.imageSmoothingQuality = 'high';
      this.lastSample = -Infinity;
      this.schedule();
    }

    schedule() {
      this.handle = this.video.requestVideoFrameCallback((now) => {
        this.schedule();
        this.sample(now);
      });
    }

    sample(now) {
      if (now - this.lastSample < 1000 / this.config.gifFps - 8) return; // 容差同 FrameBuffer
      this.lastSample = now;
      try {
        if (!this.isCurrent()) return this.onEnd();
        assertCapturable(this.video);
        const { width, height } = this.clip;
        this.context.drawImage(this.video, 0, 0, width, height);
        this.clip.add(this.context.getImageData(0, 0, width, height).data, now);
      } catch (error) {
        return this.onEnd(error);
      }
      this.onFrame(this.clip.duration);
      if (this.clip.duration >= this.config.gifMaxSeconds * 1000) this.onEnd();
    }

    stop() {
      this.video.cancelVideoFrameCallback(this.handle);
      return this.clip;
    }
  }

  DDScreenShot.frames = { grab, toPng, render, encodeEntry, clipFromEntries, FrameBuffer, GifRecorder };
})();
