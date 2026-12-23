#!/usr/bin/env node
/**
 * PHASE 2A — Top up remaining ~0.9 GB headroom (<= 9.46 GB hard cap) with missing
 * Mint CC0 1.0 realistic 3D models for:
 *   - 03_foliage_atlases_trees_plants/ (Autumn Maple/Birch/Aspen/Beech/Larch, Pine/Spruce/Oak/etc.)
 *   - 05_buildings_bridges_structures/ (Flyover/Arch bridges, Alpine chalets/houses/barns, Gas station)
 *   - 04_rocks_cliffs_geology/ (Basalt columns, cliffs, boulders, rock outcrops)
 *
 * Updates DOWNLOAD_INVENTORY.json, FULL_ASSET_LIST.md, and ASSETS_CREDITS.md.
 */
import fs from 'node:fs';
import path from 'node:path';

const LIB_ROOT = path.resolve('/Users/omkumar/Desktop/GameCRE/nitro-cdn-source/library');
const INV_PATH = path.join(LIB_ROOT, 'DOWNLOAD_INVENTORY.json');
const BLACKLIST = JSON.parse(fs.readFileSync(path.resolve('scripts/asset_blacklist.json'), 'utf8'));
const HARD_CAP_BYTES = 9.46 * 1024 * 1024 * 1024;
const UA = 'NitroHighwayRacerX/1.0 (https://github.com/omkumar-rajput/NitroHighwayRacerX; web racing game)';

const inv = JSON.parse(fs.readFileSync(INV_PATH, 'utf8'));
const seen = new Set(inv.assets.map((a) => `${a.source}:${a.id}`));
let totalBytes = inv.totalBytes;

const blExact = new Set(BLACKLIST.exactNames.map((s) => s.toLowerCase()));
const blSlugs = BLACKLIST.slugPatterns.map((s) => s.toLowerCase());
function isBlacklisted(name, slug) {
  const n = (name || '').toLowerCase();
  const sl = (slug || '').toLowerCase();
  return blExact.has(n) || blSlugs.some((p) => sl.includes(p));
}

function safeName(s) {
  return String(s).replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 72);
}

async function downloadFile(url, dest, retries = 3) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 512) return fs.statSync(dest).size;
  for (let i = 0; i < retries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const ab = await r.arrayBuffer();
      if (ab.byteLength < 512) throw new Error('Too small');
      fs.writeFileSync(`${dest}.tmp`, Buffer.from(ab));
      fs.renameSync(`${dest}.tmp`, dest);
      return ab.byteLength;
    } catch (e) {
      if (fs.existsSync(`${dest}.tmp`)) fs.unlinkSync(`${dest}.tmp`);
      if (i === retries - 1) throw e;
      await new Promise((res) => setTimeout(res, 1200 * (i + 1)));
    }
  }
}

async function pool(items, fn, limit = 4) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      if (totalBytes >= HARD_CAP_BYTES) break;
      await fn(items[idx]);
    }
  }));
}

