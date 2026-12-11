'use strict';
/* Synthesised ambient music, interface clicks and the lightsaber hum. No audio files required. */
(function () {
  const SW = window.SW;

  const audio = SW.audio = {
    settings: { music: 70, sound: 70, lastMusic: 70, lastSound: 70 },
    onChange: null,
    ctx: null,
    musicGain: null,
    soundGain: null,
    /* hum() is the control function; humOsc/humGain hold the running nodes. */
    humOsc: null,
    humGain: null,
    humWanted: false,
    melodyTimer: null,
    nextBeat: 0,
    melodyBeat: 0
  };

  audio.load = function (settings) {
    audio.settings = Object.assign({ music: 70, sound: 70, lastMusic: 70, lastSound: 70 }, settings || {});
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
    gain.connect(audio.musicGain);
    osc.start(time);
    osc.stop(time + length + 0.05);
    osc.onended = function () {
      try { osc.disconnect(); gain.disconnect(); } catch (e) { /* ignore */ }
    };
  }

  function startMelody() {
    const tune = [76, null, 79, 83, 81, null, 79, 76, 74, null, 76, 79, 78, null, 74, null, 72, null, 76, 79, 83, null, 81, 79, 74, null, 78, 81, 79, 78, 76, null];
    const chords = [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]];
    audio.nextBeat = audio.ctx.currentTime + 0.1;
    function schedule() {
      if (!audio.ctx) return;
      while (audio.nextBeat < audio.ctx.currentTime + 0.25) {
        const i = audio.melodyBeat % 32;
        const chord = chords[Math.floor(i / 8)];
        if (tune[i] !== null) note(tune[i], audio.nextBeat, 1.8, 0.18);
        if (i % 2 === 0) note(chord[(i / 2) % 4], audio.nextBeat, 2.4, 0.12);
        audio.nextBeat += 60 / 72 / 2;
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
    if (key !== 'music' && key !== 'sound') return audio.settings[key];
    const v = Math.round(Math.max(0, Math.min(100, Number(value) || 0)));
    audio.settings[key] = v;
    if (v > 0) audio.settings[key === 'music' ? 'lastMusic' : 'lastSound'] = v;
    audio.apply();
    if (typeof audio.onChange === 'function') audio.onChange(audio.settings);
    return v;
  };

  audio.toggleMute = function (key) {
    const current = audio.settings[key];
    const last = audio.settings[key === 'music' ? 'lastMusic' : 'lastSound'] || 70;
    return audio.setVolume(key, current ? 0 : last);
  };

  audio.suspend = function () {
    if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend();
  };

  audio.resume = function () {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  };
})();
