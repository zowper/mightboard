#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { APP_BASE_URL, getGameDeepLink } from './templates.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

function decodeQrFromRegion(png, x0, y0, w, h) {
  const rx = Math.max(0, Math.floor(x0));
  const ry = Math.max(0, Math.floor(y0));
  const rw = Math.min(png.width - rx, Math.ceil(w));
  const rh = Math.min(png.height - ry, Math.ceil(h));
  const buf = new Uint8ClampedArray(rw * rh * 4);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const src = ((ry + y) * png.width + (rx + x)) * 4;
      const dst = (y * rw + x) * 4;
      buf[dst] = png.data[src];
      buf[dst + 1] = png.data[src + 1];
      buf[dst + 2] = png.data[src + 2];
      buf[dst + 3] = png.data[src + 3];
    }
  }
  const res = jsQR(buf, rw, rh, { inversionAttempts: 'dontInvert' });
  return res ? res.data : null;
}

function readPng(filePath) {
  return PNG.sync.read(fs.readFileSync(filePath));
}

function main() {
  const catalogPath = path.join(PROJECT_ROOT, 'docs', 'GAME_CATALOG.json');
  const printDir = path.join(PROJECT_ROOT, 'print');
  const stripArticle = (t) => t.replace(/^(?:a|an|the)\s+/i, '').trim();
  const games = JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
    .sort(
      (a, b) =>
        stripArticle(a.title).localeCompare(stripArticle(b.title), 'en', { sensitivity: 'base' }) ||
        a.title.localeCompare(b.title, 'en', { sensitivity: 'base' })
    )
    .map((g, idx) => ({ ...g, number: idx + 1 }));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mightboard-qr-qa-'));
  let passed = 0;
  let failed = 0;

  try {
    console.log('=== Programmatic PDF Pixel QR Scan Verification (200 DPI) ===');

    // 1. Gift Booklet Page 2 QR
    const guidePdf = path.join(printDir, 'Melindas_Gift_Cover_and_Printing_Guide.pdf');
    execFileSync('pdftoppm', ['-png', '-r', '200', '-f', '2', '-l', '2', guidePdf, path.join(tmpDir, 'guide_p2')]);

    const p2File = fs.readdirSync(tmpDir).find((f) => f.startsWith('guide_p2'));

    const p2Png = readPng(path.join(tmpDir, p2File));
    // Page 2 QR is in the intro band on the right half (y: 10%..34%, x: 45%..95%)
    const p2Url = decodeQrFromRegion(p2Png, p2Png.width * 0.45, p2Png.height * 0.10, p2Png.width * 0.50, p2Png.height * 0.24);
    if (p2Url === APP_BASE_URL) {
      console.log(`  ✓ Guide Page 2 QR decoded -> ${p2Url}`);
      passed++;
    } else {
      console.error(`  ✗ Guide Page 2 QR FAILED: got ${p2Url}, expected ${APP_BASE_URL}`);
      failed++;
    }

    // 2. All 33+1 Card Backs in Melindas_Game_Cards_2Up_Duplex.pdf (even pages 2, 4, ..., 34)
    const twoUpPdf = path.join(printDir, 'Melindas_Game_Cards_2Up_Duplex.pdf');
    for (let i = 0; i < games.length; i += 2) {
      const cardA = games[i];
      const cardB = games[i + 1];
      const backPageNum = i + 2; // Even pages 2, 4, ..., 34 (Short-Edge Back: B or Bonus #34 on LEFT, A on RIGHT)
      const prefix = path.join(tmpDir, `back_${backPageNum}`);
      execFileSync('pdftoppm', ['-png', '-r', '200', '-f', String(backPageNum), '-l', String(backPageNum), twoUpPdf, prefix]);
      const pngName = fs.readdirSync(tmpDir).find((f) => f.startsWith(`back_${backPageNum}-`));
      const png = readPng(path.join(tmpDir, pngName));

      // Left card (Card B, or Bonus Card #34 on odd deck) bottom-right QR region: x in [28%..50%], y in [78%..98%]
      const expectedLeft = cardB ? getGameDeepLink(cardB.id) : APP_BASE_URL;
      const leftLabel = cardB
        ? `#${String(cardB.number).padStart(2, '0')} ${cardB.id.padEnd(28)}`
        : `#${String(games.length + 1).padStart(2, '0')} ${'party-toolkit (bonus)'.padEnd(28)}`;
      const gotLeft = decodeQrFromRegion(png, png.width * 0.28, png.height * 0.78, png.width * 0.22, png.height * 0.20);
      if (gotLeft === expectedLeft) {
        console.log(`  ✓ 2-Up p.${String(backPageNum).padStart(2, '0')} LEFT  (${leftLabel}) -> ${gotLeft}`);
        passed++;
      } else {
        console.error(`  ✗ 2-Up p.${backPageNum} LEFT  (${leftLabel}) FAILED: got ${gotLeft}, expected ${expectedLeft}`);
        failed++;
      }

      // Right card (Card A) bottom-right QR region: x in [78%..100%], y in [78%..98%]
      const expectedA = getGameDeepLink(cardA.id);
      const gotA = decodeQrFromRegion(png, png.width * 0.78, png.height * 0.78, png.width * 0.22, png.height * 0.20);
      if (gotA === expectedA) {
        console.log(`  ✓ 2-Up p.${String(backPageNum).padStart(2, '0')} RIGHT (#${String(cardA.number).padStart(2, '0')} ${cardA.id.padEnd(28)}) -> ${gotA}`);
        passed++;
      } else {
        console.error(`  ✗ 2-Up p.${backPageNum} RIGHT (#${cardA.number} ${cardA.id}) FAILED: got ${gotA}, expected ${expectedA}`);
        failed++;
      }
    }

    console.log(`\nQR Verification Summary: ${passed}/${passed + failed} QR codes decoded cleanly from rendered PDF pixels!`);
    if (failed > 0) process.exit(1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
