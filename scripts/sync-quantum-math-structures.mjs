#!/usr/bin/env node
// Sync quantum_math_structures.pdf from the source repo into public/files/books/
// and refresh page count / file size (and `updated:` on subsequent changes) in
// src/content/books/quantum-math-structures.md.
// Run: npm run sync:qms
// Options: --src <path> | --force | --touch-updated
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_SRC = '/Users/tmori/work3/quantum-math-structures/quantum_math_structures.pdf';
const DST = fileURLToPath(new URL('../public/files/books/quantum_math_structures.pdf', import.meta.url));
const BOOK_MD = fileURLToPath(new URL('../src/content/books/quantum-math-structures.md', import.meta.url));

function parseArgs(argv) {
  let src = process.env.QMS_PDF_PATH || DEFAULT_SRC;
  let force = false;
  let touchUpdated = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--force') {
      force = true;
    } else if (arg === '--touch-updated') {
      touchUpdated = true;
    } else if (arg === '--src') {
      const next = argv[++i];
      if (!next) throw new Error('--src requires a file path');
      src = next;
    } else if (arg.startsWith('--src=')) {
      src = arg.slice('--src='.length);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { src, force, touchUpdated };
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function getPageCount(pdfPath, pdfBytes) {
  try {
    const info = execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' });
    const match = info.match(/^Pages:\s+(\d+)/m);
    if (match) return Number(match[1]);
  } catch {
    // Fall back to counting PDF page objects if pdfinfo is unavailable.
  }
  const text = pdfBytes.toString('latin1');
  const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : null;
}

function formatJstDate(date) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(date);
}

function updateBookMetadata(markdown, { pages, sizeMb, touchDate }) {
  let next = markdown;
  if (pages !== null) {
    next = next.replace(/全 \d+ ページ/g, `全 ${pages} ページ`);
  }
  next = next.replace(/約 \d+\.\d+ MB/g, `約 ${sizeMb} MB`);

  if (touchDate) {
    const fmMatch = next.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
    if (fmMatch) {
      const [, open, body, close] = fmMatch;
      let updatedBody = body;
      if (/^updated:.*$/m.test(body)) {
        updatedBody = body.replace(/^updated:.*$/m, `updated: ${touchDate}`);
      } else if (/^published:.*$/m.test(body)) {
        updatedBody = body.replace(/^(published:.*)$/m, `$1\nupdated: ${touchDate}`);
      }
      if (updatedBody !== body) {
        next = open + updatedBody + close + next.slice(fmMatch[0].length);
      }
    }
  }
  return next;
}

async function main() {
  const { src, force, touchUpdated } = parseArgs(process.argv.slice(2));

  if (!existsSync(src)) {
    throw new Error(`Source PDF not found: ${src}`);
  }
  const srcBytes = await readFile(src);
  if (srcBytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error(`Source file is not a valid PDF: ${src}`);
  }

  const srcHash = sha256(srcBytes);
  const existed = existsSync(DST);
  const dstHash = existed ? sha256(await readFile(DST)) : null;
  const changed = !existed || srcHash !== dstHash;

  if (changed || force) {
    await mkdir(dirname(DST), { recursive: true });
    await writeFile(DST, srcBytes);
  }

  const pages = getPageCount(DST, srcBytes);
  const sizeMb = (srcBytes.length / (1024 * 1024)).toFixed(1);
  let mdUpdated = false;

  if (existsSync(BOOK_MD)) {
    const currentMd = await readFile(BOOK_MD, 'utf8');
    const shouldTouch = (existed && changed) || touchUpdated;
    const nextMd = updateBookMetadata(currentMd, {
      pages,
      sizeMb,
      touchDate: shouldTouch ? formatJstDate(new Date()) : null,
    });
    if (nextMd !== currentMd) {
      await writeFile(BOOK_MD, nextMd, 'utf8');
      mdUpdated = true;
    }
  }

  const status = changed ? 'copied' : force ? 'forced-copy' : 'unchanged';
  const pageLabel = pages !== null ? `${pages} pages` : 'pages unknown';
  console.log(`${status} sha256:${srcHash.slice(0, 12)} ${pageLabel} ${sizeMb} MB md:${mdUpdated ? 'updated' : 'unchanged'}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
