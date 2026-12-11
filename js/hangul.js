// 한글 자음·모음 합치기와 나누기
window.Hangul = (function () {
  const CHO  = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ".split("");
  const JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ".split("");
  const JONG = ["", ..."ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ".split("")];

  // 아이에게 먼저 보여줄 글자 카드
  const BASIC_CONS  = "ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ".split("");
  const BASIC_VOWEL = "ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ".split("");
  const MORE_CONS   = "ㄲㄸㅃㅆㅉ".split("");
  const MORE_VOWEL  = "ㅐㅔㅒㅖㅘㅙㅚㅝㅞㅟㅢ".split("");

  // 겹받침(받침 두 개 합치기) — 나중에 켤 수 있게 규칙만 미리 넣어 둔다
  const DOUBLE_JONG = {
    "ㄱㅅ": "ㄳ", "ㄴㅈ": "ㄵ", "ㄴㅎ": "ㄶ",
    "ㄹㄱ": "ㄺ", "ㄹㅁ": "ㄻ", "ㄹㅂ": "ㄼ", "ㄹㅅ": "ㄽ", "ㄹㅌ": "ㄾ", "ㄹㅍ": "ㄿ", "ㄹㅎ": "ㅀ",
    "ㅂㅅ": "ㅄ"
  };
  const SPLIT_JONG = Object.fromEntries(Object.entries(DOUBLE_JONG).map(([k, v]) => [v, [...k]]));

  const isCons  = j => CHO.includes(j);
  const isVowel = j => JUNG.includes(j);
  const UNDER_VOWEL = "ㅗㅛㅜㅠㅡ".split("");
  const isUnderVowel = j => UNDER_VOWEL.includes(j);
  const canJong = j => j !== "" && JONG.includes(j);
  const combineJong = (a, b) => DOUBLE_JONG[a + b] || null;
  const splitJong = j => SPLIT_JONG[j] || null;

  function compose(cho, jung, jong = "") {
    const a = CHO.indexOf(cho), b = JUNG.indexOf(jung), c = JONG.indexOf(jong || "");
    if (a < 0 || b < 0 || c < 0) return null;
    return String.fromCharCode(0xac00 + (a * 21 + b) * 28 + c);
  }

  function decompose(ch) {
    const code = ch.charCodeAt(0) - 0xac00;
    if (code < 0 || code > 11171) return null;
    return { cho: CHO[Math.floor(code / 588)], jung: JUNG[Math.floor((code % 588) / 28)], jong: JONG[code % 28] };
  }

  // 글자 조각을 소리 내어 읽을 때 쓰는 글자: ㅅ → 스, ㅏ → 아
  function jamoSound(j) {
    if (isVowel(j)) return compose("ㅇ", j);
    if (j === "ㅇ") return null;              // ㅇ은 첫소리에서 소리가 없다
    return compose(j, "ㅡ");
  }

  function hasJong(word) {
    const d = decompose(word[word.length - 1] || "");
    return !!(d && d.jong);
  }
  // 조사 고르기: josa("곰","이에요","예요") → "곰이에요"
  const josa = (word, withJong, noJong) => word + (hasJong(word) ? withJong : noJong);

  return { CHO, JUNG, JONG, BASIC_CONS, BASIC_VOWEL, MORE_CONS, MORE_VOWEL,
           isCons, isVowel, isUnderVowel, canJong, combineJong, splitJong, compose, decompose, jamoSound, hasJong, josa };
})();
