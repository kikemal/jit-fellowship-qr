// Creates the printable QR code files. Run with: npm run qr
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

// The address inside the QR code. If it changes, run this script again and
// replace every printed copy: old prints keep pointing to the old address.
const URL_TO_ENCODE = 'https://kikemal.github.io/jit-fellowship-qr/';

const ERROR_CORRECTION = 'H'; // Highest level: survives about 30% damage.
const QUIET_ZONE = 4;         // White border, in modules. Scanners need at least 4.
const MIN_PNG_SIZE = 2000;    // Pixels.
const BLACK = '#000000';
const WHITE = '#ffffff';

const outputFolder = new URL('../public/qr/', import.meta.url);
const pngPath = fileURLToPath(new URL('jit-fellowship-qr.png', outputFolder));
const svgPath = fileURLToPath(new URL('jit-fellowship-qr.svg', outputFolder));

const { modules, version } = QRCode.create(URL_TO_ENCODE, { errorCorrectionLevel: ERROR_CORRECTION });
const fullSize = modules.size + QUIET_ZONE * 2;

// A whole number of pixels per module keeps every edge perfectly sharp.
const scale = Math.ceil(MIN_PNG_SIZE / fullSize);

// Filled shapes, not lines, so design apps can resize the SVG safely.
function createSvg() {
  let path = '';
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (!modules.get(row, column)) continue;
      const start = column;
      while (column + 1 < modules.size && modules.get(row, column + 1)) column++;
      const length = column - start + 1;
      path += `M${start + QUIET_ZONE} ${row + QUIET_ZONE}h${length}v1h-${length}z`;
    }
  }
  const pixels = fullSize * scale;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 ${fullSize} ${fullSize}" shape-rendering="crispEdges">
  <rect width="${fullSize}" height="${fullSize}" fill="${WHITE}"/>
  <path fill="${BLACK}" d="${path}"/>
</svg>
`;
}

await mkdir(outputFolder, { recursive: true });
await QRCode.toFile(pngPath, URL_TO_ENCODE, {
  type: 'png',
  errorCorrectionLevel: ERROR_CORRECTION,
  margin: QUIET_ZONE,
  scale,
  color: { dark: BLACK, light: WHITE }
});
await writeFile(svgPath, createSvg());

console.log(`QR code for ${URL_TO_ENCODE}`);
console.log(`Version ${version}, error correction ${ERROR_CORRECTION}, ${fullSize * scale} x ${fullSize * scale} pixels`);
console.log(pngPath);
console.log(svgPath);
