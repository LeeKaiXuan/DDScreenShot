// GIF 編碼器。不依賴網頁或擴充功能 API。
// 整段影片共用一組 255 色色盤（避免閃爍），第 256 色當透明：與前一格相同的像素不重複儲存。
(() => {
  const TRANSPARENT = 255;
  const STILL = 6;    // 各色版差異在此以內視為沒變，濾掉影片壓縮雜訊
  const DITHER = 14;  // 有序遞色的幅度；圖樣固定，靜止區域不會跳動

  // 8x8 Bayer 矩陣，換算成 -DITHER/2 ~ DITHER/2
  const BAYER = Float32Array.from({ length: 64 }, (_, i) => {
    let value = 0;
    for (let bit = 0, x = i & 7, y = i >> 3; bit < 3; bit++, x >>= 1, y >>= 1) {
      value = (value << 2) | (((x ^ y) & 1) << 1) | (y & 1);
    }
    return ((value + 0.5) / 64 - 0.5) * DITHER;
  });

  // 不受背景分頁計時器節流影響的讓步
  const breathe = () => scheduler.postTask(() => {});

  // 把所有畫面的顏色切成最多 255 群，每次切開誤差最大的一群
  async function buildPalette(frames) {
    const count = new Float64Array(32768);
    const sums = [0, 1, 2].map(() => new Float64Array(32768));
    for (const { pixels } of frames) {
      for (let p = 0; p < pixels.length; p += 4) {
        const key = ((pixels[p] >> 3) << 10) | ((pixels[p + 1] >> 3) << 5) | (pixels[p + 2] >> 3);
        count[key]++;
        for (let c = 0; c < 3; c++) sums[c][key] += pixels[p + c];
      }
      await breathe();
    }

    const measure = (keys) => {
      let total = 0;
      const sum = [0, 0, 0];
      const squares = [0, 0, 0];
      for (const key of keys) {
        total += count[key];
        for (let c = 0; c < 3; c++) {
          sum[c] += sums[c][key];
          squares[c] += sums[c][key] ** 2 / count[key];
        }
      }
      const mean = sum.map((s) => s / total);
      const errors = squares.map((s, c) => s - sum[c] * mean[c]);
      const axis = errors.indexOf(Math.max(...errors));
      return { keys, mean, axis, error: keys.length > 1 ? errors[axis] : 0 };
    };

    const used = [];
    for (let key = 0; key < 32768; key++) if (count[key]) used.push(key);
    const groups = [measure(used)];
    while (groups.length < TRANSPARENT) {
      let worst = 0;
      for (let i = 1; i < groups.length; i++) if (groups[i].error > groups[worst].error) worst = i;
      const { keys, mean, axis, error } = groups[worst];
      if (error <= 1e-6) break;
      const isLow = (key) => sums[axis][key] / count[key] <= mean[axis];
      const low = keys.filter(isLow);
      const high = keys.filter((key) => !isLow(key));
      if (!low.length || !high.length) { groups[worst].error = 0; continue; }
      groups[worst] = measure(low);
      groups.push(measure(high));
    }

    const palette = new Uint8Array(256 * 3);
    groups.forEach(({ mean }, i) => palette.set(mean.map(Math.round), i * 3));
    return { palette, size: groups.length };
  }

  // 最接近的色盤編號；以每色 6 位元為單位快取
  function createMatcher(palette, size) {
    const cache = new Int16Array(1 << 18).fill(-1);
    return (r, g, b) => {
      const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
      if (cache[key] >= 0) return cache[key];
      let best = 0;
      let bestDistance = Infinity;
      for (let i = 0; i < size; i++) {
        const dr = palette[i * 3] - (r & 252) - 2;
        const dg = palette[i * 3 + 1] - (g & 252) - 2;
        const db = palette[i * 3 + 2] - (b & 252) - 2;
        const distance = 2 * dr * dr + 4 * dg * dg + 3 * db * db; // 人眼對綠色最敏感
        if (distance < bestDistance) { bestDistance = distance; best = i; }
      }
      cache[key] = best;
      return best;
    };
  }

  // GIF 版 LZW（最小碼長固定 8），輸出已切成 255 位元組的子區塊
  function compress(indices) {
    const CLEAR = 256;
    const END = 257;
    const HASH_SIZE = 16384;
    const hashKeys = new Int32Array(HASH_SIZE).fill(-1);
    const hashCodes = new Uint16Array(HASH_SIZE);
    // 最壞情況每像素一碼、每碼 12 位元，另加清除碼與區塊長度
    const out = new Uint8Array(Math.ceil(indices.length * 1.6) + 64);
    let length = 1;      // out[0] 是最小碼長
    let blockStart = 1;  // 目前子區塊的長度欄位
    let bits = 0;
    let bitCount = 0;
    let codeSize = 9;
    let next = 258;
    out[0] = 8;
    length++;

    const byte = (value) => {
      out[length++] = value;
      if (length - blockStart === 256) {
        out[blockStart] = 255;
        blockStart = length++;
      }
    };
    const emit = (code) => {
      bits |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) {
        byte(bits & 255);
        bits >>>= 8;
        bitCount -= 8;
      }
    };

    emit(CLEAR);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const pixel = indices[i];
      const key = (prefix << 8) | pixel;
      let slot = (Math.imul(key, 0x9e3779b1) >>> 18) & (HASH_SIZE - 1);
      while (hashKeys[slot] !== -1 && hashKeys[slot] !== key) slot = (slot + 1) & (HASH_SIZE - 1);
      if (hashKeys[slot] === key) {
        prefix = hashCodes[slot];
        continue;
      }
      emit(prefix);
      if (next < 4096) {
        if (next === 1 << codeSize) codeSize++;
        hashKeys[slot] = key;
        hashCodes[slot] = next++;
      } else {
        emit(CLEAR);
        hashKeys.fill(-1);
        codeSize = 9;
        next = 258;
      }
      prefix = pixel;
    }
    emit(prefix);
    if (next === 1 << codeSize && codeSize < 12) codeSize++;
    emit(END);
    if (bitCount) byte(bits & 255);

    out[blockStart] = length - blockStart - 1;
    if (out[blockStart]) out[length++] = 0; // 結尾的空區塊
    return out.slice(0, length);
  }

  const word = (n) => [n & 255, (n >> 8) & 255];

  // frames: [{ pixels: RGBA 陣列, ms: 顯示多久 }]，尺寸須一致
  async function encode(frames, width, height, onProgress = () => {}) {
    const { palette, size } = await buildPalette(frames);
    const match = createMatcher(palette, size);
    const parts = [
      new Uint8Array([
        ...new TextEncoder().encode('GIF89a'), ...word(width), ...word(height), 0xf7, 0, 0,
        ...palette,
        0x21, 0xff, 11, ...new TextEncoder().encode('NETSCAPE2.0'), 3, 1, 0, 0, 0, // 無限循環
      ]),
    ];

    const shown = new Uint8ClampedArray(width * height * 4); // 畫面上每個像素的來源顏色
    const indices = new Uint8Array(width * height);
    let elapsed = 0;
    let written = 0; // GIF 以 1/100 秒計時；用累計值換算，誤差才不會累積
    for (const [n, { pixels, ms }] of frames.entries()) {
      for (let i = 0, p = 0; i < indices.length; i++, p += 4) {
        const r = pixels[p];
        const g = pixels[p + 1];
        const b = pixels[p + 2];
        if (n && Math.abs(r - shown[p]) <= STILL && Math.abs(g - shown[p + 1]) <= STILL &&
            Math.abs(b - shown[p + 2]) <= STILL) {
          indices[i] = TRANSPARENT;
          continue;
        }
        shown[p] = r;
        shown[p + 1] = g;
        shown[p + 2] = b;
        const d = BAYER[(((i / width) & 7) << 3) | ((i % width) & 7)];
        indices[i] = match(
          Math.max(0, Math.min(255, r + d)),
          Math.max(0, Math.min(255, g + d)),
          Math.max(0, Math.min(255, b + d)),
        );
      }
      elapsed += ms;
      const delay = Math.max(2, Math.round(elapsed / 10) - written); // 小於 2 會被瀏覽器當成 10
      written += delay;
      parts.push(
        new Uint8Array([
          0x21, 0xf9, 4, 0x05, ...word(delay), TRANSPARENT, 0, // 保留前一格，啟用透明色
          0x2c, 0, 0, 0, 0, ...word(width), ...word(height), 0,
        ]),
        compress(indices),
      );
      onProgress((n + 1) / frames.length);
      await breathe();
    }
    parts.push(new Uint8Array([0x3b]));
    return new Blob(parts, { type: 'image/gif' });
  }

  DDScreenShot.gif = { encode };
})();
