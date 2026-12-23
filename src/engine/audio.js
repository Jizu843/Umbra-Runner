// engine/audio.js
// Motor de audio con Web Audio API.
// SFX sintetizados (osciladores + ruido) y música de fondo con loop.
// Se inicializa en el primer gesto del usuario (política de autoplay).

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let muted = false;
  let musicPlaying = false;
  let musicNodes = [];

  // --- Inicialización perezosa (en primer gesto) ---
  function ensureContext() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.8;
      masterGain.connect(ctx.destination);

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.25;
      musicGain.connect(masterGain);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.9;
      sfxGain.connect(masterGain);

      return true;
    } catch {
      return false;
    }
  }

  function resume() {
    if (!ensureContext()) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  // --- Helpers de síntesis ---
  function playTone({ freq = 440, type = 'sine', duration = 0.15, volume = 0.5, attack = 0.005, decay = null, freqEnd = null, target = null }) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    const decayTime = decay !== null ? decay : duration - attack;
    gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + decayTime);

    osc.connect(gain);
    gain.connect(target || sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise({ duration = 0.15, volume = 0.4, filterFreq = 1000, target = null }) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target || sfxGain);

    src.start(now);
  }

  // --- SFX concretos ---
  const sfx = {
    jump() {
      playTone({ freq: 420, freqEnd: 720, type: 'square', duration: 0.14, volume: 0.25 });
    },
    land(impact = 0.5) {
      playNoise({ duration: 0.12, volume: 0.18 + 0.2 * impact, filterFreq: 600 });
    },
    collect() {
      // Arpegio ascendente corto
      playTone({ freq: 880, type: 'triangle', duration: 0.08, volume: 0.3 });
      setTimeout(() => playTone({ freq: 1320, type: 'triangle', duration: 0.1, volume: 0.3 }), 60);
    },
    death() {
      playTone({ freq: 300, freqEnd: 80, type: 'sawtooth', duration: 0.35, volume: 0.35 });
      playNoise({ duration: 0.25, volume: 0.25, filterFreq: 400 });
    },
    respawn() {
      playTone({ freq: 500, freqEnd: 900, type: 'sine', duration: 0.2, volume: 0.25 });
    },
    click() {
      playTone({ freq: 600, type: 'square', duration: 0.05, volume: 0.2 });
    },
    pause() {
      playTone({ freq: 400, type: 'sine', duration: 0.08, volume: 0.2 });
    },
  };

  // --- Música: loop procedural simple (pad + arpegio) ---
  function startMusic() {
    if (!ctx || musicPlaying) return;
    musicPlaying = true;

    // Pad grave continuo
    const padOsc = ctx.createOscillator();
    const padGain = ctx.createGain();
    padOsc.type = 'sine';
    padOsc.frequency.value = 110; // A2
    padGain.gain.value = 0.0;
    padGain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 1.5);
    padOsc.connect(padGain);
    padGain.connect(musicGain);
    padOsc.start();
    musicNodes.push({ osc: padOsc, gain: padGain });

    // Segunda voz: quinta (E3) ligeramente desafinada
    const padOsc2 = ctx.createOscillator();
    const padGain2 = ctx.createGain();
    padOsc2.type = 'sine';
    padOsc2.frequency.value = 165;
    padGain2.gain.value = 0.0;
    padGain2.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 2.0);
    padOsc2.connect(padGain2);
    padGain2.connect(musicGain);
    padOsc2.start();
    musicNodes.push({ osc: padOsc2, gain: padGain2 });

    // Arpegio: notas que van y vienen con LFO en un filtro
    const arpOsc = ctx.createOscillator();
    const arpGain = ctx.createGain();
    const arpFilter = ctx.createBiquadFilter();
    arpOsc.type = 'triangle';
    arpFilter.type = 'lowpass';
    arpFilter.frequency.value = 800;
    arpGain.gain.value = 0.06;
    arpOsc.connect(arpFilter);
    arpFilter.connect(arpGain);
    arpGain.connect(musicGain);
    arpOsc.start();

    // Secuenciador simple: cambia la frecuencia del arpegio cada 0.5s
    const notes = [220, 261.63, 329.63, 392, 329.63, 261.63];
    let noteIdx = 0;
    const arpTimer = setInterval(() => {
      if (!ctx || muted) return;
      arpOsc.frequency.setValueAtTime(notes[noteIdx % notes.length], ctx.currentTime);
      noteIdx++;
    }, 500);

    musicNodes.push({ osc: arpOsc, gain: arpGain, timer: arpTimer, filter: arpFilter });
  }

  function stopMusic() {
    if (!musicPlaying) return;
    musicPlaying = false;
    for (const n of musicNodes) {
      try {
        if (n.timer) clearInterval(n.timer);
        if (n.gain) {
          n.gain.gain.cancelScheduledValues(ctx.currentTime);
          n.gain.gain.setValueAtTime(n.gain.gain.value, ctx.currentTime);
          n.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
        }
        if (n.osc) n.osc.stop(ctx.currentTime + 0.5);
      } catch {}
    }
    musicNodes = [];
  }

  // --- Control de mute ---
  function setMuted(value) {
    muted = value;
    if (masterGain) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02);
    }
  }

  function toggleMute() {
    setMuted(!muted);
    return muted;
  }

  return {
    resume,
    sfx,
    startMusic,
    stopMusic,
    setMuted,
    toggleMute,
    isMuted: () => muted,
  };
}