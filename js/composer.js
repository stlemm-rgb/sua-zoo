// 글자 카드 끌어다 놓기 부품
//  - Drag.attach : 손가락으로 끌기 / 톡 누르기 처리 (아이패드 터치와 마우스 모두)
//  - Composer    : 자음·모음 카드를 칸에 넣어 글자를 만드는 판 (이름 짓기, 글자 합치기, 조각 퍼즐)
//  - SyllablePuzzle : 글자(사, 자) 카드를 순서대로 놓는 쉬운 퍼즐
window.Drag = {
  attach(el, { target, onTap, onDrop, onDropNowhere, onDragStart, onDragEnd }) {
    el.addEventListener("pointerdown", e => {
      if (e.button > 0 || Drag.active) return;
      e.preventDefault();
      Drag.active = true;
      const id = e.pointerId, sx = e.clientX, sy = e.clientY, r = el.getBoundingClientRect();
      let ghost = null, over = null;
      const move = ev => {
        if (ev.pointerId !== id) return;
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) {
          ghost = el.cloneNode(true);
          ghost.classList.add("ghost");
          ghost.style.width = r.width + "px"; ghost.style.height = r.height + "px";
          document.body.appendChild(ghost);
          el.classList.add("dragging");
          onDragStart && onDragStart();
        }
        if (!ghost) return;
        ghost.style.transform = `translate(${ev.clientX - r.width / 2}px, ${ev.clientY - r.height / 2}px) scale(1.15)`;
        const hit = document.elementFromPoint(ev.clientX, ev.clientY);
        const z = hit && hit.closest(target);
        if (z !== over) { over && over.classList.remove("over"); over = z; over && over.classList.add("over"); }
      };
      const end = ev => {
        if (ev.pointerId !== id) return;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
        Drag.active = false;
        if (ghost) {
          ghost.remove(); el.classList.remove("dragging");
          onDragEnd && onDragEnd();
          if (over) { over.classList.remove("over"); onDrop && onDrop(over); }
          else onDropNowhere && onDropNowhere();
        } else if (ev.type === "pointerup") onTap && onTap();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
    });
  }
};

