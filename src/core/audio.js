import * as THREE from 'three';

/**
 * Studio-grade 3D spatial & procedural audio engine covering every asset:
 * player engine/nitro/horn/tires/brakes, road, grass, wind, rain,
 * overhead gantries, streetlights, trees, and traffic Doppler/horns.
 */
export class SoundEngine {
  constructor(camera) {
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);

    this.ctx = this.listener.context;
    this.audioLoader = new THREE.AudioLoader();

    this.started = false;
    this.muted = false;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.85;
    this.masterGain.connect(this.listener.getInput());

    this.idleSound = new THREE.Audio(this.listener);
    this.runSound = new THREE.Audio(this.listener);
    this.hornSound = new THREE.Audio(this.listener);
    this.nitroSound = new THREE.Audio(this.listener);

    this.buffersReady = { idle: false, run: false, horn: false, nitro: false };

    this.noiseBuffer = null;
    this.roadGain = null;
    this.roadFilter = null;
    this.windGain = null;
    this.windFilter = null;
    this.grassGain = null;
    this.grassFilter = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.screechGain = null;
    this.screechOsc = null;
    this.screechOsc2 = null;

    this.engOsc1 = null;
    this.engOsc2 = null;
    this.engTurbine = null;
    this.engFilter = null;
    this.engGain = null;
    this.engTurbineGain = null;
    this.carSoundProfile = 'v12';
    this.carHornRate = 1.0;

    this.lastWarningBeep = 0;
    this.lastTrafficHorn = 0;

