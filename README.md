# 설교 PPT (세계로 중앙교회 · 아론 & 훌 청년부)

- 화면: GitHub Pages (`docs/`) — 전체 화면 발표, 장 편집, 성경 구절 자동 입력(개역한글)
- 저장: 구글 시트 + Apps Script (`구글시트판/Code.js`, doPost JSON API)
- 성경: `docs/bible/*.json` (개역한글판 © 대한성서공회, `tests/build-bible.py`로 생성)

## 고치고 배포하기
1. `node tests/server-test.js && node tests/bible-test.js`
2. 서버: `cd 구글시트판 && clasp push --force && clasp redeploy <배포ID>` (주소 유지)
3. 화면: `docs/index.html`의 `?v=` 숫자를 올리고 커밋·푸시
