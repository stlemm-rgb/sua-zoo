// 수아 동물원의 동물과 구역 정보. 새 동물을 넣을 때는 이 파일만 고치면 된다.
//  id     : 영어 이름. 그림은 images/<id>.webp, 녹음 소리는 sounds/<id>.m4a 또는 .mp3
//  name   : 동물 이름 (아이가 지은 이름은 기기에 따로 저장된다)
//  zone   : 아래 ZONES의 id
//  desc   : 카드에 보이는 짧은 설명 (두 문장 정도)
//  voice  : 녹음 파일이 없을 때 쓰는 합성 울음소리 종류 (sound.js의 VOICES)
window.ZOO = {
  title: "수아 동물원",
  version: "202612111142",   // 올릴 때 tools/bump_version.py가 바꾼다 (그림·소리를 새로 받게 하는 번호)

  zones: [
    { id: "field",  name: "넓은 들판", color: "#ffd84d", deep: "#f2a900" },
    { id: "forest", name: "깊은 숲",   color: "#7ed957", deep: "#3a9d23" },
    { id: "pond",   name: "반짝 연못", color: "#6fd3ff", deep: "#1e90d6" },
    { id: "town",   name: "친구 마을", color: "#ffa6c9", deep: "#e0457b" }
  ],

  animals: [
    { id: "lion",     name: "사자",     zone: "field",  voice: "roar",
      desc: "목에 멋진 갈기가 있어요. 어흥 하고 크게 울어요." },
    { id: "elephant", name: "코끼리",   zone: "field",  voice: "trumpet",
      desc: "코가 아주 길어요. 코로 물을 뿌려요." },
    { id: "tiger",    name: "호랑이",   zone: "forest", voice: "growl",
      desc: "몸에 줄무늬가 있어요. 숲에서 살아요." },
    { id: "bear",     name: "곰",       zone: "forest", voice: "bear",
      desc: "꿀을 좋아해요. 겨울에는 쿨쿨 잠을 자요." },
    { id: "flamingo", name: "플라밍고", zone: "pond",   voice: "honk",
      desc: "분홍색 새예요. 다리 하나로 서서 쉬어요." },
    { id: "cat",      name: "고양이",   zone: "town",   voice: "meow",
      desc: "야옹 하고 울어요. 수염이 길어요." }
  ]
};
