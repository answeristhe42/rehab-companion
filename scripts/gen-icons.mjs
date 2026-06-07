// 一次性脚本：生成 PWA 所需的纯色 PNG 图标，零第三方依赖。
// 用 Node 内置 zlib 手写最小 PNG 编码器，绘制带圆角的 teal 方块 + 白色文字占位。
// 文字用简单像素块近似（图标小尺寸下足够）；主色取自品牌 teal。
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

const TEAL = [13, 148, 136]; // #0d9488
const TEAL_DARK = [15, 118, 110];
const WHITE = [255, 255, 255];

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(size, draw) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  // raw pixels with filter byte per row
  const raw = Buffer.alloc(size * (size * 4 + 1));
  let p = 0;
  for (let y = 0; y < size; y++) {
    raw[p++] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = draw(x, y, size);
      raw[p++] = r;
      raw[p++] = g;
      raw[p++] = b;
      raw[p++] = a;
    }
  }
  const idat = deflateSync(raw);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// 圆角方块 + 居中的简单「人」字形笔画（用矩形拼），传达康复/人体主题。
function makeDraw(maskable) {
  return (x, y, size) => {
    const radius = maskable ? 0 : size * 0.22;
    const margin = maskable ? 0 : 0;
    // 圆角判定
    const inCorner = (cx, cy) => Math.hypot(x - cx, y - cy) > radius;
    let outside = false;
    if (!maskable) {
      if (x < radius && y < radius && inCorner(radius, radius)) outside = true;
      if (x > size - radius && y < radius && inCorner(size - radius, radius)) outside = true;
      if (x < radius && y > size - radius && inCorner(radius, size - radius)) outside = true;
      if (x > size - radius && y > size - radius && inCorner(size - radius, size - radius)) outside = true;
    }
    if (outside || x < margin || y < margin) return [0, 0, 0, 0];

    // 背景渐变（沿对角线）
    const t = (x + y) / (2 * size);
    const bg = [
      Math.round(TEAL[0] * (1 - t) + TEAL_DARK[0] * t),
      Math.round(TEAL[1] * (1 - t) + TEAL_DARK[1] * t),
      Math.round(TEAL[2] * (1 - t) + TEAL_DARK[2] * t),
    ];

    // 居中「+」医疗十字，白色
    const cx = size / 2;
    const cy = size / 2;
    const arm = size * 0.07; // 半臂宽
    const len = size * 0.26; // 半长
    const inVert = Math.abs(x - cx) <= arm && Math.abs(y - cy) <= len;
    const inHorz = Math.abs(y - cy) <= arm && Math.abs(x - cx) <= len;
    if (inVert || inHorz) return [...WHITE, 255];

    return [...bg, 255];
  };
}

writeFileSync(join(outDir, "icon-192.png"), encodePng(192, makeDraw(false)));
writeFileSync(join(outDir, "icon-512.png"), encodePng(512, makeDraw(false)));
writeFileSync(join(outDir, "icon-512-maskable.png"), encodePng(512, makeDraw(true)));
console.log("icons generated in public/");
