import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(here, "kitten.png");
const outDir = "/output";
const outPath = join(outDir, "entry.png");

const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const onDisk = statSync(sourcePath);
if (!onDisk.isFile() || onDisk.size === 0) {
  throw new Error("kitten.png is missing or empty in the repo");
}

const bytes: Buffer = readFileSync(sourcePath);
if (bytes.length !== onDisk.size) {
  throw new Error("kitten.png changed size while being read; aborting");
}

if (bytes.length < 33 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
  throw new Error("kitten.png does not start with a PNG signature");
}

if (bytes.toString("ascii", 12, 16) !== "IHDR") {
  throw new Error("kitten.png has no IHDR chunk where one is expected");
}

const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
if (width === 0 || height === 0) {
  throw new Error("kitten.png reports a zero width or height");
}
if (width > MAX_SIDE || height > MAX_SIDE) {
  throw new Error(`kitten.png is ${width}x${height}, over the ${MAX_SIDE}x${MAX_SIDE} limit`);
}

if (bytes.length > MAX_BYTES) {
  throw new Error(`kitten.png is ${bytes.length} bytes, over the ${MAX_BYTES} byte limit`);
}

const tail = bytes.subarray(bytes.length - 12);
if (tail.toString("ascii", 4, 8) !== "IEND") {
  throw new Error("kitten.png is truncated: no IEND chunk at the end");
}

mkdirSync(outDir, { recursive: true });
writeFileSync(outPath, bytes);

const written = statSync(outPath);
if (written.size !== bytes.length) {
  throw new Error(`entry.png came out ${written.size} bytes, expected ${bytes.length}`);
}
if (!readFileSync(outPath).equals(bytes)) {
  throw new Error("entry.png does not match kitten.png byte for byte");
}

console.log(`wrote ${outPath}: ${bytes.length} bytes, ${width}x${height}, PNG verified end to end`);
