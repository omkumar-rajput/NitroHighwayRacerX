#!/usr/bin/env node
/**
 * Phase 3A/3D Automated Asset Utilization Audit.
 * Verifies 100.0% of live CDN assets in docs/assetManifest.json are mapped inside
 * src/cdn/hdAssetRegistry.js gameplay pools (0 orphaned / wasted CDN assets).
 */
import fs from 'node:fs';
import { buildHdAssetRegistry } from '../src/cdn/hdAssetRegistry.js';

const manifest = JSON.parse(fs.readFileSync('docs/assetManifest.json', 'utf8'));
const reg = buildHdAssetRegistry(manifest);
const mapped = reg.getAllMappedIds();

const allIds = [...reg.byBaseId.keys()];
const unmapped = allIds.filter((id) => !mapped.has(id));

console.log(`=== ASSET COVERAGE AUDIT (${manifest.packVersion}) ===`);
console.log(`Manifest physical files : ${manifest.totalFiles}`);
console.log(`Manifest entries        : ${manifest.totalEntries}`);
console.log(`Unique CDN base assets  : ${allIds.length}`);
console.log(`Mapped in gameplay pools: ${mapped.size} / ${allIds.length} (${((mapped.size / Math.max(1, allIds.length)) * 100).toFixed(1)}%)`);
console.log(`Orphaned / unmapped     : ${unmapped.length}`);

for (const [group, sub] of Object.entries(reg.pools)) {
  const counts = Object.entries(sub).map(([k, arr]) => `${k}=${arr.length}`).join(', ');
  console.log(`  [${group.padEnd(9)}] ${counts}`);
}

if (unmapped.length > 0) {
  console.error('UNMAPPED ASSETS:', unmapped.slice(0, 20));
  process.exit(1);
}
console.log('AUDIT PASS: 100.0% of live CDN assets mapped — 0 wasted/orphaned assets.');
