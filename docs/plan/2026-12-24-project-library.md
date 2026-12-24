# 개인 코드 하나로 여러 프로젝트 만들기

- 학생과 강사 테스트 화면에서 마지막 작품을 열고 ‘내 프로젝트’에서 다른 작품으로 이동하거나 ‘새 프로젝트 만들기’를 누른다. 편집 중에는 먼저 자동 저장하고 실패하면 이동을 중단한다. AI 응답과 저장 중인 내용이 다른 작품에 넘어가지 않게 한다. 작품별로 제작 중과 제작 완료를 직접 바꿀 수 있다. 전시는 별개다.
- 기존 작품은 지금 자리 ID와 데이터 및 전시 URL을 그대로 사용한다. 새 작품은 서버가 ID를 발급한다. 로그인, 수업 시간, 주차 지정, AI 동시 요청 한 건, 대화 기억 허용 설정은 자리별로 유지한다. 코드·제출본·전시본·완료 표시·최근 대화 40쌍·주차별 기록은 작품별로 분리한다. 삭제는 자리 단위로 유지한다. 공개와 내리기는 작품별로 처리한다.
- API 계약. 처음 load 요청에 library:true를 보내면 최근 작품으로 입장한다. 이전 화면처럼 library와 workId가 없으면 항상 원래 작품을 연다. load에 workId를 주면 본인 작품으로 이동한다. new-work는 requestId(클라이언트가 만든 임의의 32자리 소문자 16진수, 중복 방지)와 선택적인 title을 받는다. load와 new-work는 기존 응답에 workId, title, completed, works를 더한다. works는 최근 순으로 정렬한 {id,title,updated,completed,pending,visible,hasDraft} 배열이다. list-works는 {works}를 반환한다. complete-work는 {workId,completed:boolean}을 받고 {works}를 반환한다. save, submit, forget, ai 요청에 workId를 명시한다. preference는 자리 전체에 적용한다.
- 강사실 desk는 기존 자리별 rows에 extra 배열을 추가한다. 각 항목은 {id,pending,version,liveTitle}이며 제출 또는 공개한 추가 작품만 표시한다. publish, hide는 기존 id(자리)와 workId(작품)를 전송한다. 첫 작품은 두 값이 같다. 코드·제목·대화 등 미제출 초안은 강사실과 공개 목록에 보내지 않는다.
- 서버는 먼저 추가 테이블을 만들고 배포한다. 새 화면은 이후 공개한다. 기존 사이트와 앱의 입장도 확인한다. 실제 학생의 데이터 변경 없이 로컬에서 권한·저장 충돌·전시·재입장·삭제·모바일 화면 검증 후 교차 검토한다.