    this._loadAssets();
  }

  _loadAssets() {
    this.audioLoader.load('assets/sounds/engine_idle.mp3', (buffer) => {
      this.idleSound.setBuffer(buffer);
      this.idleSound.setLoop(true);
      this.idleSound.setVolume(0.25);
      this.buffersReady.idle = true;
      if (this.started && !this.idleSound.isPlaying) this.idleSound.play();
    });

    this.audioLoader.load('assets/sounds/engine_run.mp3', (buffer) => {
      this.runSound.setBuffer(buffer);
      this.runSound.setLoop(true);
      this.runSound.setVolume(0.0);
      this.buffersReady.run = true;
      if (this.started && !this.runSound.isPlaying) this.runSound.play();
    });

    this.audioLoader.load('assets/sounds/horn.mp3', (buffer) => {
      this.hornSound.setBuffer(buffer);
      this.hornSound.setVolume(0.65);
      this.buffersReady.horn = true;
    });

    this.audioLoader.load('assets/sounds/nitro.mp3', (buffer) => {
      this.nitroSound.setBuffer(buffer);
      this.nitroSound.setLoop(true);
      this.nitroSound.setVolume(0.55);
      this.buffersReady.nitro = true;
    });
  }

  unlock() {
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.started) return;
    this.started = true;

    this._initProceduralLoops();

    if (this.buffersReady.idle && !this.idleSound.isPlaying) this.idleSound.play();
    if (this.buffersReady.run && !this.runSound.isPlaying) this.runSound.play();
  }

  _createNoiseBuffer(seconds = 2) {
    const length = this.ctx.sampleRate * seconds;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  _initProceduralLoops() {
    this.noiseBuffer = this._createNoiseBuffer(2);

    // Road / tire noise
    const roadSrc = this.ctx.createBufferSource();
    roadSrc.buffer = this.noiseBuffer;
    roadSrc.loop = true;
    this.roadFilter = this.ctx.createBiquadFilter();
    this.roadFilter.type = 'bandpass';
    this.roadFilter.frequency.value = 320;
    this.roadFilter.Q.value = 0.9;
    this.roadGain = this.ctx.createGain();
    this.roadGain.gain.value = 0;
    roadSrc.connect(this.roadFilter);
    this.roadFilter.connect(this.roadGain);
    this.roadGain.connect(this.masterGain);
    roadSrc.start();

    // Wind rush
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 450;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSrc.start();

    // Grass / gravel rumble
    const grassSrc = this.ctx.createBufferSource();
    grassSrc.buffer = this.noiseBuffer;
    grassSrc.loop = true;
    this.grassFilter = this.ctx.createBiquadFilter();
    this.grassFilter.type = 'lowpass';
    this.grassFilter.frequency.value = 220;
    this.grassGain = this.ctx.createGain();
    this.grassGain.gain.value = 0;
    grassSrc.connect(this.grassFilter);
    this.grassFilter.connect(this.grassGain);
    this.grassGain.connect(this.masterGain);
    grassSrc.start();

    // Rainstorm ambient hiss
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 2400;
    this.rainFilter.Q.value = 0.6;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // Tire screech oscillators
    this.screechOsc = this.ctx.createOscillator();
    this.screechOsc.type = 'sawtooth';
    this.screechOsc.frequency.value = 780;
    this.screechOsc2 = this.ctx.createOscillator();
    this.screechOsc2.type = 'triangle';
    this.screechOsc2.frequency.value = 805;

    const screechFilter = this.ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1400;
    screechFilter.Q.value = 6.0;

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;

    this.screechOsc.connect(screechFilter);
    this.screechOsc2.connect(screechFilter);
    screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    this.screechOsc.start();
    this.screechOsc2.start();

    // Per-car synthesized engine harmonic synthesizer (unique voice per vehicle!)
    this.engOsc1 = this.ctx.createOscillator();
    this.engOsc2 = this.ctx.createOscillator();
    this.engTurbine = this.ctx.createOscillator();
    this.engFilter = this.ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 650;
    this.engFilter.Q.value = 2.2;

    this.engGain = this.ctx.createGain();
    this.engGain.gain.value = 0;

    this.engTurbineGain = this.ctx.createGain();
    this.engTurbineGain.gain.value = 0;

    this.engOsc1.connect(this.engFilter);
    this.engOsc2.connect(this.engFilter);
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.masterGain);

    this.engTurbine.type = 'sine';
    this.engTurbine.connect(this.engTurbineGain);
    this.engTurbineGain.connect(this.masterGain);

    this.engOsc1.start();
    this.engOsc2.start();
    this.engTurbine.start();
    this._applyProfileWaveforms();
  }

  _applyProfileWaveforms() {
    if (!this.engOsc1) return;
    if (this.carSoundProfile === 'v8') {
      this.engOsc1.type = 'sawtooth';
      this.engOsc2.type = 'square';
    } else if (this.carSoundProfile === 'v10') {
      this.engOsc1.type = 'sawtooth';
      this.engOsc2.type = 'triangle';
    } else if (this.carSoundProfile === 'hyper') {
      this.engOsc1.type = 'triangle';
      this.engOsc2.type = 'sawtooth';
    } else {
      this.engOsc1.type = 'sawtooth';
      this.engOsc2.type = 'sawtooth';
    }
  }

  setCarProfile(carCfg) {
    if (!carCfg) return;
    this.carSoundProfile = carCfg.soundProfile || 'v12';
    this.carHornRate = (carCfg.hornHz || 400) / 400;
    this._applyProfileWaveforms();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.listener.setMasterVolume(this.muted ? 0 : 1);
    return this.muted;
  }

  update({ speed, maxSpeed, nitro, braking, steering, onGrass, isRain, airborne = false, driftIntensity = 0, paused, gameOver }) {
    if (!this.started) return;

    if (paused || gameOver) {
      this._silenceContinuous();
      return;
    }

    const now = this.ctx.currentTime;
    const normSpeed = Math.min(1.4, Math.max(0, speed / maxSpeed));

    if (this.idleSound.isPlaying) {
      this.idleSound.setPlaybackRate(0.85 + normSpeed * 0.45);
      this.idleSound.setVolume(Math.max(0.05, 0.28 - normSpeed * 0.2));
    }
    if (this.runSound.isPlaying) {
      const profileRate =
        this.carSoundProfile === 'v8'
          ? 0.82
          : this.carSoundProfile === 'v10'
            ? 1.18
            : this.carSoundProfile === 'hyper'
              ? 1.28
              : this.carSoundProfile === 'jdm'
                ? 1.08
                : 1.0;
      this.runSound.setPlaybackRate((0.75 + normSpeed * (airborne ? 1.35 : 1.15)) * profileRate);
      this.runSound.setVolume(Math.min(0.32, 0.06 + normSpeed * 0.28));
    }

    if (this.engGain && this.engOsc1) {
      const baseHz =
        this.carSoundProfile === 'v8'
          ? 44 + normSpeed * 112
          : this.carSoundProfile === 'v10'
            ? 88 + normSpeed * 310
            : this.carSoundProfile === 'hyper'
              ? 96 + normSpeed * 270
              : this.carSoundProfile === 'jdm'
                ? 72 + normSpeed * 215
                : 62 + normSpeed * 195;

      const harmonicMult =
        this.carSoundProfile === 'v10' ? 1.5 : this.carSoundProfile === 'v8' ? 0.505 : 1.99;
      this.engOsc1.frequency.setTargetAtTime(baseHz, now, 0.04);
      this.engOsc2.frequency.setTargetAtTime(baseHz * harmonicMult, now, 0.04);
      this.engFilter.frequency.setTargetAtTime(
        (this.carSoundProfile === 'v8' ? 420 : 750) + normSpeed * 1450,
        now,
        0.04
      );
      this.engGain.gain.setTargetAtTime(0.055 + normSpeed * 0.11, now, 0.05);

      const useWhine = this.carSoundProfile === 'jdm' || this.carSoundProfile === 'hyper';
      this.engTurbine.frequency.setTargetAtTime(
        (this.carSoundProfile === 'hyper' ? 520 : 1200) + normSpeed * (this.carSoundProfile === 'hyper' ? 1650 : 2100),
        now,
        0.05
      );
      this.engTurbineGain.gain.setTargetAtTime(useWhine ? Math.max(0, normSpeed - 0.15) * 0.045 : 0, now, 0.06);
    }

    if (this.buffersReady.nitro) {
      if (nitro && !this.nitroSound.isPlaying) this.nitroSound.play();
      else if (!nitro && this.nitroSound.isPlaying) this.nitroSound.stop();
      if (this.nitroSound.isPlaying) this.nitroSound.setPlaybackRate(0.95 + normSpeed * 0.35);
    }

    if (this.roadGain) {
      const wetBoost = isRain ? 1.45 : 1.0;
      const roadVol = airborne ? 0 : onGrass ? 0.02 : Math.min(0.26, normSpeed * 0.18 * wetBoost);
      this.roadGain.gain.setTargetAtTime(roadVol, now, 0.04);
      this.roadFilter.frequency.setTargetAtTime((isRain ? 520 : 220) + normSpeed * 720, now, 0.05);
    }

    if (this.windGain) {
      const windVol = Math.min(0.3, Math.pow(normSpeed, 1.4) * 0.18 + (nitro ? 0.06 : 0) + (airborne ? 0.08 : 0));
      this.windGain.gain.setTargetAtTime(windVol, now, 0.06);
      this.windFilter.frequency.setTargetAtTime(350 + normSpeed * 1400 + (airborne ? 400 : 0), now, 0.06);
    }

    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(isRain ? 0.16 : 0, now, 0.15);
    }

    if (this.grassGain) {
      const grassVol = !airborne && onGrass ? Math.min(0.32, 0.12 + normSpeed * 0.22) : 0;
      this.grassGain.gain.setTargetAtTime(grassVol, now, 0.04);
      if (!airborne && onGrass && now - this.lastWarningBeep > 0.55) {
        this.lastWarningBeep = now;
        this.playWarningBeep();
      }
    }

    if (this.screechGain) {
      const drifting = !airborne && !onGrass && driftIntensity > 0.15;
      const screeching = !airborne && !onGrass && speed > 0.18 && (braking || drifting || (steering && normSpeed > 0.72));
      const targetScreech = screeching ? Math.min(0.085, drifting ? 0.03 + driftIntensity * 0.055 : braking ? 0.055 : 0.025) : 0;
      this.screechGain.gain.setTargetAtTime(targetScreech, now, 0.03);
      if (screeching) {
        const pitch = 740 + normSpeed * 260 + driftIntensity * 140 + Math.sin(now * 28) * 18;
        this.screechOsc.frequency.setTargetAtTime(pitch, now, 0.02);
        this.screechOsc2.frequency.setTargetAtTime(pitch * 1.03, now, 0.02);
      }
    }
  }

  _silenceContinuous() {
    const now = this.ctx.currentTime;
    if (this.roadGain) this.roadGain.gain.setTargetAtTime(0, now, 0.05);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.05);
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, now, 0.08);
    if (this.grassGain) this.grassGain.gain.setTargetAtTime(0, now, 0.05);
    if (this.screechGain) this.screechGain.gain.setTargetAtTime(0, now, 0.03);
    if (this.engGain) this.engGain.gain.setTargetAtTime(0, now, 0.05);
    if (this.engTurbineGain) this.engTurbineGain.gain.setTargetAtTime(0, now, 0.05);
    if (this.nitroSound.isPlaying) this.nitroSound.stop();
    if (this.idleSound.isPlaying) this.idleSound.setVolume(0.08);
    if (this.runSound.isPlaying) this.runSound.setVolume(0.0);
  }

  playHorn() {
    if (!this.started || !this.buffersReady.horn) return;
    if (this.hornSound.isPlaying) this.hornSound.stop();
    this.hornSound.setPlaybackRate(this.carHornRate || 1.0);
    this.hornSound.play();
  }

  playTrafficPassBy(pan = 0, intensity = 0.6) {
    if (!this.started || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.38);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160 + intensity * 60, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.38);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.07 * intensity, now + 0.08);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.07);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    src.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(panner);
    osc.connect(oscGain);
    oscGain.connect(panner);
    panner.connect(this.masterGain);

    src.start(now);
    src.stop(now + 0.42);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  playTrafficHorn(pan = 0) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTrafficHorn < 1.2) return;
    this.lastTrafficHorn = now;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.value = 390;
    osc2.frequency.value = 495;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1600;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.setValueAtTime(0.11, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.36);
    osc2.stop(now + 0.36);
  }

  playRoadsideWhoosh(pan = 0, speedRatio = 0.5) {
    if (!this.started || !this.noiseBuffer || speedRatio < 0.22) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(600 + speedRatio * 500, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055 * speedRatio, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);

    src.start(now);
    src.stop(now + 0.16);
  }

  /**
   * Deep overhead air compression thump when passing under highway sign gantries.
   */
  playGantryWhoosh(speedRatio = 0.6) {
    if (!this.started || !this.noiseBuffer || speedRatio < 0.2) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.22);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18 * speedRatio, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(now);
    src.stop(now + 0.25);
  }

  /**
   * High-pitched 3D stereo bird chirp when a flock glides over the highway.
   */
  playBirdChirp(pan = 0) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.masterGain);

    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2400 + i * 350, t0);
      osc.frequency.exponentialRampToValueAtTime(3600 + i * 400, t0 + 0.05);
      osc.frequency.exponentialRampToValueAtTime(2100, t0 + 0.1);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.045, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);

      osc.connect(gain);
      gain.connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    }
  }

  /**
   * 3D rhythmic helicopter rotor chop pass-by sound.
   */
  playHeliPass(pan = 0) {
    if (!this.started || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 14;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.08;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);

    src.start(now);
    lfo.start(now);
    src.stop(now + 1.2);
    lfo.stop(now + 1.2);
  }

  playWarningBeep() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 880;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playCrash() {
    if (!this.started) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.5);

    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.7, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc.connect(thudGain);
    thudGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.56);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.7);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.55, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.75);
    }

    // Metallic crunch clang burst
    for (const mf of [290, 415, 620]) {
      const mOsc = this.ctx.createOscillator();
      mOsc.type = 'square';
      mOsc.frequency.setValueAtTime(mf, now);
      mOsc.frequency.exponentialRampToValueAtTime(mf * 0.45, now + 0.34);
      const mg = this.ctx.createGain();
      mg.gain.setValueAtTime(0.11, now);
      mg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      mOsc.connect(mg);
      mg.connect(this.masterGain);
      mOsc.start(now);
      mOsc.stop(now + 0.38);
    }
  }

  playUIClick() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playRampLaunch(isMega = false) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(isMega ? 580 : 420, now + 0.35);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(isMega ? 0.2 : 0.14, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  playLandingThud(impact = 0.7) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.45, 0.2 + impact * 0.25), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playBoostPad() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(1150, now + 0.28);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  playNitroPickup() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const freqs = [520, 780, 1040];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, now + idx * 0.045 + 0.12);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.045 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.16);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.18);
    });
  }

  /**
   * Streams decoded 48 kHz CC0 HD audio buffers (engine, wind, rain, tire, alpine, snow, whoosh,
   * exhaust, thunder, tunnel reverb IR) when EXTREME / 4K NATIVE + HD Pack are active.
   */
  async loadHdAudioPack(entriesByRole, fetchArrayBufferFn) {
    this.clearHdAudioPack();
    const hd = {
      sources: [],
      gains: {},
      reverbConvolver: null,
      reverbGain: null,
      whooshBuf: null,
      thunderBuf: null,
      exhaustBuf: null,
      active: true,
    };
    this._hdAudio = hd;

    const decode = async (entry) => {
      if (!entry || !hd.active) return null;
      const buf = await fetchArrayBufferFn(entry);
      if (!buf || !hd.active) return null;
      return await this.ctx.decodeAudioData(buf.slice(0)).catch(() => null);
    };

    try {
      const [
        idleBuf, runBuf, exhaustBuf, windBuf, tireScreechBuf, tireRoarBuf,
        rainBuf, thunderBuf, alpineBuf, snowBuf, whooshBuf, irBuf,
      ] = await Promise.all([
        decode(entriesByRole.engineIdle),
        decode(entriesByRole.engineRun),
        decode(entriesByRole.exhaustPop),
        decode(entriesByRole.wind),
        decode(entriesByRole.tireScreech),
        decode(entriesByRole.tireRoar),
        decode(entriesByRole.rain),
        decode(entriesByRole.thunder),
        decode(entriesByRole.alpine),
        decode(entriesByRole.snow),
        decode(entriesByRole.whoosh),
        decode(entriesByRole.reverbIr),
      ]);
      if (!hd.active) return false;

      if (idleBuf && this.idleSound) {
        this._origIdleBuf = this._origIdleBuf || this.idleSound.buffer;
        this.idleSound.stop();
        this.idleSound.setBuffer(idleBuf);
        this.idleSound.setLoop(true);
        if (this.started) this.idleSound.play();
      }
      if (runBuf && this.runSound) {
        this._origRunBuf = this._origRunBuf || this.runSound.buffer;
        this.runSound.stop();
        this.runSound.setBuffer(runBuf);
        this.runSound.setLoop(true);
        if (this.started) this.runSound.play();
      }

      if (irBuf) {
        const conv = this.ctx.createConvolver();
        conv.buffer = irBuf;
        const rGain = this.ctx.createGain();
        rGain.gain.value = 0.0;
        conv.connect(rGain);
        rGain.connect(this.masterGain);
        hd.reverbConvolver = conv;
        hd.reverbGain = rGain;
      }

      hd.whooshBuf = whooshBuf;
      hd.thunderBuf = thunderBuf;
      hd.exhaustBuf = exhaustBuf;
      hd.buffers = { windBuf, tireScreechBuf, tireRoarBuf, rainBuf, alpineBuf, snowBuf };
      // Start subtle ambient wind/alpine/rain bed loops tied to masterGain
      for (const [k, b, baseGain] of [
        ['wind', windBuf, 0.0],
        ['road', tireRoarBuf, 0.0],
        ['rain', rainBuf, 0.0],
        ['alpine', alpineBuf, 0.08],
        ['snow', snowBuf, 0.0],
        ['screech', tireScreechBuf, 0.0],
      ]) {
        if (!b) continue;
        const g = this.ctx.createGain();
        g.gain.value = this.started ? baseGain : 0;
        g.connect(this.masterGain);
        const src = this.ctx.createBufferSource();
        src.buffer = b;
        src.loop = true;
        src.connect(g);
        src.start(0);
        hd.sources.push(src);
        hd.gains[k] = g;
      }
      return true;
    } catch {
      return false;
    }
  }

  updateHdBeds({ speedRatio = 0, isRain = false, isSnow = false, drifting = false, inTunnel = false } = {}) {
    const hd = this._hdAudio;
    if (!hd || !hd.active || !this.started) return;
    const now = this.ctx.currentTime;
    const t = 0.12;
    if (hd.gains.wind) hd.gains.wind.gain.setTargetAtTime(Math.min(0.24, speedRatio * 0.2), now, t);
    if (hd.gains.road) hd.gains.road.gain.setTargetAtTime(Math.min(0.2, speedRatio * 0.18), now, t);
    if (hd.gains.rain) hd.gains.rain.gain.setTargetAtTime(isRain ? 0.22 : 0, now, 0.25);
    if (hd.gains.snow) hd.gains.snow.gain.setTargetAtTime(isSnow ? 0.18 : 0, now, 0.25);
    if (hd.gains.alpine) hd.gains.alpine.gain.setTargetAtTime(!isRain && !isSnow ? 0.09 : 0.02, now, 0.35);
    if (hd.gains.screech) hd.gains.screech.gain.setTargetAtTime(drifting ? 0.16 : 0, now, 0.08);
    if (hd.reverbGain) hd.reverbGain.gain.setTargetAtTime(inTunnel ? 0.32 : 0, now, 0.15);
  }

  clearHdAudioPack() {
    if (!this._hdAudio) return;
    this._hdAudio.active = false;
    for (const s of this._hdAudio.sources || []) {
      try { s.stop(); s.disconnect(); } catch { /* safe */ }
    }
    for (const g of Object.values(this._hdAudio.gains || {})) {
      try { g.disconnect(); } catch { /* safe */ }
    }
    try { this._hdAudio.reverbConvolver?.disconnect(); } catch { /* safe */ }
    try { this._hdAudio.reverbGain?.disconnect(); } catch { /* safe */ }
    if (this._origIdleBuf && this.idleSound) {
      this.idleSound.stop();
      this.idleSound.setBuffer(this._origIdleBuf);
      if (this.started) this.idleSound.play();
    }
    if (this._origRunBuf && this.runSound) {
      this.runSound.stop();
      this.runSound.setBuffer(this._origRunBuf);
      if (this.started) this.runSound.play();
    }
    this._hdAudio = null;
  }
}