(async () => {
  const catalog = await (await fetch('https://raw.githubusercontent.com/mintdotgg/free-3d-models/main/catalog.json', { headers: { 'User-Agent': UA } })).json();
  const realistic = catalog.filter((x) => /real/i.test(x.style || '') && x.glbUrl && (x.glbBytes || 0) < 12 * 1048576);

  const buckets = [
    {
      cat: '03_foliage_atlases_trees_plants',
      max: 80,
      match: (x) =>
        (x.category === 'trees' || x.category === 'plants') &&
        /maple|birch|aspen|beech|larch|pine|spruce|fir|cedar|hemlock|redwood|cypress|oak|alder|ash|elm|willow|poplar|chestnut|autumn|forest|shrub|bush|fern|grass|reed|hedge|bramble|juniper|moss|log|stump/i.test(x.name || '') &&
        !/planter|pot|potted|vase|basket|bonsai|houseplant|indoor|banana|cactus|succulent|flower|bouquet|wreath|christmas|palm/i.test(x.name || ''),
      // Prioritize exact hero autumn/alpine trees first!
      priority: (x) => /autumn red maple|autumn yellow birch|autumn aspen|autumn beech|autumn larch|pine|spruce|fir|oak|cedar/i.test(x.name || '') ? 0 : 1,
    },
    {
      cat: '05_buildings_bridges_structures',
      max: 60,
      match: (x) =>
        x.category === 'buildings' &&
        /flyover|arch bridge|viaduct|overpass|suspension bridge|bridge|chalet|cabin|timber|alpine|house|barn|farmhouse|gas station|garage|auto|service|motel|diner|toll|tunnel|watchtower|lighthouse|shed|warehouse/i.test(x.name || '') &&
        !/castle|palace|temple|church|mosque|cathedral|pyramid|pagoda|igloo|tent|yurt|medieval|roman|greek|ruin|haunted|dollhouse|gingerbread|doghouse|birdhouse|brooklyn|charles|dutch|japanese|chinese|arabian|mayan|aztec|floating|treehouse|space/i.test(x.name || ''),
      priority: (x) => /flyover|arch bridge|gas station|chalet|cabin|barn|farmhouse|garage|toll|bridge/i.test(x.name || '') ? 0 : 1,
    },
    {
      cat: '04_rocks_cliffs_geology',
      max: 40,
      match: (x) =>
        x.category === 'rocks-nature' &&
        /basalt|cliff|boulder|granite|sandstone|spire|ledge|cairn|rock|stone|outcrop|monolith|ridge|crag|rubble|scree/i.test(x.name || '') &&
        !/gem|diamond|crystal|mushroom|wave|cloud|geyser|fault|fossil|lava|coral|quartz|amethyst|gold|ore|meteor/i.test(x.name || ''),
      priority: (x) => /basalt|cliff|boulder|granite|sandstone|outcrop/i.test(x.name || '') ? 0 : 1,
    },
  ];

  const added = [];
  for (const b of buckets) {
    const picks = realistic
      .filter((x) => !seen.has(`mint.gg CC0:${x.slug}`) && !isBlacklisted(x.name, x.slug) && b.match(x))
      .sort((a, c) => b.priority(a) - b.priority(c))
      .slice(0, b.max);
    console.log(`\n=== Top-up [${b.cat}]: ${picks.length} Mint CC0 models ===`);
    await pool(picks, async (x) => {
      if (totalBytes + (x.glbBytes || 2500000) > HARD_CAP_BYTES) return;
      try {
        const dest = path.join(LIB_ROOT, b.cat, `mint_${safeName(x.slug)}.glb`);
        const bytes = await downloadFile(x.glbUrl, dest);
        if (totalBytes + bytes > HARD_CAP_BYTES) { fs.unlinkSync(dest); return; }
        totalBytes += bytes;
        seen.add(`mint.gg CC0:${x.slug}`);
        const rec = {
          id: x.slug, name: x.name, category: b.cat, source: 'mint.gg CC0',
          type: `3D Model GLB (${x.triangles || '?'}t)`, resolution: '2K', license: 'CC0 1.0',
          authors: 'mint.gg', url: x.url || `https://mint.gg/free-3d-models/${x.slug}`,
          bytes, path: path.relative(LIB_ROOT, dest),
        };
        inv.assets.push(rec);
        added.push(rec);
        console.log(`  [ADD] ${x.name.slice(0, 38).padEnd(38)} ${b.cat.slice(0, 2)} ${(bytes / 1048576).toFixed(2).padStart(5)} MB`);
      } catch (e) {
        console.warn(`  [WARN] ${x.slug}: ${e.message}`);
      }
    }, 4);
  }

  // Recompute summary
  const summary = {};
  for (const a of inv.assets) {
    if (!summary[a.category]) summary[a.category] = { count: 0, bytes: 0, mb: 0 };
    summary[a.category].count++;
    summary[a.category].bytes += a.bytes;
  }
  for (const k of Object.keys(summary)) summary[k].mb = +(summary[k].bytes / 1048576).toFixed(1);
  inv.totalAssets = inv.assets.length;
  inv.totalBytes = totalBytes;
  inv.totalGB = +(totalBytes / 1073741824).toFixed(2);
  inv.summaryByCategory = summary;
  inv.topUpAddedCount = added.length;
  inv.updatedAt = new Date().toISOString();
  fs.writeFileSync(INV_PATH, JSON.stringify(inv, null, 2));

  // Refresh FULL_ASSET_LIST.md and ASSETS_CREDITS.md cleanly
  const marker = '\n## Step 1 External CC0 Library';
  let creditsMd = fs.readFileSync('ASSETS_CREDITS.md', 'utf8');
  const idx = creditsMd.indexOf(marker);
  if (idx !== -1) creditsMd = creditsMd.slice(0, idx);
  let section = `${marker} (\`../nitro-cdn-source/library/\`, ${inv.totalAssets} unique assets, ${inv.totalGB} GB)\n\n`;
  section += 'All assets below are strictly CC0 1.0 Universal (public domain, commercial use allowed, zero ripped commercial IP). Stored outside git so Core stays 41 MB.\n\n';
  for (const [cat, info] of Object.entries(summary).sort()) {
    section += `### ${cat} (${info.count} assets, ${info.mb} MB)\n`;
    for (const a of inv.assets.filter((x) => x.category === cat)) {
      section += `- **${a.name}** (${a.source}, ${a.resolution}, ${(a.bytes / 1048576).toFixed(1)} MB) — ${a.license} — ${a.authors} — ${a.url}\n`;
    }
    section += '\n';
  }
  fs.writeFileSync('ASSETS_CREDITS.md', creditsMd.trimEnd() + '\n' + section);
  fs.writeFileSync(path.join(LIB_ROOT, 'FULL_ASSET_LIST.md'), section.trim() + '\n');

  console.log(`\nPHASE 2A TOP-UP COMPLETE: added=${added.length} | totalAssets=${inv.totalAssets} | totalGB=${inv.totalGB} GB`);
  for (const [k, v] of Object.entries(summary).sort()) {
    console.log(`  ${k.padEnd(34)} ${String(v.count).padStart(4)} assets  ${String(v.mb).padStart(7)} MB`);
  }
  fs.writeFileSync(path.join(LIB_ROOT, 'PHASE2A_ADDED.json'), JSON.stringify(added, null, 2));
})();
