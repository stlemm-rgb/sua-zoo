// 책 읽기 전용 글자 판
// - 카드를 톡 누르기만 하면 지금 칸에 자음 → 모음 → 받침 순서로 바로 들어간다.
// - 받침 뒤에 모음을 누르면 받침이 다음 칸 첫소리로 자연스럽게 옮겨 간다(2~4글자 단어 만들기).
// - 끌어서 원하는 칸에 직접 놓을 수도 있다.
// - 겹받침(ㄺ, ㅄ 등)은 지금은 꺼 두고, 나중에 allowDoubleJong: true 로 켤 수 있다.
window.Reader = function (host, opts = {}) {
  const H = Hangul;
  const count = opts.count || 4;
  const allowDoubleJong = !!opts.allowDoubleJong; // 나중에 겹받침을 켜려면 true
  const MAIN_VOWELS = ["ㅏ", "ㅑ", "ㅓ", "ㅕ", "ㅗ", "ㅛ", "ㅜ", "ㅠ", "ㅡ", "ㅣ", "ㅐ", "ㅔ"];
  const EXTRA_VOWELS = ["ㅒ", "ㅖ", "ㅘ", "ㅙ", "ㅚ", "ㅝ", "ㅞ", "ㅟ", "ㅢ"];

  let slots = Array.from({ length: count }, () => ({ cho: "", jung: "", jong: "" }));
  let active = 0;
  let dragging = null;
  let showMoreVowels = false;
  let timers = [];

  host.innerHTML = `
    <div class="reader">
      <div class="reader-slots"></div>
      <div class="tray reader-tray"></div>
    </div>`;
  const slotsEl = host.querySelector(".reader-slots");
  const trayEl = host.querySelector(".reader-tray");

  const isEmpty = s => !s.cho && !s.jung && !s.jong;
  const syllable = s => (s.cho && s.jung) ? H.compose(s.cho, s.jung, s.jong) : null;
  const preview = s => syllable(s) || s.cho || s.jung || "";

  function stopReading() {
    timers.forEach(clearTimeout);
    timers = [];
    slotsEl.querySelectorAll(".slot.speaking").forEach(el => el.classList.remove("speaking"));
  }

  function shakeSlot(i, part) {
    const target = part
      ? slotsEl.querySelector(`.zone[data-i="${i}"][data-part="${part}"]`)
      : slotsEl.children[i];
    if (target) { target.classList.remove("shake"); void target.offsetWidth; target.classList.add("shake"); }
  }

  function popSlot(i) {
    const s = slotsEl.children[i];
    const big = s && s.querySelector(".big");
    if (big && s.classList.contains("done")) {
      big.classList.remove("pop"); void big.offsetWidth; big.classList.add("pop");
    }
  }

  function nextEmptyFrom(start) {
    for (let i = start; i < count; i++) {
      if (isEmpty(slots[i])) return i;
    }
    return -1;
  }

  function renderSlots(popIndex) {
    slotsEl.innerHTML = "";
    slots.forEach((s, i) => {
      const done = !!syllable(s);
      const el = document.createElement("div");
      el.className = "slot reader-slot" + (done ? " done" : "") + (i === active ? " active" : "");
      el.dataset.i = i;
      el.innerHTML = `
        <button type="button" class="big ${preview(s) ? "" : "empty"}" aria-label="${done ? syllable(s) + " 다시 듣기" : (i + 1) + "번 칸"}">${preview(s) || (i + 1)}</button>
        <div class="parts${H.isUnderVowel(s.jung) ? " under" : ""}">
          <div class="zone cons ${s.cho ? "filled" : ""}" data-i="${i}" data-part="cho"><span>${s.cho || "자음"}</span></div>
          <div class="zone vowel ${s.jung ? "filled" : ""}" data-i="${i}" data-part="jung"><span>${s.jung || "모음"}</span></div>
          <div class="zone cons jong ${s.jong ? "filled" : ""}" data-i="${i}" data-part="jong"><span>${s.jong || "받침"}</span></div>
        </div>`;
      slotsEl.appendChild(el);

      el.querySelector(".big").addEventListener("click", () => {
        stopReading();
        active = i;
        const syl = syllable(slots[i]);
        renderSlots();
        if (syl) {
          Sound.fx("pop");
          Sound.say(syl);
          const card = slotsEl.children[i];
          if (card) {
            card.classList.add("speaking");
            popSlot(i);
            timers.push(setTimeout(() => card.classList.remove("speaking"), 700));
          }
        } else {
          Sound.fx("pop");
        }
      });
    });

    slotsEl.querySelectorAll(".zone").forEach(z => {
      const i = +z.dataset.i, part = z.dataset.part;
      const val = slots[i][part];
      const tapZone = () => {
        stopReading();
        active = i;
        if (val) {
          slots[i][part] = "";
          Sound.fx("pop");
          renderSlots();
        } else {
          renderSlots();
        }
      };
      if (val) {
        Drag.attach(z, {
          target: ".reader .zone",
          onTap: tapZone,
          onDrop: t => { if (t !== z) place(val, +t.dataset.i, t.dataset.part, { i, part }); },
          onDropNowhere: () => { stopReading(); slots[i][part] = ""; active = i; Sound.fx("pop"); renderSlots(); }
        });
      } else {
        z.addEventListener("click", tapZone);
      }
    });

    if (popIndex != null) popSlot(popIndex);
  }

  function place(j, i, part, from) {
    stopReading();
    const ok = part === "jung" ? H.isVowel(j) : (part === "jong" ? H.canJong(j) : H.isCons(j));
    if (!ok) { Sound.fx("wrong"); shakeSlot(i, part); return; }
    if (from) slots[from.i][from.part] = "";
    if (part === "jong" && allowDoubleJong && slots[i].jong && !from) {
      const comb = H.combineJong(slots[i].jong, j);
      slots[i].jong = comb || j;
    } else {
      slots[i][part] = j;
    }
    active = i;
    const syl = syllable(slots[i]);
    if (syl) { Sound.fx("snap"); Sound.say(syl); }
    else { Sound.fx("pop"); Sound.say(H.jamoSound(j) || ""); }
    renderSlots(i);
  }

  // 카드를 톡 눌렀을 때 자동으로 알맞은 자리에 채우기
  function tapCard(j) {
    stopReading();
    const s = slots[active];

    if (H.isCons(j)) {
      if (!s.cho) {
        s.cho = j;
        const syl = syllable(s);
        if (syl) { Sound.fx("snap"); Sound.say(syl); }
        else { Sound.fx("pop"); Sound.say(H.jamoSound(j) || ""); }
        renderSlots(active);
        return;
      }
      if (!s.jung) {
        // 모음 없이 자음을 또 누르면 첫소리를 바꾼다
        s.cho = j;
        Sound.fx("pop"); Sound.say(H.jamoSound(j) || "");
        renderSlots(active);
        return;
      }
      if (!s.jong && H.canJong(j)) {
        s.jong = j;
        Sound.fx("snap"); Sound.say(syllable(s));
        renderSlots(active);
        return;
      }
      if (s.jong && allowDoubleJong) {
        const comb = H.combineJong(s.jong, j);
        if (comb) {
          s.jong = comb;
          Sound.fx("snap"); Sound.say(syllable(s));
          renderSlots(active);
          return;
        }
      }
      // 이미 완성된 칸(또는 받침이 안 되는 ㄸ·ㅃ·ㅉ)이면 다음 빈 칸으로 이동
      const nxt = nextEmptyFrom(active + 1);
      if (nxt >= 0) {
        active = nxt;
        slots[active].cho = j;
        Sound.fx("pop"); Sound.say(H.jamoSound(j) || "");
        renderSlots(active);
      } else {
        Sound.fx("wrong");
        shakeSlot(active);
      }
      return;
    }

    if (H.isVowel(j)) {
      if (!s.jung) {
        s.jung = j;
        const syl = syllable(s);
        if (syl) { Sound.fx("snap"); Sound.say(syl); }
        else { Sound.fx("pop"); Sound.say(H.jamoSound(j) || ""); }
        renderSlots(active);
        return;
      }
      // 받침이 있을 때 모음을 누르면 받침을 다음 칸 첫소리로 옮겨 이어 쓴다 (예: 사 + ㅈ + ㅏ → 사자)
      if (s.cho && s.jung && s.jong && active + 1 < count && isEmpty(slots[active + 1])) {
        const split = allowDoubleJong ? H.splitJong(s.jong) : null;
        let moved;
        if (split) {
          s.jong = split[0];
          moved = split[1];
        } else {
          moved = s.jong;
          s.jong = "";
        }
        active++;
        slots[active] = { cho: moved, jung: j, jong: "" };
        Sound.fx("snap"); Sound.say(syllable(slots[active]));
        renderSlots(active);
        return;
      }
      // 같은 칸의 모음만 바꾸기 (예: 사 → 서)
      s.jung = j;
      const syl = syllable(s);
      if (syl) { Sound.fx("snap"); Sound.say(syl); }
      else { Sound.fx("pop"); Sound.say(H.jamoSound(j) || ""); }
      renderSlots(active);
    }
  }

  function backspace() {
    stopReading();
    let idx = active;
    if (isEmpty(slots[idx])) {
      while (idx > 0 && isEmpty(slots[idx])) idx--;
    }
    const s = slots[idx];
    if (s.jong) {
      const split = allowDoubleJong ? H.splitJong(s.jong) : null;
      s.jong = split ? split[0] : "";
    } else if (s.jung) {
      s.jung = "";
    } else if (s.cho) {
      s.cho = "";
    } else {
      Sound.fx("wrong");
      return;
    }
    active = idx;
    Sound.fx("pop");
    renderSlots();
  }

  function clearAll() {
    stopReading();
    slots = Array.from({ length: count }, () => ({ cho: "", jung: "", jong: "" }));
    active = 0;
    Sound.fx("pop");
    renderSlots();
  }

  function text() {
    return slots.map(s => syllable(s) || "").join("");
  }

  function readAll() {
    stopReading();
    const t = text();
    if (!t) {
      Sound.fx("wrong");
      shakeSlot(active);
      Sound.say("자음과 모음을 눌러 글자를 만들어요.");
      return;
    }
    slots.forEach((s, i) => {
      if (syllable(s) && slotsEl.children[i]) slotsEl.children[i].classList.add("speaking");
    });
    Sound.say(t, { rate: 0.85 });
    timers.push(setTimeout(() => stopReading(), Math.max(900, t.length * 450)));
  }

  function readSlow() {
    stopReading();
    const list = slots.map((s, i) => [i, syllable(s)]).filter(([, c]) => !!c);
    if (!list.length) {
      Sound.fx("wrong");
      shakeSlot(active);
      Sound.say("자음과 모음을 눌러 글자를 만들어요.");
      return;
    }
    if (list.length === 1) {
      const [idx, ch] = list[0];
      if (slotsEl.children[idx]) {
        slotsEl.children[idx].classList.add("speaking");
        popSlot(idx);
      }
      Sound.say(ch, { rate: 0.72 });
      timers.push(setTimeout(() => stopReading(), 900));
      return;
    }
    const step = 750;
    list.forEach(([idx, ch], k) => {
      timers.push(setTimeout(() => {
        slotsEl.querySelectorAll(".slot.speaking").forEach(el => el.classList.remove("speaking"));
        if (slotsEl.children[idx]) {
          slotsEl.children[idx].classList.add("speaking");
          popSlot(idx);
        }
        Sound.say(ch, { rate: 0.72 });
      }, k * step));
    });
    const full = list.map(([, c]) => c).join("");
    timers.push(setTimeout(() => {
      list.forEach(([idx]) => slotsEl.children[idx] && slotsEl.children[idx].classList.add("speaking"));
      Sound.say(full, { rate: 0.85 });
    }, list.length * step + 250));
    timers.push(setTimeout(() => stopReading(), list.length * step + Math.max(1100, full.length * 450)));
  }

  function cardsHTML(list, kind) {
    return list.map(j => `<button type="button" class="card ${kind}" data-j="${j}">${j}</button>`).join("");
  }

  function updateUnderPreview() {
    const previewUnder = H.isUnderVowel(dragging);
    slots.forEach((s, i) => {
      const p = slotsEl.children[i] && slotsEl.children[i].querySelector(".parts");
      if (p) p.classList.toggle("under", H.isUnderVowel(s.jung) || (previewUnder && !s.jung));
    });
  }

  function renderTray() {
    trayEl.innerHTML = `
      <div class="tray-row">${cardsHTML(H.BASIC_CONS, "cons")}</div>
      <div class="tray-row">${cardsHTML(H.MORE_CONS, "cons double")}</div>
      <div class="tray-row">${cardsHTML(MAIN_VOWELS, "vowel")}
        <button type="button" class="more-btn">${showMoreVowels ? "줄이기" : "모음 더 보기"}</button>
      </div>
      ${showMoreVowels ? `<div class="tray-row">${cardsHTML(EXTRA_VOWELS, "vowel")}</div>` : ""}`;

    trayEl.querySelectorAll(".card").forEach(c => {
      const j = c.dataset.j;
      Drag.attach(c, {
        target: ".reader .zone",
        onTap: () => tapCard(j),
        onDragStart: () => { dragging = j; updateUnderPreview(); },
        onDragEnd: () => { dragging = null; updateUnderPreview(); },
        onDrop: t => place(j, +t.dataset.i, t.dataset.part)
      });
    });
    const mb = trayEl.querySelector(".more-btn");
    if (mb) mb.addEventListener("click", () => {
      Sound.fx("pop");
      showMoreVowels = !showMoreVowels;
      renderTray();
    });
  }

  function erasePart(i, part) {
    if (!slots[i] || !slots[i][part]) return false;
    stopReading();
    slots[i][part] = "";
    active = i;
    Sound.fx("erase");
    renderSlots();
    const s = slotsEl.children[i];
    if (s) { s.classList.remove("erased"); void s.offsetWidth; s.classList.add("erased"); }
    return true;
  }

  function eraseSlot(i) {
    if (!slots[i] || isEmpty(slots[i])) return false;
    stopReading();
    slots[i] = { cho: "", jung: "", jong: "" };
    active = i;
    Sound.fx("erase");
    renderSlots();
    const s = slotsEl.children[i];
    if (s) { s.classList.remove("erased"); void s.offsetWidth; s.classList.add("erased"); }
    return true;
  }

  // 지우개 버튼을 끌어서 글자나 조각 위를 문지르면 지워지고, 톡 누르면 한 칸 지우기
  function attachEraser(btn) {
    if (!btn) return;
    btn.addEventListener("pointerdown", e => {
      if (e.button > 0 || Drag.active) return;
      e.preventDefault();
      Drag.active = true;
      const id = e.pointerId, sx = e.clientX, sy = e.clientY;
      let ghost = null;

      const eraseAt = (x, y) => {
        const hit = document.elementFromPoint(x, y);
        if (!hit) return;
        const zone = hit.closest(".reader .zone.filled");
        if (zone) { erasePart(+zone.dataset.i, zone.dataset.part); return; }
        const big = hit.closest(".reader .reader-slot .big");
        if (big) {
          const slotEl = big.closest(".reader-slot");
          if (slotEl) eraseSlot(+slotEl.dataset.i);
        }
      };

      const move = ev => {
        if (ev.pointerId !== id) return;
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) {
          ghost = document.createElement("div");
          ghost.className = "eraser-ghost";
          const ico = btn.querySelector(".eraser-ico");
          ghost.innerHTML = ico ? ico.outerHTML : "🧽";
          document.body.appendChild(ghost);
          btn.classList.add("dragging");
        }
        if (!ghost) return;
        ghost.style.transform = `translate(${ev.clientX - 42}px, ${ev.clientY - 30}px) rotate(-20deg) scale(1.25)`;
        eraseAt(ev.clientX, ev.clientY);
      };

      const end = ev => {
        if (ev.pointerId !== id) return;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
        Drag.active = false;
        if (ghost) {
          ghost.remove();
          btn.classList.remove("dragging");
        } else if (ev.type === "pointerup") {
          backspace();
        }
      };

      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
    });
  }

  renderSlots();
  renderTray();

  return { text, readAll, readSlow, backspace, clearAll, erasePart, eraseSlot, attachEraser, stop: stopReading };
};
