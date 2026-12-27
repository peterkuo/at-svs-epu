// Bespoke geometric shield + reserve-bar icon for AT EPU SVS & Nachzahlung.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function inShield(nx, ny) {
  // Normalized coordinates [-1, 1]
  const ax = Math.abs(nx);
  if (ny < -0.62 || ny > 0.66) return false;
  if (ny <= 0.1) return ax <= 0.54;
  const t = (ny - 0.1) / 0.56;
  return ax <= 0.54 * (1 - 0.9 * t * t);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / (n / 2) - 1;
      const ny = (y + 0.5) / (n / 2) - 1;
      let color = 0x2f5745; // Alpine pine background

      // Outer rounded-corner inner frame / shield silhouette
      const shield = inShield(nx, ny);
      const innerShield = inShield(nx / 0.84, (ny - 0.01) / 0.84);
      if (shield && !innerShield) {
        color = 0xf5f3ec; // Warm paper shield outline
      } else if (innerShield) {
        // Three reserve bars inside the shield
        const bar1 = nx >= -0.28 && nx <= -0.14 && ny >= 0.08 && ny <= 0.32;
        const bar2 = nx >= -0.07 && nx <= 0.07 && ny >= -0.08 && ny <= 0.32;
        const bar3 = nx >= 0.14 && nx <= 0.28 && ny >= -0.26 && ny <= 0.32;
        if (bar3) color = 0xd69a3a; // Warm amber peak (3rd-year reserve)
        else if (bar1 || bar2) color = 0xf5f3ec;
      }
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
