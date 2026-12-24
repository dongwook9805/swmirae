# 작품 제한 풀기 (자바스크립트 허용, Sol medium 고정)

- 범위: 학생 작품에서 자바스크립트, 캔버스, SVG, 소리, 키보드, 터치, 타이머, 입력칸을 쓸 수 있게 한다. AI는 gpt-6.2-sol, effort medium 하나로 고정하고 선택 칸과 lesson_ai 사용을 없앤다. 운영 DB의 lesson_ai 테이블은 이전 Worker로 되돌릴 때 필요하므로 지우지 않는다.
- 실행 칸: 모든 작품은 studio/play.html 안에서 sandbox="allow-scripts allow-forms"로 돈다. allow-same-origin은 주지 않는다. play.html은 불투명 출처(origin이 null)가 아니면 아무 코드도 받지 않는다. 자체 CSP가 외부 연결을 막고, 부모의 frame-src 'self' about:가 다른 주소로 이동하는 것을 막는다.
- 약속(postMessage): 칸 → 화면 {studio: ready | started | alive | error | blocked | store}. 화면 → 칸 {code, store}. 칸이 새로고침되면 ready를 다시 보내므로 화면은 매번 코드를 보낸다. 칸에서 온 값은 글자로만 표시한다.
- 최고 기록: 불투명 출처에서는 localStorage를 쓸 수 없어서 play.html이 대신하는 저장소를 만들고 같은 탭이 열려 있는 동안 화면이 보관한다.
- 멈춤: 시작을 알리지 못한 작품은 다음 입장 때 자동 실행하지 않는다. 실행 중 5초 이상 응답이 없으면 멈추기를 보여 준다.
- 크기: AI에 보내고 받는 코드 40,000바이트, 저장 60,000바이트, 요청 3,000바이트(화면 1,000자).
- 검사: 전화번호, 이메일, 주민번호, 학교 이름, 자기 이름 소개, 시·군·구가 붙은 도로명 주소는 계속 막는다. "왼쪽으로 10칸", "고양이예요", "우리 집 강아지"처럼 평범한 말을 막던 규칙은 고친다. 게임에 흔한 가벼운 폭력 분류만으로는 막지 않고, 잔혹한 폭력을 포함한 다른 분류는 계속 막는다.
- 공개: 외부 주소와 연락처, 사진 파일(data:image의 png, jpeg, webp, gif, avif, heic)은 막고 스크립트는 허용한다. 공개본도 같은 실행 칸에서 돈다.
- 배포: Worker → 화면. DB 변경 없음.
