// 화면 이동과 각 화면의 동작
(function () {
  const { zones, animals, title } = window.ZOO;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const img = id => `images/${id}.webp?v=${window.ZOO.version}`;
  const byId = id => animals.find(a => a.id === id);
  const shuffle = arr => arr.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  // ---------- 아이가 지은 이름 (이 기기에만 저장) ----------
  const NAME_KEY = "sua-zoo-names";
  let names = {};
  try { names = JSON.parse(localStorage.getItem(NAME_KEY) || "{}") || {}; } catch (_) { names = {}; }
  const saveNames = () => { try { localStorage.setItem(NAME_KEY, JSON.stringify(names)); } catch (_) {} };
  const nameOf = a => names[a.id] || a.name;

  // ---------- 아이패드: 확대·더블탭·길게 누르기 막기 ----------
  ["gesturestart", "gesturechange", "gestureend"].forEach(t => document.addEventListener(t, e => e.preventDefault()));
  document.addEventListener("dblclick", e => e.preventDefault());
  document.addEventListener("contextmenu", e => e.preventDefault());
  // 더블탭 확대는 CSS의 touch-action: manipulation 으로 막는다 (빠른 연타가 씹히지 않게)
  document.addEventListener("touchmove", e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

  // ---------- 화면 이동 ----------
  let current = "start";
  let reader = null;
  function go(id) {
    if (reader) reader.stop();
    $$(".screen").forEach(s => s.classList.toggle("active", s.id === id));
    current = id;
    if (window.speechSynthesis) speechSynthesis.cancel();
  }
  $$("[data-go]").forEach(b => b.addEventListener("click", () => { Sound.fx("pop"); go(b.dataset.go); }));

  // ---------- 꾸미기 ----------
  function confetti() {
    const box = $("#confetti"), colors = ["#ff5d8f", "#ffd84d", "#6fd3ff", "#7ed957", "#b98cff", "#ff9f40"];
    for (let i = 0; i < 40; i++) {
      const p = document.createElement("i");
      p.style.left = Math.random() * 100 + "vw";
      p.style.background = pick(colors);
      p.style.animationDelay = Math.random() * 0.4 + "s";
      p.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(p);
      setTimeout(() => p.remove(), 2200);
    }
  }
  function wiggle(el) { el.classList.remove("wiggle"); void el.offsetWidth; el.classList.add("wiggle"); }

  // ---------- 시작 화면 ----------
  $("#start .title").innerHTML = [...title].map((c, i) => `<span style="animation-delay:${i * 0.12}s">${c}</span>`).join("");
  $("#start .parade").innerHTML = animals.map((a, i) => `<img src="${img(a.id)}" alt="" style="animation-delay:${i * 0.2}s">`).join("");
  $("#enter").addEventListener("click", () => {
    Sound.unlock();
    Sound.preload(animals.map(a => a.id));
    Sound.fx("yay");
    go("map");
    setTimeout(() => Sound.say(`${title}에 온 걸 환영해요!`), 400);
  });

  // ---------- 지도 ----------
  $("#map .map-title").textContent = title;
  function renderMap() {
    const grid = $("#map .map-grid");
    grid.innerHTML = zones.map(z => {
      const list = animals.filter(a => a.zone === z.id);
      return `<button class="zone-tile" data-zone="${z.id}" style="--c:${z.color};--d:${z.deep}">
        <div class="tile-animals">${list.map(a => `<img src="${img(a.id)}" alt="">`).join("")}</div>
        <span class="tile-name">${z.name}</span></button>`;
    }).join("") + `
      <button class="zone-tile special" data-special="quiz" style="--c:#c9b3ff;--d:#7b4fe0">
        <div class="tile-icon">❓</div><span class="tile-name">동물 찾기</span></button>
      <button class="zone-tile special" data-special="letters" style="--c:#ffc58a;--d:#f07b1a">
        <div class="tile-icon">가</div><span class="tile-name">글자 놀이터</span></button>
      <button class="zone-tile special" data-special="reader" style="--c:#8de6c5;--d:#1fa87a">
        <div class="tile-icon">📖</div><span class="tile-name">책 읽기</span></button>`;
    $$(".zone-tile", grid).forEach(t => t.addEventListener("click", () => {
      Sound.fx("pop");
      if (t.dataset.zone) openZone(t.dataset.zone);
      else if (t.dataset.special === "quiz") startQuiz();
      else if (t.dataset.special === "reader") openReader();
      else { go("letters"); Sound.say("글자 놀이터예요. 무엇을 할까요?"); }
    }));
  }
  renderMap();

  // ---------- 구역 ----------
  let zoneNow = null;
  function openZone(id) {
    zoneNow = zones.find(z => z.id === id);
    const sec = $("#zone");
    sec.style.setProperty("--c", zoneNow.color);
    sec.style.setProperty("--d", zoneNow.deep);
    $(".zone-title", sec).textContent = zoneNow.name;
    renderZone();
    go("zone");
    Sound.say(zoneNow.name);
  }
  function renderZone() {
    const list = animals.filter(a => a.zone === zoneNow.id);
    const box = $("#zone .zone-animals");
    box.innerHTML = list.map((a, i) => `
      <button class="animal" data-id="${a.id}" style="animation-delay:${i * 0.3}s">
        <img src="${img(a.id)}" alt="${nameOf(a)}">
        <span class="animal-name">${nameOf(a)}</span>
      </button>`).join("");
    $$(".animal", box).forEach(b => b.addEventListener("click", () => {
      const a = byId(b.dataset.id);
      wiggle(b);
      openCard(a, true);
    }));
  }

  // ---------- 동물 카드 ----------
  let cardAnimal = null;
  function cardSentence(a) {
    const n = nameOf(a);
    return names[a.id]
      ? `${Hangul.josa(n, "이에요", "예요")}. ${Hangul.josa(a.name, "이에요", "예요")}.`
      : `${Hangul.josa(n, "이에요", "예요")}.`;
  }
  async function openCard(a, withSound) {
    cardAnimal = a;
    const c = $("#card");
    $(".card-img", c).src = img(a.id);
    $(".card-name", c).textContent = nameOf(a);
    $(".card-kind", c).textContent = names[a.id] ? a.name : "";
    $(".card-desc", c).textContent = a.desc;
    c.classList.remove("hidden");
    if (window.speechSynthesis) speechSynthesis.cancel();
    const len = withSound ? await Sound.animal(a) : 0;
    setTimeout(() => { if (cardAnimal === a && !c.classList.contains("hidden")) Sound.say(cardSentence(a)); }, (len || 0) * 1000 + 250);
  }
  function closeCard() { $("#card").classList.add("hidden"); cardAnimal = null; if (window.speechSynthesis) speechSynthesis.cancel(); }
  $("#card").addEventListener("click", e => { if (e.target.id === "card") closeCard(); });
  $("#card .close-x").addEventListener("click", () => { Sound.fx("pop"); closeCard(); });
  $("#card .sound-btn").addEventListener("click", () => { wiggle($("#card .card-img")); Sound.animal(cardAnimal); });
  $("#card .read-btn").addEventListener("click", () => Sound.say(`${cardSentence(cardAnimal)} ${cardAnimal.desc}`));
  $("#card .name-btn").addEventListener("click", () => { const a = cardAnimal; closeCard(); openNamer(a); });

  // ---------- 이름 짓기 ----------
  let namerAnimal = null, namer = null, namerBack = "zone";
  function openNamer(a) {
    namerAnimal = a; namerBack = current;
    $("#namer .namer-img").src = img(a.id);
    namer = Composer($("#namer .namer-board"), { initial: nameOf(a), max: 4 });
    go("namer");
    Sound.say("글자 카드를 옮겨서 새 이름을 만들어요.");
  }
  function closeNamer() {
    go(namerBack);
    if (namerBack === "zone") renderZone();
  }
  $("#namer .namer-close").addEventListener("click", () => { Sound.fx("pop"); closeNamer(); });
  $("#namer .namer-read").addEventListener("click", () => namer && namer.readAll());
  $("#namer .save-name").addEventListener("click", () => {
    if (!namer.complete()) {
      Sound.fx("wrong"); namer.flashEmpty();
      Sound.say("빈 칸에 자음과 모음을 넣어 주세요.");
      return;
    }
    const n = namer.text();
    if (n === namerAnimal.name) delete names[namerAnimal.id]; else names[namerAnimal.id] = n;
    saveNames();
    Sound.fx("tada"); confetti();
    Sound.say(`이제 내 이름은 ${n}!`);
    const a = namerAnimal;
    setTimeout(() => { closeNamer(); openCard(a, false); }, 1600);
  });
  $("#namer .reset-name").addEventListener("click", () => {
    namer = Composer($("#namer .namer-board"), { initial: namerAnimal.name, max: 4 });
    Sound.fx("pop"); Sound.say(namerAnimal.name);
  });

  // ---------- 동물 찾기 퀴즈 ----------
  let score = 0, quizAnswer = null, quizLock = false;
  function renderStars() {
    $("#quiz .stars").innerHTML = Array.from({ length: 5 }, (_, i) => `<span class="${i < score ? "on" : ""}">★</span>`).join("");
  }
  function startQuiz() { score = 0; go("quiz"); nextQuiz(); }
  function quizPrompt() { return `${Hangul.josa(quizAnswer.name, "을", "를")} 찾아요!`; }
  function nextQuiz() {
    quizLock = false;
    renderStars();
    const prev = quizAnswer;
    quizAnswer = pick(animals.filter(a => a !== prev));
    const others = shuffle(animals.filter(a => a !== quizAnswer)).slice(0, 2);
    const opts = shuffle([quizAnswer, ...others]);
    $("#quiz .quiz-q").textContent = "🔊 " + quizPrompt();
    const box = $("#quiz .quiz-options");
    box.innerHTML = opts.map(a => `<button class="option" data-id="${a.id}"><img src="${img(a.id)}" alt=""></button>`).join("");
    $$(".option", box).forEach(b => b.addEventListener("click", () => answer(b)));
    setTimeout(() => Sound.say(quizPrompt()), 300);
  }
  $("#quiz .quiz-q").addEventListener("click", () => Sound.say(quizPrompt()));
  async function answer(b) {
    if (quizLock) return;
    const a = byId(b.dataset.id);
    if (a === quizAnswer) {
      quizLock = true;
      b.classList.add("right");
      score++; renderStars();
      Sound.fx("yay");
      const len = await Sound.animal(a);
      setTimeout(() => Sound.say(`맞았어요! ${Hangul.josa(a.name, "이에요", "예요")}.`), len * 1000 + 100);
      if (score >= 5) {
        setTimeout(() => { Sound.fx("tada"); confetti(); Sound.say("별을 다 모았어요! 최고예요!"); }, len * 1000 + 1800);
        setTimeout(() => { score = 0; nextQuiz(); }, len * 1000 + 5000);
      } else {
        setTimeout(nextQuiz, len * 1000 + 2200);
      }
    } else {
      Sound.fx("wrong");
      wiggle(b);
      Sound.say(`이건 ${Hangul.josa(a.name, "이에요", "예요")}. 다시 찾아볼까요?`);
    }
  }

  // ---------- 글자 놀이터 ----------
  let playMode = null, puzzleAnimal = null;
  $$("#letters .menu-card").forEach(b => b.addEventListener("click", () => { Sound.fx("pop"); startPlay(b.dataset.play); }));
  $("#play .next-btn").addEventListener("click", () => { Sound.fx("pop"); startPlay(playMode); });

  function startPlay(mode) {
    playMode = mode;
    const top = $("#play .play-top"), board = $("#play .play-board"), next = $("#play .next-btn");
    board.className = "play-board " + mode;
    go("play");
    if (mode === "free") {
      $("#play .play-title").textContent = "글자 합치기";
      next.classList.add("hidden");
      top.innerHTML = `<p class="play-hint">자음 카드와 모음 카드를 칸에 넣어 보세요</p>`;
      Composer(board, { count: 1, max: 4 });
      Sound.say("자음과 모음을 합쳐서 글자를 만들어요.");
      return;
    }
    // 퍼즐: 동물 하나를 골라 이름 맞추기
    const prev = puzzleAnimal;
    puzzleAnimal = pick(animals.filter(a => a !== prev && [...a.name].length <= 4));
    const a = puzzleAnimal;
    next.classList.add("hidden");
    top.innerHTML = `<button class="puzzle-pic"><img src="${img(a.id)}" alt=""></button>
      <p class="play-hint">이 동물의 이름을 만들어요</p>`;
    $(".puzzle-pic", top).addEventListener("click", e => { wiggle(e.currentTarget); Sound.animal(a); setTimeout(() => Sound.say(a.name), 900); });
    const solved = () => {
      Sound.fx("tada"); confetti();
      Sound.say(`잘했어요! ${Hangul.josa(a.name, "이에요", "예요")}.`);
      next.classList.remove("hidden");
    };
    if (mode === "syl") {
      $("#play .play-title").textContent = "이름 퍼즐";
      SyllablePuzzle(board, a.name, solved);
    } else {
      $("#play .play-title").textContent = "조각 퍼즐";
      // 필요한 자음·모음 + 헷갈리게 하는 카드 몇 장
      const parts = [...a.name].map(Hangul.decompose);
      const cons = new Set(), vow = new Set();
      parts.forEach(p => { cons.add(p.cho); if (p.jong) cons.add(p.jong); vow.add(p.jung); });
      shuffle(Hangul.BASIC_CONS.filter(c => !cons.has(c))).slice(0, 3).forEach(c => cons.add(c));
      shuffle(Hangul.BASIC_VOWEL.filter(v => !vow.has(v))).slice(0, 2).forEach(v => vow.add(v));
      let done = false;
      Composer(board, {
        count: parts.length, fixed: true,
        cons: shuffle([...cons]), vowels: shuffle([...vow]),
        onChange: (text, complete) => {
          if (!done && complete && text === a.name) { done = true; setTimeout(solved, 600); }
          else if (complete && text !== a.name) setTimeout(() => Sound.say(`${text}? 다시 해 볼까요?`), 700);
        }
      });
    }
    setTimeout(() => Sound.say(a.name), 300);
  }

  // ---------- 책 읽기 ----------
  function openReader() {
    if (!reader) {
      reader = Reader($("#reader .reader-board"), { count: 4, allowDoubleJong: false });
    }
    go("reader");
    Sound.say("모르는 글자를 눌러서 만들어 보세요.");
  }
  $("#reader .reader-read").addEventListener("click", () => reader && reader.readAll());
  $("#reader .reader-slow").addEventListener("click", () => reader && reader.readSlow());
  $("#reader .reader-back").addEventListener("click", () => reader && reader.backspace());
  $("#reader .reader-clear").addEventListener("click", () => reader && reader.clearAll());
})();
