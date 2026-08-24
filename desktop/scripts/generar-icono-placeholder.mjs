// Script one-off: genera un .ico placeholder válido (256x256, color sólido,
// formato BMP/DIB clásico — Windows/electron-builder exige al menos 256x256
// para el ícono de un .exe) sin depender de internet ni de una herramienta
// externa. Se corre una vez a mano (`node desktop/scripts/generar-icono-placeholder.mjs`)
// y el resultado se commitea — no forma parte del pipeline de `pnpm run dist`.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const W = 256;
const H = 256;
// En el ICONDIRENTRY, width/height son 1 byte: 256 se codifica como 0
// (convención del formato ICO — "0 significa 256"). El BITMAPINFOHEADER sí
// usa el valor real de 256 en sus campos de 4 bytes.
const WH_BYTE = W === 256 ? 0 : W;
const pixelBytes = W * H * 4; // BGRA
const andMaskRowBytes = Math.ceil(W / 8 / 4) * 4; // padded a múltiplo de 4 bytes
const andMaskBytes = andMaskRowBytes * H;
const dibSize = 40 + pixelBytes + andMaskBytes;
const fileSize = 6 + 16 + dibSize;

const buf = Buffer.alloc(fileSize);
let o = 0;

// ICONDIR
buf.writeUInt16LE(0, o);
o += 2; // reserved
buf.writeUInt16LE(1, o);
o += 2; // type = icon
buf.writeUInt16LE(1, o);
o += 2; // count = 1

// ICONDIRENTRY
buf.writeUInt8(WH_BYTE, o);
o += 1; // width
buf.writeUInt8(WH_BYTE, o);
o += 1; // height
buf.writeUInt8(0, o);
o += 1; // color count (0 = >=256)
buf.writeUInt8(0, o);
o += 1; // reserved
buf.writeUInt16LE(1, o);
o += 2; // planes
buf.writeUInt16LE(32, o);
o += 2; // bitcount
buf.writeUInt32LE(dibSize, o);
o += 4; // bytes en el recurso
buf.writeUInt32LE(22, o);
o += 4; // offset (6 + 16)

// BITMAPINFOHEADER
buf.writeUInt32LE(40, o);
o += 4; // biSize
buf.writeInt32LE(W, o);
o += 4; // biWidth
buf.writeInt32LE(H * 2, o);
o += 4; // biHeight (doble: XOR + AND)
buf.writeUInt16LE(1, o);
o += 2; // biPlanes
buf.writeUInt16LE(32, o);
o += 2; // biBitCount
buf.writeUInt32LE(0, o);
o += 4; // biCompression = BI_RGB
buf.writeUInt32LE(pixelBytes, o);
o += 4;
buf.writeInt32LE(0, o);
o += 4;
buf.writeInt32LE(0, o);
o += 4;
buf.writeUInt32LE(0, o);
o += 4;
buf.writeUInt32LE(0, o);
o += 4;

// Pixel data: verde sólido opaco, bottom-up, BGRA
for (let i = 0; i < W * H; i++) {
  buf.writeUInt8(0x3a, o);
  o += 1; // B
  buf.writeUInt8(0x8f, o);
  o += 1; // G
  buf.writeUInt8(0x3d, o);
  o += 1; // R
  buf.writeUInt8(0xff, o);
  o += 1; // A
}

// AND mask: todo 0 (opaco en todos lados) — ya está en 0 por Buffer.alloc
o += andMaskBytes;

const destino = fileURLToPath(new URL('../build/icon.ico', import.meta.url));
writeFileSync(destino, buf);
console.log(`desktop/build/icon.ico generado: ${fileSize} bytes`);
