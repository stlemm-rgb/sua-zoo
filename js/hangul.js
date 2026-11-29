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

  const isCons  = j => CHO.includes(j);
  const isVowel = j => JUNG.includes(j);
  const canJong = j => j !== "" && JONG.includes(j);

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
           isCons, isVowel, canJong, compose, decompose, jamoSound, hasJong, josa };
})();
