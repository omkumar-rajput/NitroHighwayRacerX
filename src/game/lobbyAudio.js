/**
 * Stage 5 — Procedural Web Audio Lobby Soundscape & UI SFX.
 * Starts strictly after the first user interaction (browser autoplay policy).
 * Zero external audio files required — works completely offline.
 */
export function createLobbyAudio() {
  let ctx = null;
  let masterGain = null;
  let ambientGain = null;
  let musicGain = null;
  let started = false;
  let muted = false;
  let musicVol = 0.35;
  let musicTimer = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.7;
    masterGain.connect(ctx.destination);

    ambientGain = ctx.createGain();
    ambientGain.gain.value = 0.14;
    ambientGain.connect(masterGain);

    musicGain = ctx.createGain();
    musicGain.gain.value = musicVol * 0.22;
    musicGain.connect(masterGain);
    return ctx;
  }

  function startAmbientLoop() {
    if (started) return;
    const ac = ensureContext();
    if (!ac) return;
    started = true;

    // Subtle reverberant garage machinery hum (warm low-passed dual oscillators)
    const hum1 = ac.createOscillator();
    hum1.type = 'sawtooth';
    hum1.frequency.value = 54;
    const hum2 = ac.createOscillator();
    hum2.type = 'triangle';
    hum2.frequency.value = 108.5;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140;
    hum1.connect(lp);
    hum2.connect(lp);
    lp.connect(ambientGain);
    hum1.start();
    hum2.start();

    // Subtle chill motorsport synth arpeggio loop (optional, controlled by slider)
    const notes = [110, 130.81, 146.83, 164.81, 146.83, 130.81, 98, 123.47];
    let step = 0;
    musicTimer = setInterval(() => {
      if (!ctx || muted || musicVol <= 0.01) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[step % notes.length], now);
      step++;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.28, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      osc.connect(env);
      env.connect(musicGain);
      osc.start(now);
      osc.stop(now + 0.52);
    }, 520);
  }

  function playTone(freqStart, freqEnd, duration = 0.08, type = 'sine', gainVal = 0.16) {
    const ac = ensureContext();
    if (!ac || muted) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const env = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    env.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playHover() {
    playTone(620, 740, 0.045, 'sine', 0.06);
  }

  function playSwipe() {
    playTone(260, 520, 0.12, 'triangle', 0.12);
  }

  function playEngineRev() {
    const ac = ensureContext();
    if (!ac || muted) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const lp = ac.createBiquadFilter();
    const env = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.62);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, now);
    lp.frequency.exponentialRampToValueAtTime(1100, now + 0.25);
    lp.frequency.exponentialRampToValueAtTime(280, now + 0.62);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.66);
    osc.connect(lp);
    lp.connect(env);
    env.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.05);
    }
  }

  function isMuted() {
    return muted;
  }

  function setMusicVolume(v01) {
    musicVol = Math.max(0, Math.min(1, v01));
    if (musicGain && ctx) {
      musicGain.gain.setTargetAtTime(musicVol * 0.22, ctx.currentTime, 0.05);
    }
  }

  function stopForRace() {
    if (ambientGain && ctx) ambientGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.12);
    if (musicGain && ctx) musicGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.12);
  }

  function resumeForLobby() {
    if (!started) return;
    if (ambientGain && ctx) ambientGain.gain.setTargetAtTime(0.14, ctx.currentTime, 0.2);
    if (musicGain && ctx) musicGain.gain.setTargetAtTime(musicVol * 0.22, ctx.currentTime, 0.2);
  }

  function dispose() {
    if (musicTimer) clearInterval(musicTimer);
    if (ctx) ctx.close().catch(() => {});
  }

  return {
    startAmbientLoop,
    playHover,
    playSwipe,
    playEngineRev,
    setMuted,
    isMuted,
    setMusicVolume,
    stopForRace,
    resumeForLobby,
    dispose,
  };
}
