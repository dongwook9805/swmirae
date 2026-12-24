# 홈페이지 새 디자인 (피그마 C안)

- 기준 디자인: 피그마 「SW미래영재 홈페이지 개편」 → 3 새 홈페이지 (C안).
- 화면: `index.html` 하나에 스타일까지 담는다(Tailwind·feather 제거). 첫 화면과 전시관의 게임은 `rabbit.js`가 `canvas[data-rabbit]`마다 돌린다. `data-rabbit="play"`만 마우스·손가락·방향키를 받는다.
- 유지하는 약속: 상담 접수 요청 값(`mode, teacher, program, date, time, name, grade, phone, notes`)과 겹칠 때 1분씩 미는 규칙, 접수 뒤 게임 체험 링크(`game/#access=`), `/?consult=game`, 옛 주소 `#winter #process #trial #courses #tuition #teachers #faq #location`, 검색 정보(메타·JSON-LD).
- 되돌리기: GitHub에서 이 PR을 Revert.
