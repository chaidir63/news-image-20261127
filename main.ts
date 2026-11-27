// news-image-20261127 entry (Node 22, standard library only, no network).
//
// The entry is the image file entry.png that sits next to this program. The
// program first puts the image through the competition gate: the file must be
// present, no larger than 1 MiB, a genuine PNG or JPEG, exactly 1024 by 1024
// pixels, and whole — a JPEG must end with its end-of-image marker, a PNG
// with its IEND chunk. Only when every check passes is the image written
// out, byte for byte, so the judge sees exactly the bytes in this repo. After
// writing, the program reads the output file back and compares it against the
// source bytes: if anything differs — a short write, a truncated file, a
// stray transformation — the run fails loudly instead of handing the judge a
// corrupted image. That read-back is the last line of defence before the
// entry leaves the repository.
//
// The grader runs this program with its output directory at /output. For a
// local run, point MAKEFUN_OUTPUT_DIR at the directory you want:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Note: the output directory is only ever created, never removed. In the
// grader it is a mounted volume, so deleting it would fail and abort the run.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_BYTES = 1024 * 1024;
const WANTED_WIDTH = 1024;
const WANTED_HEIGHT = 1024;

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8]);
const JPEG_END = Buffer.from([0xff, 0xd9]);

function reject(reason: string): never {
  console.error(`entry rejected: ${reason}`);
  process.exit(1);
}

type Dimensions = { width: number; height: number };

// Read width and height out of a PNG header, or null when the bytes are not PNG.
function pngDimensions(bytes: Buffer): Dimensions | null {
  if (!bytes.subarray(0, 8).equals(PNG_MAGIC)) return null;
  if (bytes.length < 24) return null;
  if (bytes.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

// Walk the JPEG segment markers until the start-of-frame segment gives the size.
function jpegDimensions(bytes: Buffer): Dimensions | null {
  if (!bytes.subarray(0, 2).equals(JPEG_MAGIC)) return null;
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      at += 2;
      continue;
    }
    const segmentLength = bytes.readUInt16BE(at + 2);
    if (segmentLength < 2 || at + 2 + segmentLength > bytes.length) return null;
    if (marker === 0xc0 || marker === 0xc2) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + segmentLength;
  }
  return null;
}

// Identify the image kind and size from its first bytes.
function identify(bytes: Buffer): { format: string; width: number; height: number } {
  const png = pngDimensions(bytes);
  if (png) return { format: 'PNG', ...png };
  const jpeg = jpegDimensions(bytes);
  if (jpeg) return { format: 'JPEG', ...jpeg };
  reject('entry.png is neither a PNG nor a JPEG (checked the first bytes)');
}

// Make sure the file was not cut short: check its closing marker.
function checkComplete(bytes: Buffer, format: string): void {
  if (format === 'JPEG') {
    if (!bytes.subarray(bytes.length - 2).equals(JPEG_END)) {
      reject('entry.png is a truncated JPEG: no end-of-image marker at the end');
    }
    return;
  }
  const tail = bytes.subarray(bytes.length - 12);
  if (tail.length < 12 || tail.readUInt32BE(0) !== 0 || tail.toString('ascii', 4, 8) !== 'IEND') {
    reject('entry.png is a truncated PNG: no IEND chunk at the end');
  }
}

const imagePath = join(dirname(fileURLToPath(import.meta.url)), 'entry.png');
if (!existsSync(imagePath)) reject('entry.png is missing next to main.ts');

const byteCount = statSync(imagePath).size;
if (byteCount === 0) reject('entry.png is empty');
if (byteCount > MAX_BYTES) reject(`entry.png is ${byteCount} bytes, over the 1 MiB limit`);

const imageBytes = readFileSync(imagePath);
const info = identify(imageBytes);
if (info.width !== WANTED_WIDTH || info.height !== WANTED_HEIGHT) {
  reject(`entry.png is ${info.width}x${info.height}, the gate needs 1024x1024`);
}
checkComplete(imageBytes, info.format);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, imageBytes);

// Verify the write: read the output back and confirm it is byte-for-byte the
// same image that was checked above. A short or corrupted write must fail
// the run here rather than reach the judge.
const writtenBytes = readFileSync(outPath);
if (!writtenBytes.equals(imageBytes)) {
  reject(
    `output ${outPath} does not match entry.png: ` +
      `wrote ${writtenBytes.length} bytes, expected ${byteCount}`,
  );
}
console.log(`wrote ${outPath}: ${info.format} ${info.width}x${info.height}, ${byteCount} bytes, copied byte for byte`);
console.log(`verified ${outPath}: ${writtenBytes.length} bytes read back, identical to entry.png`);