window.Composer = function (host, opts = {}) {
  const H = Hangul;
  const max = opts.max || 4;
  let slots = [];
  let selected = null;            // 톡 눌러 고른 카드 글자
  let dragging = null;            // 손으로 끌고 있는 카드 글자
  let showMore = false;

  function fromText(text) {
    return [...(text || "")].map(ch => {
      const d = H.decompose(ch);
      return d ? { cho: d.cho, jung: d.jung, jong: d.jong } : { cho: "", jung: "", jong: "" };
    });
  }
  slots = opts.initial ? fromText(opts.initial) : Array.from({ length: opts.count || 1 }, () => ({ cho: "", jung: "", jong: "" }));
  if (!slots.length) slots = [{ cho: "", jung: "", jong: "" }];

  host.innerHTML = `
    <div class="composer">
      <div class="slots-row"><div class="slots"></div>
        ${opts.fixed ? "" : `<div class="slot-btns">
          <button class="round-btn add" aria-label="칸 더하기">＋</button>
          <button class="round-btn del" aria-label="칸 빼기">－</button></div>`}
      </div>
      <div class="tray"></div>
    </div>`;
  const slotsEl = host.querySelector(".slots"), trayEl = host.querySelector(".tray");

  const syllable = s => (s.cho && s.jung) ? H.compose(s.cho, s.jung, s.jong) : null;
  const preview = s => syllable(s) || s.cho || s.jung || "";

  function renderSlots() {
    slotsEl.innerHTML = "";
    slots.forEach((s, i) => {
      const done = !!syllable(s);
      const el = document.createElement("div");
      el.className = "slot" + (done ? " done" : "");
      el.innerHTML = `
        <div class="big ${preview(s) ? "" : "empty"}">${preview(s) || "?"}</div>
        <div class="parts${H.isUnderVowel(s.jung) ? " under" : ""}">
          <div class="zone cons ${s.cho ? "filled" : ""}" data-i="${i}" data-part="cho"><span>${s.cho || "자음"}</span></div>
          <div class="zone vowel ${s.jung ? "filled" : ""}" data-i="${i}" data-part="jung"><span>${s.jung || "모음"}</span></div>
          <div class="zone cons jong ${s.jong ? "filled" : ""}" data-i="${i}" data-part="jong"><span>${s.jong || "받침"}</span></div>
        </div>`;
      slotsEl.appendChild(el);
    });
    slotsEl.querySelectorAll(".zone").forEach(z => {
      const i = +z.dataset.i, part = z.dataset.part;
      const val = slots[i][part];
      const tapZone = () => {
        if (selected) { place(selected, i, part); return; }
        if (val) { slots[i][part] = ""; Sound.fx("pop"); changed(); }
      };
      if (val) {
        Drag.attach(z, {
          target: ".composer .zone",
          onTap: tapZone,
          onDrop: t => { if (t !== z) place(val, +t.dataset.i, t.dataset.part, { i, part }); },
          onDropNowhere: () => { slots[i][part] = ""; Sound.fx("pop"); changed(); }
        });
      } else {
        z.addEventListener("click", tapZone);
      }
    });
    markTargets();
  }

  function cardsHTML(list, kind) {
    return list.map(j => `<button class="card ${kind}" data-j="${j}">${j}</button>`).join("");
  }
  function renderTray() {
    const cons = opts.cons || H.BASIC_CONS, vowels = opts.vowels || H.BASIC_VOWEL;
    const allowMore = !opts.cons && !opts.vowels;
    trayEl.innerHTML = `
      <div class="tray-row">${cardsHTML(cons, "cons")}${showMore ? cardsHTML(H.MORE_CONS, "cons") : ""}</div>
      <div class="tray-row">${cardsHTML(vowels, "vowel")}${showMore ? cardsHTML(H.MORE_VOWEL, "vowel") : ""}
        ${allowMore ? `<button class="more-btn">${showMore ? "줄이기" : "더 보기"}</button>` : ""}</div>`;
    trayEl.querySelectorAll(".card").forEach(c => {
      const j = c.dataset.j;
      Drag.attach(c, {
        target: ".composer .zone",
        onTap: () => {
          selected = selected === j ? null : j;
          trayEl.querySelectorAll(".card").forEach(x => x.classList.toggle("selected", x.dataset.j === selected));
          if (selected) Sound.say(H.jamoSound(j) || "");
          markTargets();
        },
        onDragStart: () => { dragging = j; markTargets(); },
        onDragEnd: () => { dragging = null; markTargets(); },
        onDrop: t => place(j, +t.dataset.i, t.dataset.part)
      });
    });
    const mb = trayEl.querySelector(".more-btn");
    if (mb) mb.addEventListener("click", () => { showMore = !showMore; renderTray(); });
  }

  // 고른 카드가 들어갈 수 있는 칸을 반짝이게 + 아래 모음(ㅗㅛㅜㅠㅡ)이면 모음 칸을 아래로 미리 배치
  function markTargets() {
    slotsEl.querySelectorAll(".zone").forEach(z => {
      const p = z.dataset.part;
      const ok = selected && (p === "jung" ? H.isVowel(selected) : (p === "jong" ? H.canJong(selected) : H.isCons(selected)));
      z.classList.toggle("target", !!ok);
    });
    const previewUnder = H.isUnderVowel(dragging || selected);
    slots.forEach((s, i) => {
      const p = slotsEl.children[i] && slotsEl.children[i].querySelector(".parts");
      if (p) p.classList.toggle("under", H.isUnderVowel(s.jung) || (previewUnder && !s.jung));
    });
  }

  function shake(i, part) {
    const z = slotsEl.querySelector(`.zone[data-i="${i}"][data-part="${part}"]`);
    if (z) { z.classList.remove("shake"); void z.offsetWidth; z.classList.add("shake"); }
  }

  function place(j, i, part, from) {
    const ok = part === "jung" ? H.isVowel(j) : (part === "jong" ? H.canJong(j) : H.isCons(j));
    if (!ok) { Sound.fx("wrong"); shake(i, part); return; }
    if (from) slots[from.i][from.part] = "";
    slots[i][part] = j;
    selected = null;
    trayEl.querySelectorAll(".card.selected").forEach(x => x.classList.remove("selected"));
    const syl = syllable(slots[i]);
    if (syl) { Sound.fx("snap"); Sound.say(syl); }
    else { Sound.fx("pop"); Sound.say(H.jamoSound(j) || ""); }
    changed(i);
  }

  function changed(popIndex) {
    renderSlots();
    if (popIndex != null) {
      const s = slotsEl.children[popIndex];
      if (s && s.classList.contains("done")) s.querySelector(".big").classList.add("pop");
    }
    opts.onChange && opts.onChange(api.text(), api.complete());
  }

  if (!opts.fixed) {
    host.querySelector(".add").addEventListener("click", () => {
      if (slots.length >= max) { Sound.fx("wrong"); return; }
      slots.push({ cho: "", jung: "", jong: "" }); Sound.fx("pop"); changed();
    });
    host.querySelector(".del").addEventListener("click", () => {
      if (slots.length <= 1) { Sound.fx("wrong"); return; }
      slots.pop(); Sound.fx("pop"); changed();
    });
  }

  const api = {
    text: () => slots.map(s => syllable(s) || "").join(""),
    complete: () => slots.every(s => !!syllable(s)),
    flashEmpty() {
      slots.forEach((s, i) => { if (!s.cho) shake(i, "cho"); if (!s.jung) shake(i, "jung"); });
    },
    readAll() { const t = api.text(); if (t) Sound.say(t); }
  };
  renderSlots(); renderTray();
  return api;
};

// 쉬운 퍼즐: 동물 이름 글자 카드를 순서대로 놓기
window.SyllablePuzzle = function (host, word, onSolved) {
  const target = [...word];
  const extraPool = "가나다라마바사아자차카타파하고노도로모보소오조호".split("").filter(c => !target.includes(c));
  const extra = extraPool[Math.floor(Math.random() * extraPool.length)];
  const cards = [...target, extra].sort(() => Math.random() - 0.5);
  const filled = target.map(() => false);

  host.innerHTML = `
    <div class="spuzzle">
      <div class="sp-slots">${target.map((_, i) => `<div class="sp-slot" data-i="${i}"></div>`).join("")}</div>
      <div class="sp-cards">${cards.map((c, k) => `<button class="card syl" data-c="${c}" data-k="${k}">${c}</button>`).join("")}</div>
    </div>`;

  function put(card, i) {
    const c = card.dataset.c;
    if (filled[i] || target[i] !== c) {
      Sound.fx("wrong");
      card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
      return;
    }
    filled[i] = true;
    const slot = host.querySelector(`.sp-slot[data-i="${i}"]`);
    slot.textContent = c; slot.classList.add("done", "pop");
    card.classList.add("used");
    Sound.fx("snap"); Sound.say(c);
    if (filled.every(Boolean)) setTimeout(onSolved, 500);
  }

  host.querySelectorAll(".card.syl").forEach(card => {
    Drag.attach(card, {
      target: ".sp-slot",
      onTap: () => {
        if (card.classList.contains("used")) return;
        const i = filled.indexOf(false);
        if (i >= 0) put(card, i);
      },
      onDrop: slot => { if (!card.classList.contains("used")) put(card, +slot.dataset.i); }
    });
  });
};
