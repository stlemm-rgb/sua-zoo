# 수아 동물원

5~7세 아이(수아)가 그린 동물 그림으로 만드는 동물원 웹사이트. 아이패드 Safari 가로 화면에서 쓴다. 순수 HTML/CSS/JS(빌드·서버 없음), GitHub Pages로 공개한다.
개발자(부모)는 한국어로 소통한다. 설명은 줄여 쓰지 말고, 용어는 처음 나올 때 뜻을 풀어서 쓴다.

## 구조
- `index.html`, `css/style.css`
- `js/animals.js` — **동물·구역 정보는 여기에만.** 새 동물은 이 파일에 한 줄 더한다(코드에 동물 이름을 직접 쓰지 않는다).
- `js/hangul.js` 자음·모음 합치기 / `js/sound.js` 합성 울음소리·효과음·읽어주기 / `js/composer.js` 글자 카드 끌어다 놓기 / `js/app.js` 화면 이동과 각 화면
- `images/<id>.webp` 스티커 그림(손질 결과) / `sounds/<id>.m4a` 녹음 소리(있으면 합성음 대신 재생, `sounds/읽어보기.md`)
- `photos/` 원본 사진 — **공개하지 않는다**(.gitignore). 원본은 고치거나 지우지 않는다.
- `tools/` 그림 손질·점검 스크립트

## 그림 추가하는 법
1. 개발자가 사진을 `photos/`에 넣고 동물 이름을 알려 준다. 한 장에 여러 동물이 있을 수 있다.
2. `tools/photos.json`에 항목을 더한다(한 장에 여럿이면 같은 file에 `crop` 비율로 영역을 나눔).
3. `py -I tools/process_photos.py <id ...>` → `tools/_preview.jpg`(원본과 결과 비교 그림)를 직접 보고 확인한다. 가는 연필 선이 빠졌거나 낙서가 남았으면 고친다.
4. `js/animals.js`에 동물을 더한다(id, name, zone, voice, desc). 설명은 짧고 쉬운 두 문장.
5. `py -I tools/check.py` → 마지막 줄 `CHECK OK` 확인 후 커밋.

## 작업 규칙
- 작업 단위가 끝나면 `py -I tools/check.py`를 돌려 `CHECK OK`를 확인하고 git 커밋한다. push(공개 반영)는 개발자에게 물은 뒤에 한다.
- push 직전에는 `py -I tools/bump_version.py`로 버전 번호를 새로 매기고(CSS·JS 주소의 `?v=`와 `animals.js`의 version, 그림·소리 주소에도 쓰임) check 후 커밋한다. 아이패드가 옛 파일과 새 파일을 섞어 쓰지 않게 하려는 것이다.
- 원격 저장소: `https://github.com/stlemm-rgb/sua-zoo` (공개), 사이트 `https://stlemm-rgb.github.io/sua-zoo/`. git 작성자 이름은 `forj`.
- 화면을 바꾸면 아이패드 가로(1180×820, 1024×768) 크기로 확인한다. Playwright WebKit(사파리 엔진)으로 스크린숏을 찍을 수 있다. 윈도우판 WebKit에는 소리 기능이 없으므로 소리는 실제 아이패드에서 확인한다.
- 글자는 짧고 쉬운 한글로 쓴다. 버튼은 크게 한다. 자음 카드는 파란색, 모음 카드는 빨간색으로 늘 같게 둔다.
- 아이가 지은 동물 이름은 기기(localStorage)에만 저장된다. 사이트에 고정하고 싶으면 `animals.js`의 name을 바꾼다.
- 다음 세션에 물을 것은 `다음에_물어볼_것.md`에 적는다. 개발자가 "다음 시작"이라고 하면 그 문서부터 본다.

## 반드시 지킬 것 (개인정보)
- 저장소는 공개다. 아이 실명(성 포함)·얼굴 사진·사는 곳·원본 사진을 올리지 않는다.
- 그림은 반드시 `process_photos.py`를 거쳐 메타데이터(GPS 위치 정보 포함)를 지운 뒤 올린다.

## 새 컴퓨터에서 이어가기
1. Python 3.13 이상: `winget install -e --id Python.Python.3.13 --scope user` (`python`이 Microsoft Store로 연결되면 `py`를 쓴다)
2. `py -m pip install pillow numpy opencv-python-headless pillow-heif "rembg[cpu]" playwright` 후 `py -m playwright install webkit`
3. 원본 사진(`photos/`)은 저장소에 없으므로 따로 옮겨 온다.
