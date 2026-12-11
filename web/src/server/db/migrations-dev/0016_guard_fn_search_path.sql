-- Supabase 보안 어드바이저 function_search_path_mutable 해소(dev 스키마).
-- dev 함수 본문은 이미 "dev"."account_deletion_tombstone"로 스키마를 명시하므로
-- search_path만 비운다. 운영 인스턴스의 dev 스키마에는 2026-12-11 먼저 적용했다.
-- 다시 실행해도 결과가 같다.
ALTER FUNCTION "dev"."guard_deleted_account_write"() SET search_path = '';
