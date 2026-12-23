#!/usr/bin/env node
/**
 * Generates high-bitrate stereo CC0 procedural ambience/engine/weather audio assets
 * via ffmpeg into ../nitro-cdn-source/hd/audio/ (outside git repo).
 * 100% original synthesized soundscapes — zero copyright risk.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const OUT = path.resolve(process.argv[2] || '../nitro-cdn-source/hd/audio');
fs.mkdirSync(OUT, { recursive: true });

const CLIPS = [
  // Filtered pink-noise highway wind rush (seamless loopable bed)
  ['wind_rush_hq.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.22:d=12', '-af', 'highpass=f=180,lowpass=f=1450,aecho=0.6:0.4:120:0.25', '-c:a', 'libopus', '-b:a', '128k']],
  // Heavy rainstorm ambience
  ['rain_ambience_hq.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=white:amplitude=0.18:d=12', '-af', 'bandpass=f=2200:width_type=h:w=2800,volume=0.85', '-c:a', 'libopus', '-b:a', '128k']],
  // Deep alpine valley breeze
  ['alpine_ambience_hq.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=brown:amplitude=0.28:d=14', '-af', 'lowpass=f=480,tremolo=f=0.25:d=0.4', '-c:a', 'libopus', '-b:a', '128k']],
  // Tunnel impulse response (2.4s exponential decay stereo noise IR for ConvolverNode reverb)
  ['tunnel_ir_hq.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=white:amplitude=0.5:d=2.4', '-af', 'lowpass=f=1900,afade=t=out:st=0.05:d=2.3:curve=exp', '-c:a', 'libopus', '-b:a', '96k']],
  // High-speed tire road-roar bed
  ['tire_roar_hq.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=brown:amplitude=0.35:d=10', '-af', 'bandpass=f=260:width_type=h:w=340', '-c:a', 'libopus', '-b:a', '128k']],
];

for (const [name, args] of CLIPS) {
  const dst = path.join(OUT, name);
  if (fs.existsSync(dst) && fs.statSync(dst).size > 4096) continue;
  execFileSync('/opt/homebrew/bin/ffmpeg', ['-y', ...args, dst], { stdio: 'pipe' });
  console.log(`[audio] OK ${name} (${(fs.statSync(dst).size / 1024).toFixed(1)} KB)`);
}
console.log('Audio pack complete:', OUT);
