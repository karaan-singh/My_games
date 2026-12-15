// Dependency-free ISO-18004 QR Code SVG generator (Byte mode, ECC Level L, Versions 1..6)
// Works 100% client-side on static GitHub Pages & offline!
const VERSIONS = {
  1: [19, 7, []],
  2: [34, 10, [6, 18]],
  3: [55, 15, [6, 22]],
  4: [80, 20, [6, 26]],
  5: [108, 26, [6, 30]],
};

const EXP = new Uint16Array(512);
const LOG = new Uint16Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}

const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

function rsEncode(data, nsym) {
  let gen = [1];
  for (let i = 0; i < nsym; i++) {
    const nxt = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      nxt[j] ^= gen[j];
      nxt[j + 1] ^= gfMul(gen[j], EXP[i]);
    }
    gen = nxt;
  }
  const res = [...data, ...new Array(nsym).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], coef);
    }
  }
  return res.slice(data.length);
}

function bchFormat(fmtVal) {
  let d = fmtVal << 10;
  for (let i = 4; i >= 0; i--) {
    if (d & (1 << (i + 10))) d ^= 0x537 << i;
  }
  return ((fmtVal << 10) | d) ^ 0x5412;
}

export function makeQrSvg(text, border = 2) {
  const raw = new TextEncoder().encode(text);
  let ver = 5;
  for (let v = 1; v <= 5; v++) {
    if (raw.length + 2 <= VERSIONS[v][0]) {
      ver = v;
      break;
    }
  }
  const [dataCw, ecCw, align] = VERSIONS[ver];
  const bits = [];
  const put = (val, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  put(0b0100, 4);
  put(raw.length, 8);
  for (const b of raw) put(b, 8);
  put(0, Math.min(4, dataCw * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const pads = [0xec, 0x11];
  let pIdx = 0;
  while (bits.length < dataCw * 8) put(pads[pIdx++ % 2], 8);

  const cw = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let k = 0; k < 8; k++) byte = (byte << 1) | bits[i + k];
    cw.push(byte);
  }
  const full = [...cw, ...rsEncode(cw, ecCw)];

  const size = ver * 4 + 17;
  const mat = Array.from({ length: size }, () => new Array(size).fill(false));
  const used = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFn = (r, c, dark) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      mat[r][c] = dark;
      used[r][c] = true;
    }
  };
  const finder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const dark =
          dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFn(r0 + dr, c0 + dc, dark);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }
  for (const r of align) {
    for (const c of align) {
      if (used[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) setFn(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      setFn(8, i, false);
      setFn(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i++) {
    setFn(8, size - 1 - i, false);
    setFn(size - 1 - i, 8, false);
  }
  setFn(size - 8, 8, true);

  const stream = [];
  for (const byte of full) {
    for (let i = 7; i >= 0; i--) stream.push((byte >> i) & 1);
  }

  let bitIdx = 0;
  let col = size - 1;
  let upward = true;
  while (col > 0) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (const dc of [0, -1]) {
        const c = col + dc;
        if (!used[r][c]) {
          let b = bitIdx < stream.length ? stream[bitIdx++] : 0;
          if ((r + c) % 2 === 0) b ^= 1;
          mat[r][c] = !!b;
        }
      }
    }
    upward = !upward;
    col -= 2;
  }

  const fmt = bchFormat(0b01000);
  for (let i = 0; i < 6; i++) mat[8][i] = !!((fmt >> (14 - i)) & 1);
  mat[8][7] = !!((fmt >> 8) & 1);
  mat[8][8] = !!((fmt >> 7) & 1);
  mat[7][8] = !!((fmt >> 6) & 1);
  for (let i = 9; i < 15; i++) mat[14 - i][8] = !!((fmt >> (14 - i)) & 1);
  for (let i = 0; i < 8; i++) mat[size - 1 - i][8] = !!((fmt >> (14 - i)) & 1);
  for (let i = 8; i < 15; i++) mat[8][size - 15 + i] = !!((fmt >> (14 - i)) & 1);

  const dim = size + border * 2;
  let pathD = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (mat[r][c]) pathD += `M${c + border},${r + border}h1v1h-1z`;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges">` +
    `<rect width="${dim}" height="${dim}" fill="#ffffff" rx="1.5"/>` +
    `<path d="${pathD}" fill="#060b16"/></svg>`
  );
}

export function makeQrDataUri(text) {
  return "data:image/svg+xml;utf8," + encodeURIComponent(makeQrSvg(text));
}
