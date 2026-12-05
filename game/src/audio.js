// Starlight Cartographer — synthesized sounds, WebAudio only.
// No audio files: every sound is a few oscillators shaped in code. The
// context is created lazily on the first player gesture, so loading the page
// (or screenshotting it headlessly) never needs audio permission.

export function createSoundBank() {
  let ctx = null;
  let thrustNodes = null;

  function ensureContext() {
    if (ctx) return ctx;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gainValue, when = 0, slideTo = null) {
    const audio = ensureContext();
    if (!audio) return;
    try {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, audio.currentTime + when);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + when + dur);
      gain.gain.setValueAtTime(0.0001, audio.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(gainValue, audio.currentTime + when + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + when + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(audio.currentTime + when);
      osc.stop(audio.currentTime + when + dur + 0.05);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    // Call from a real player gesture; harmless to call any time.
    unlock() {
      const audio = ensureContext();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    // Discovery chime: a rising two-note bell, the sound of a find landing.
    chime(rare) {
      tone(660, 0.35, 'sine', 0.16);
      tone(990, 0.5, 'sine', 0.14, 0.09);
      if (rare) tone(1320, 0.7, 'triangle', 0.12, 0.18);
    },
    // Scanner ping: a soft sonar blip that answers the scan key.
    ping() {
      tone(880, 0.28, 'sine', 0.1, 0, 440);
    },
    // Low thud when the hull takes a hit.
    thud() {
      tone(90, 0.22, 'triangle', 0.22, 0, 45);
    },
    // Heat warning warble.
    alarm() {
      tone(520, 0.16, 'square', 0.06);
      tone(520, 0.16, 'square', 0.06, 0.2);
    },
    // Win fanfare: a small ascending arpeggio.
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.14, i * 0.11));
    },
    // A low filtered-noise-free thrust hum while burning.
    thrustStart() {
      const audio = ensureContext();
      if (!audio || thrustNodes) return;
      try {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 55;
        gain.gain.value = 0.0001;
        gain.gain.exponentialRampToValueAtTime(0.05, audio.currentTime + 0.1);
        osc.connect(gain).connect(audio.destination);
        osc.start();
        thrustNodes = { osc, gain };
      } catch {
        thrustNodes = null;
      }
    },
    thrustStop() {
      if (!thrustNodes || !ctx) return;
      try {
        const { osc, gain } = thrustNodes;
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
        osc.stop(ctx.currentTime + 0.15);
      } catch {
        // ignore
      }
      thrustNodes = null;
    },
  };
}
