# AI와 대화하며 8주차에 작품 완성하기

- 원칙: 단계는 모두 같고 할 일의 내용은 학생 주제에 맞춘다. 첫 수업은 AI가 하나씩 묻고, 답을 바탕으로 주제 카드 3장을 추천하고, 학생이 고르면 첫 화면과 기능 3개를 만든다. 이름, 학교, 사는 곳은 묻지 않는다.
- 단계: 기획, 첫 버전, 핵심 규칙, 화면 다듬기, 테스트, 나만의 기능, 정리, 발표. 서버의 _studio/guide.mjs가 원본이고 studio.js의 stageNames와 같아야 한다(테스트가 확인).
- DB: work_plan(seat, work, plan, done)만 추가한다. plan은 AI 요청만 쓰는 JSON {memo, answers, cards, topic, features, tasks}이고 done은 24비트(주차마다 할 일 3개)다. 학생이 체크하는 동안 AI 답이 와도 서로 덮지 않게 done은 비트 연산으로만 바꾼다.
- API
  - load, new-work 응답에 plan {topic, features, cards, started, done, stages: [{name, goal, tasks[3]}]}을 더한다. 화면은 plan이 있을 때만 새 기능을 켠다.
  - ai 요청에 guide: true를 보내면 응답에 plan이 함께 온다. 보내지 않는 이전 화면은 지금과 똑같이 동작한다.
  - check-task {workId, week, task, done} → {done}. 이번 주까지의 할 일만 바꿀 수 있다.
  - complete-work로 완료 표시를 하면 8주차 세 번째 할 일도 체크한다.
- 기억: 관심사 메모(memo)는 대화 기억이 켜져 있을 때만 저장하고 보낸다. 대화 지우기는 메모와 추천 카드도 지운다. 고른 주제와 할 일은 작품의 일부라서 남긴다.
- 자동 주차: 마지막 주차를 처음 저장한 날보다 수업 날짜가 뒤면 한 단계 올린다. 수업 한 번에 한 단계다. 강사가 직접 고른 주차는 그대로 우선한다.
- 속도: 작품이 길면 AI가 전체 대신 바꿀 곳만 보내고(edits) 서버가 끼워 넣는다. 원문이 정확히 한 번 나오지 않으면 전체를 한 번 더 요청한다.
- 배포: DB 테이블 → Worker → 화면.
