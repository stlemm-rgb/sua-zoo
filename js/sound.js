// 소리: 동물 울음(합성음 또는 녹음 파일), 효과음, 글자 읽어주기
// 녹음으로 바꾸려면 sounds/<동물 id>.m4a (또는 .mp3)를 넣기만 하면 된다. 예: sounds/lion.m4a
window.Sound = (function () {
  let ctx = null, master = null;
  const recorded = {};   // id → AudioBuffer | false(없음)

  function unlock() {
    // 소리를 못 내는 기기에서도 화면은 계속 움직이게 전부 감싼다
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.9;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      // 아이패드는 첫 터치 안에서 소리를 한 번 내야 이후에도 소리가 난다
      const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
      s.buffer = b; s.connect(master); s.start(0);
    } catch (e) { ctx = null; }
    try {
      if (window.speechSynthesis) {
        const u = new SpeechSynthesisUtterance(" ");
        u.volume = 0; speechSynthesis.speak(u);
      }
    } catch (e) { /* 읽어주기 없음 */ }
  }

  // ---------- 녹음 파일 ----------
  async function loadRecorded(id) {
    if (id in recorded) return recorded[id];
    recorded[id] = false;
    for (const ext of ["m4a", "mp3", "wav"]) {
      try {
        const r = await fetch(`sounds/${id}.${ext}?v=${window.ZOO.version}`);
        if (!r.ok) continue;
        const data = await r.arrayBuffer();
        recorded[id] = await new Promise((ok, no) => ctx.decodeAudioData(data, ok, no));
        break;
      } catch (e) { /* 파일이 없거나 읽지 못함 → 합성음 사용 */ }
    }
    return recorded[id];
  }
  function preload(ids) { if (ctx) ids.forEach(loadRecorded); }

  function playBuffer(buf) {
    const s = ctx.createBufferSource();
    s.buffer = buf; s.connect(master); s.start();
    return buf.duration;
  }

  // ---------- 합성 도구 ----------
  const now = () => ctx.currentTime;
  function noiseBuffer(sec) {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * sec), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }
  function shaper(amount) {
    const ws = ctx.createWaveShaper(), n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; c[i] = Math.tanh(x * amount); }
    ws.curve = c; return ws;
  }
  function osc(type, f) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  function filt(type, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }

  // 낮은 으르렁 + 숨소리. base=기본 음높이, len=길이, wobble=떨림 빠르기
  function roarLike(base, len, wobble, bright) {
    const t = now();
    const o = osc("sawtooth", base), o2 = osc("sawtooth", base * 1.01);
    o.frequency.setValueAtTime(base * 0.8, t);
    o.frequency.linearRampToValueAtTime(base * 1.25, t + len * 0.3);
    o.frequency.linearRampToValueAtTime(base * 0.7, t + len);
    o2.frequency.setValueAtTime(base * 0.81, t);
    o2.frequency.linearRampToValueAtTime(base * 1.27, t + len * 0.3);
    o2.frequency.linearRampToValueAtTime(base * 0.69, t + len);
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(len + 0.2);
    const nf = filt("bandpass", bright * 0.8, 0.8), ng = ctx.createGain(); ng.gain.value = 0.5;
    const lp = filt("lowpass", bright, 1.5);
    lp.frequency.setValueAtTime(bright * 0.6, t);
    lp.frequency.linearRampToValueAtTime(bright * 1.4, t + len * 0.3);
    lp.frequency.linearRampToValueAtTime(bright * 0.5, t + len);
    const trem = ctx.createGain(), lfo = osc("sine", wobble), lfoG = ctx.createGain();
    lfoG.gain.value = 0.35; trem.gain.value = 0.65; lfo.connect(lfoG).connect(trem.gain);
    const g = ctx.createGain(); env(g, t, 0.08, 0.7, len * 0.5, len * 0.5);
    const ws = shaper(3);
    o.connect(ws); o2.connect(ws); n.connect(nf).connect(ng).connect(ws);
    ws.connect(lp).connect(trem).connect(g).connect(master);
    [o, o2, n, lfo].forEach(x => { x.start(t); x.stop(t + len + 0.2); });
    return len;
  }

  const VOICES = {
    roar:  () => roarLike(110, 1.6, 18, 900),
    growl: () => roarLike(150, 1.2, 28, 1300),
    bear:  () => roarLike(80, 1.1, 12, 600),

    meow() {
      const t = now(), len = 0.85;
      const o = osc("sawtooth", 500);
      o.frequency.setValueAtTime(480, t);
      o.frequency.linearRampToValueAtTime(820, t + 0.3);
      o.frequency.linearRampToValueAtTime(430, t + len);
      const f1 = filt("bandpass", 700, 4), f2 = filt("bandpass", 1800, 5);
      f1.frequency.setValueAtTime(500, t); f1.frequency.linearRampToValueAtTime(1100, t + 0.35); f1.frequency.linearRampToValueAtTime(600, t + len);
      f2.frequency.setValueAtTime(1500, t); f2.frequency.linearRampToValueAtTime(2400, t + 0.35); f2.frequency.linearRampToValueAtTime(1600, t + len);
      const g = ctx.createGain(); env(g, t, 0.06, 0.9, 0.35, 0.45);
      const mix = ctx.createGain(); mix.gain.value = 1.4;
      o.connect(f1).connect(mix); o.connect(f2).connect(mix); mix.connect(g).connect(master);
      o.start(t); o.stop(t + len + 0.1);
      return len;
    },

    trumpet() {
      const t = now(), len = 1.3;
      const o = osc("sawtooth", 300), o2 = osc("square", 302);
      [o, o2].forEach(x => {
        x.frequency.setValueAtTime(260, t);
        x.frequency.exponentialRampToValueAtTime(560, t + 0.25);
        x.frequency.setValueAtTime(560, t + 0.9);
        x.frequency.exponentialRampToValueAtTime(420, t + len);
      });
      const vib = osc("sine", 7), vg = ctx.createGain(); vg.gain.value = 14;
      vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
      const bp = filt("bandpass", 1300, 1.2), hp = filt("highpass", 300);
      const g = ctx.createGain(); env(g, t, 0.12, 0.6, 0.75, 0.4);
      const ws = shaper(2);
      o.connect(ws); o2.connect(ws); ws.connect(bp).connect(hp).connect(g).connect(master);
      [o, o2, vib].forEach(x => { x.start(t); x.stop(t + len + 0.1); });
      return len;
    },

    honk() {
      const t0 = now();
      for (let i = 0; i < 2; i++) {
        const t = t0 + i * 0.32;
        const o = osc("square", 420);
        o.frequency.setValueAtTime(440, t); o.frequency.linearRampToValueAtTime(360, t + 0.22);
        const bp = filt("bandpass", 1100, 2.5);
        const g = ctx.createGain(); env(g, t, 0.02, 0.6, 0.12, 0.1);
        o.connect(bp).connect(g).connect(master);
        o.start(t); o.stop(t + 0.3);
      }
      return 0.7;
    }
  };

  // ---------- 효과음 ----------
  function tone(f, start, len, type = "sine", vol = 0.35) {
    const t = now() + start, o = osc(type, f), g = ctx.createGain();
    env(g, t, 0.01, vol, len * 0.4, len * 0.6);
    o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.05);
  }
  const FX = {
    pop()   { tone(660, 0, 0.12); tone(990, 0.05, 0.1); },
    snap()  { tone(520, 0, 0.08, "triangle"); tone(780, 0.06, 0.12, "triangle"); },
    erase() {
      const t = now(), n = ctx.createBufferSource();
      n.buffer = noiseBuffer(0.14);
      const bp = filt("bandpass", 1400, 1.2), g = ctx.createGain();
      env(g, t, 0.015, 0.32, 0.04, 0.08);
      n.connect(bp).connect(g).connect(master);
      n.start(t); n.stop(t + 0.15);
      tone(520, 0, 0.08, "sine", 0.16);
    },
    wrong() { tone(220, 0, 0.18, "triangle", 0.25); tone(180, 0.15, 0.22, "triangle", 0.25); },
    yay()   { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.25, "triangle", 0.3)); },
    tada()  { [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, "square", 0.12)); }
  };

  async function animal(a) {
    if (!ctx || !a) return 0;
    try {
      const buf = await loadRecorded(a.id);
      if (buf) return playBuffer(buf);
      return (VOICES[a.voice] || VOICES.roar)();
    } catch (e) { return 0; }
  }
  function fx(name) { try { if (ctx && FX[name]) FX[name](); } catch (e) {} }

  // ---------- 글자 읽어주기 (기기에 들어 있는 한국어 음성) ----------
  let koVoice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang));
    koVoice = vs.find(v => /yuna|유나|sora|premium|enhanced/i.test(v.name)) || vs[0] || null;
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }

  function say(text, opts = {}) {
    if (!window.speechSynthesis || !text) return;
    try {
      if (!opts.queue) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ko-KR"; if (koVoice) u.voice = koVoice;
      u.rate = opts.rate || 0.85; u.pitch = 1.15;
      speechSynthesis.speak(u);
    } catch (e) { /* 읽어주기 없음 */ }
  }

  return { unlock, preload, animal, fx, say, get ready() { return !!ctx; } };
})();
