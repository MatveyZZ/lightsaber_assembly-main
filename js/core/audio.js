'use strict';
/* Synthesised ambient music, interface clicks and the lightsaber hum. No audio files required. */
(function () {
  const SW = window.SW;

  const audio = SW.audio = {
    settings: { music: 70, sound: 70, ambient: 70, lastMusic: 70, lastSound: 70, lastAmbient: 70 },
    onChange: null,
    ctx: null,
    musicGain: null,
    soundGain: null,
    ambientGain: null,
    /* Этап 9: музыкальные темы экранов (меню, мастерская, планета, бой). */
    currentTheme: 'menu',
    /* hum() is the control function; humOsc/humGain hold the running nodes. */
    humOsc: null,
    humGain: null,
    humWanted: false,
    melodyTimer: null,
    nextBeat: 0,
    melodyBeat: 0
  };

  /* Темы фоновой музыки: одна сетка битов, разные мелодии и темп.
     Переключение темы происходит на следующей доле — переход плавный. */
  const THEMES = {
    menu: {
      tune: [76, null, 79, 83, 81, null, 79, 76, 74, null, 76, 79, 78, null, 74, null, 72, null, 76, 79, 83, null, 81, 79, 74, null, 78, 81, 79, 78, 76, null],
      chords: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]],
      bpm: 72
    },
    workshop: {
      tune: [69, null, 72, 76, 74, 72, null, 69, 67, null, 69, 72, 71, null, 67, null, 64, null, 67, 71, 74, null, 72, 71, 67, null, 71, 74, 72, 71, 69, null],
      chords: [[45, 52, 57, 60], [43, 50, 55, 59], [40, 47, 52, 55], [41, 48, 53, 57]],
      bpm: 84
    },
    planet: {
      tune: [74, null, null, 71, 69, null, 71, null, 74, null, null, 76, 74, null, null, null, 69, null, 71, null, 74, null, 71, null, 67, null, null, 69, 71, null, null, null],
      chords: [[42, 49, 54, 57], [40, 47, 52, 55], [38, 45, 50, 53], [43, 50, 55, 59]],
      bpm: 60
    },
    battle: {
      tune: [64, 64, null, 67, 64, null, 71, 69, 67, null, 64, 62, 64, null, 67, null, 69, 69, null, 72, 69, null, 76, 74, 72, null, 69, 67, 69, null, 64, null],
      chords: [[40, 47, 52, 55], [40, 47, 52, 56], [38, 45, 50, 53], [39, 46, 51, 54]],
      bpm: 108
    }
  };

  audio.THEMES = THEMES;

  /* Переключение темы музыки; неизвестные имена игнорируются. */
  audio.theme = function (name) {
    if (THEMES[name]) audio.currentTheme = name;
  };

  audio.load = function (settings) {
    audio.settings = Object.assign({ music: 70, sound: 70, ambient: 70, lastMusic: 70, lastSound: 70, lastAmbient: 70 }, settings || {});
  };

  audio.init = function () {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      if (audio.humWanted) startHum();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio.ctx = new Ctx();
      audio.musicGain = audio.ctx.createGain();
      audio.musicGain.connect(audio.ctx.destination);
      /* Отдельная шина атмосферы: громкость фоновой музыки отдельно от прочей музыки. */
      audio.ambientGain = audio.ctx.createGain();
      audio.ambientGain.connect(audio.musicGain);
      audio.soundGain = audio.ctx.createGain();
      audio.soundGain.connect(audio.ctx.destination);
      startMelody();
      audio.apply();
      if (audio.humWanted) startHum();
    } catch (e) { /* audio is optional */ }
  };

  function note(midi, time, length, level) {
    const ctx = audio.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(gain);
    gain.connect(audio.ambientGain || audio.musicGain);
    osc.start(time);
    osc.stop(time + length + 0.05);
    osc.onended = function () {
      try { osc.disconnect(); gain.disconnect(); } catch (e) { /* ignore */ }
    };
  }

  function startMelody() {
    audio.nextBeat = audio.ctx.currentTime + 0.1;
    function schedule() {
      if (!audio.ctx) return;
      /* Тема читается на каждой доле: переключение меню→бой плавное, без щелчков. */
      const theme = THEMES[audio.currentTheme] || THEMES.menu;
      while (audio.nextBeat < audio.ctx.currentTime + 0.25) {
        const i = audio.melodyBeat % 32;
        const chord = theme.chords[Math.floor(i / 8)];
        if (theme.tune[i] !== null) note(theme.tune[i], audio.nextBeat, 1.8, 0.18);
        if (i % 2 === 0) note(chord[(i / 2) % 4], audio.nextBeat, 2.4, 0.12);
        audio.nextBeat += 60 / theme.bpm / 2;
        audio.melodyBeat++;
      }
    }
    schedule();
    if (audio.melodyTimer) clearInterval(audio.melodyTimer);
    audio.melodyTimer = setInterval(schedule, 100);
  }

  audio.apply = function () {
    if (!audio.ctx) return;
    const now = audio.ctx.currentTime;
    audio.musicGain.gain.setValueAtTime(audio.settings.music / 100 * 0.2, now);
    audio.soundGain.gain.setValueAtTime(audio.settings.sound / 100 * 0.2, now);
    if (audio.ambientGain) {
      audio.ambientGain.gain.setValueAtTime((audio.settings.ambient == null ? 70 : audio.settings.ambient) / 100, now);
    }
  };

  audio.click = function () {
    if (!audio.ctx || !audio.settings.sound) return;
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(700, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(350, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(audio.soundGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  };

  /* ---------- Combat sounds ----------
     Synthesised on the fly: no audio assets, no extra requests. All of them
     respect the sound volume and the mute toggle. */

  let lastCombatSound = 0;

  function combatReady(now) {
    return !!(audio.ctx && audio.settings.sound && audio.soundGain);
  }

  /* Short noise-ish burst built from a fast frequency sweep. */
  function burst(opts) {
    if (!audio.ctx || !audio.settings.sound) return;
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = opts.type || 'triangle';
    osc.frequency.setValueAtTime(opts.from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.to), now + opts.dur);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(opts.level, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.dur);
    osc.connect(gain);
    gain.connect(audio.soundGain);
    osc.start(now);
    osc.stop(now + opts.dur + 0.02);
    osc.onended = function () {
      try { osc.disconnect(); gain.disconnect(); } catch (e) { /* ignore */ }
    };
  }

  function throttled(ms) {
    const now = Date.now();
    if (now - lastCombatSound < ms) return false;
    lastCombatSound = now;
    return true;
  }

  audio.swing = function (intensity) {
    if (!combatReady()) return;
    const power = Math.max(0.3, Math.min(1.6, Number(intensity) || 1));
    burst({ from: 260 * power, to: 90, dur: 0.13, level: 0.07 * power, type: 'sawtooth' });
  };

  audio.clash = function (kind) {
    if (!combatReady() || !throttled(38)) return;
    const map = {
      touch: { from: 900, to: 520, dur: 0.07, level: 0.07 },
      normal: { from: 1200, to: 420, dur: 0.11, level: 0.13 },
      heavy: { from: 1600, to: 300, dur: 0.16, level: 0.18 },
      strong: { from: 1900, to: 180, dur: 0.22, level: 0.22 }
    };
    const cfg = map[kind] || map.normal;
    burst({ from: cfg.from, to: cfg.to, dur: cfg.dur, level: cfg.level, type: 'square' });
    burst({ from: cfg.from * 0.5, to: cfg.to * 0.7, dur: cfg.dur * 1.4, level: cfg.level * 0.5, type: 'triangle' });
  };

  audio.hit = function (kind) {
    if (!combatReady() || !throttled(45)) return;
    if (kind === 'crit') burst({ from: 420, to: 110, dur: 0.2, level: 0.2, type: 'square' });
    else if (kind === 'player') burst({ from: 200, to: 70, dur: 0.24, level: 0.18, type: 'sawtooth' });
    else burst({ from: 320, to: 120, dur: 0.14, level: 0.13, type: 'triangle' });
  };

  audio.parry = function () {
    if (!combatReady()) return;
    burst({ from: 1800, to: 900, dur: 0.12, level: 0.16, type: 'square' });
    burst({ from: 2600, to: 1400, dur: 0.18, level: 0.09, type: 'sine' });
  };

  audio.ability = function () {
    if (!combatReady()) return;
    burst({ from: 300, to: 900, dur: 0.22, level: 0.1, type: 'sine' });
  };

  audio.victory = function () {
    if (!combatReady()) return;
    [523, 659, 784, 1046].forEach(function (freq, i) {
      setTimeout(function () {
        if (!audio.ctx || !audio.settings.sound) return;
        const t = audio.ctx.currentTime;
        const osc = audio.ctx.createOscillator();
        const gain = audio.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.12, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        osc.connect(gain);
        gain.connect(audio.soundGain);
        osc.start(t);
        osc.stop(t + 0.55);
        osc.onended = function () { try { osc.disconnect(); gain.disconnect(); } catch (e) { /* ignore */ } };
      }, i * 110);
    });
  };

  audio.defeat = function () {
    if (!combatReady()) return;
    burst({ from: 220, to: 55, dur: 0.7, level: 0.14, type: 'sawtooth' });
  };

  /* ---------- Lightsaber hum ---------- */

  /* Stops the running hum. Safe to call at any time, including before init. */
  function stopHum() {
    const osc = audio.humOsc;
    const gain = audio.humGain;
    audio.humOsc = null;
    audio.humGain = null;
    if (!osc) return;
    try { osc.onended = null; } catch (e) { /* ignore */ }
    try { osc.stop(); } catch (e) { /* already stopped */ }
    try { osc.disconnect(); } catch (e) { /* ignore */ }
    try { if (gain) gain.disconnect(); } catch (e) { /* ignore */ }
  }

  /* Starts the hum. Repeated calls keep the single existing oscillator. */
  function startHum() {
    if (audio.humOsc) return;
    if (!audio.ctx || !audio.soundGain) return;
    try {
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 95;
      gain.gain.value = 0.14;
      osc.connect(gain);
      gain.connect(audio.soundGain);
      osc.onended = function () {
        if (audio.humOsc === osc) {
          audio.humOsc = null;
          audio.humGain = null;
        }
      };
      osc.start();
      audio.humOsc = osc;
      audio.humGain = gain;
    } catch (e) {
      audio.humOsc = null;
      audio.humGain = null;
    }
  }

  /* Public control: audio.hum(true) / audio.hum(false). Never reassigned. */
  audio.hum = function (on) {
    const want = !!on;
    audio.humWanted = want;
    if (!want) {
      stopHum();
      return;
    }
    startHum();
  };

  audio.humActive = function () {
    return !!audio.humOsc;
  };

  audio.setVolume = function (key, value) {
    if (key !== 'music' && key !== 'sound' && key !== 'ambient') return audio.settings[key];
    const v = Math.round(Math.max(0, Math.min(100, Number(value) || 0)));
    audio.settings[key] = v;
    if (v > 0) {
      if (key === 'music') audio.settings.lastMusic = v;
      else if (key === 'sound') audio.settings.lastSound = v;
      else audio.settings.lastAmbient = v;
    }
    audio.apply();
    if (typeof audio.onChange === 'function') audio.onChange(audio.settings);
    return v;
  };

  audio.toggleMute = function (key) {
    const current = audio.settings[key];
    const lastKey = key === 'music' ? 'lastMusic' : key === 'sound' ? 'lastSound' : 'lastAmbient';
    const last = audio.settings[lastKey] || 70;
    return audio.setVolume(key, current ? 0 : last);
  };

  audio.suspend = function () {
    if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend();
  };

  audio.resume = function () {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  };
})();
