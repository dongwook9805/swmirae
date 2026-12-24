# 기수별 학생 관리와 작품 포트폴리오

- 기존 자리와 작품 주소, 수업 입장 방식은 유지한다. 실명은 수집하지 않는다. 새 학생은 강사가 기수, 반, 공개 닉네임을 정해 1~6명씩 등록한다. 기존 자리는 강사가 연결하기 전까지 익명 작품으로 유지한다. 기수와 닉네임, 직접 공개한 제목·코드만 공개한다. 반, 관리 번호, 개인 코드, 대화, 초안, 주차별 기록은 공개하지 않는다.
- POST open {cohort,room,nicknames:[...]}은 seats:[{id,code,profile}]를 반환한다. 같은 기수·반 내에서 정수 관리 번호를 1부터 자동으로 붙인다. 중복 닉네임은 같은 기수 내에서 거절한다. 기존 open 무인자 호출은 호환성을 유지한다. 강사 profile = {creatorId,cohort,room,number,nickname,version}. creatorId와 version은 각각 별도로 생성하는 소문자 32자리 16진 문자열. 반 예시는 A, B. 화면에서 A반, A-01처럼 표시한다.
- 강사 전용 POST profile {id,cohort,room,nickname,version}은 기존 자리 배정 또는 수정이다. 미배정이면 version:null. 반 이동 시 새 번호를 배정하고 주소는 유지한다. 결과 {profile}. 공개 기수명은 한글·영문·숫자와 공백 2~24자, 반은 영문 대문자 또는 숫자 1~6자, 닉네임은 한글·영문·숫자 2~12자. 선생님이 공개 전 실명·개인정보가 없는지 확인한다.
- POST desk는 기존 결과에 classes:[{cohort,room,count}], 각 row에 profile 또는 null, workCount(저장한 작품 수)를 추가한다. 선택적으로 {cohort,room} 또는 {unassigned:true} 필터를 받는다. 수업 코드는 기존대로 한 번에 한 수업에 사용하며 반 분류는 명단과 전시 관리용이다.
- load/new-work는 본인 profile = {creatorId,nickname,cohort} 또는 null. 공개 GET gallery의 items와 instructors는 기존 호환 배열이며, 공개 작품이 있는 등록 학생이 있으면 creators:[{creatorId,nickname,cohort,works:[{id,title}]}]를 추가한다. 등록 학생의 작품은 items에도 있으므로 화면에서 중복을 제거한다. 미배정 학생은 기존 익명 작품으로 표시한다.
- GET creator/<creatorId>는 공개 작품이 있을 때 {creatorId,nickname,cohort,works:[{id,title}]}만 제공하고 없으면 404. 전시 중인 등록 학생의 GET view/<workId>는 profile:{creatorId,nickname,cohort}를 추가한다. 포트폴리오 주소 /gallery/creator/?id=<creatorId>는 정적 사이트에서 직접 열 수 있다. 마지막 작품을 내리거나 자리를 삭제하면 프로필과 공개 목록에서 즉시 사라진다. 기존 개인 저장, 공개 취소, 강사 재승인과 전시관 갱신은 유지한다.
- 로컬 D1과 모의 강사·학생·방문자 브라우저로 검사한다. 운영에 테스트 학생을 만들거나 작품을 공개하지 않는다.
