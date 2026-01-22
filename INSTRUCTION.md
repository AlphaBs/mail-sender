tester 랑 appExecution 테이블 조인하고 group by (tester id) 하고 max(executionat) 을 select 해서 tester 정보를 응답하는 엔드포인트 작성
DB connection url 은 환경변수 `DB_CONNECTION_URL` 으로 가져올수있음. postgres 사용함