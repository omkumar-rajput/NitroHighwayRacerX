import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const MODELS_DIR = path.resolve('assets/models');
const APPLY = process.argv.includes('--apply');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.glb')) out.push(full);
  }
  return out;
}

const files = walk(MODELS_DIR).sort();
console.log(`Found ${files.length} GLB assets under ${MODELS_DIR}`);

let totalBefore = 0;
let totalAfter = 0;

for (const file of files) {
  const beforeSize = fs.statSync(file).size;
  totalBefore += beforeSize;
  const rel = path.relative(process.cwd(), file);

  if (!APPLY) {
    console.log(`  [dry-run] ${rel}: ${(beforeSize / 1024).toFixed(1)} KB`);
    totalAfter += beforeSize;
    continue;
  }

  const tmpOut = `${file}.opt.tmp.glb`;
  try {
    execFileSync(
      'npx',
      ['gltf-transform', 'optimize', file, tmpOut, '--compress', 'draco', '--texture-compress', 'webp'],
      { stdio: 'pipe' }
    );
    const afterSize = fs.statSync(tmpOut).size;
    if (afterSize > 0 && afterSize < beforeSize) {
      fs.renameSync(tmpOut, file);
      totalAfter += afterSize;
      console.log(`  [optimized] ${rel}: ${(beforeSize / 1024).toFixed(1)} KB -> ${(afterSize / 1024).toFixed(1)} KB`);
    } else {
      fs.rmSync(tmpOut, { force: true });
      totalAfter += beforeSize;
      console.log(`  [kept] ${rel}: already optimal (${(beforeSize / 1024).toFixed(1)} KB)`);
    }
  } catch (err) {
    fs.rmSync(tmpOut, { force: true });
    totalAfter += beforeSize;
    console.warn(`  [skip] ${rel}: ${err.message.split('\n')[0]}`);
  }
}

console.log(`Total: ${(totalBefore / (1024 * 1024)).toFixed(2)} MB -> ${(totalAfter / (1024 * 1024)).toFixed(2)} MB`);
