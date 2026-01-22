DB 에서 tester 테이블에서 모든 row에 대해서 그 사람의 appExecution을 조인하고, where로 오늘 날짜인 사람이 없는 에만 select 해서 response 하는 endpoint 작성

DB connection url 은 환경변수 `DB_CONNECTION_URL` 으로 가져올수있음. postgres 사용함