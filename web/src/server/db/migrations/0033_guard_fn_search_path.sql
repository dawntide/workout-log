-- Supabase 보안 어드바이저 function_search_path_mutable 해소.
-- search_path를 비워 호출자 역할의 search_path에 따라 다른 객체가 잡히지 않게 하고,
-- 그 대신 본문의 테이블을 스키마까지 명시한다. 내장 함수(to_jsonb, btrim, hashtext,
-- md5, pg_advisory_xact_lock_shared)는 pg_catalog라 search_path가 비어도 찾는다.
-- CREATE OR REPLACE는 함수 OID를 유지하므로 account_lifecycle_write_guard 트리거는 그대로다.
-- 운영 DB에는 2026-12-11 같은 내용을 먼저 적용했다. 다시 실행해도 결과가 같다.
CREATE OR REPLACE FUNCTION "guard_deleted_account_write"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
	scoped_user text;
BEGIN
	scoped_user := nullif(btrim(to_jsonb(NEW) ->> TG_ARGV[0]), '');
	IF scoped_user IS NULL THEN
		RETURN NEW;
	END IF;

	PERFORM pg_advisory_xact_lock_shared(hashtext('workout-account:' || scoped_user));
	IF EXISTS (
		SELECT 1
		FROM "public"."account_deletion_tombstone"
		WHERE "user_hash" = md5(scoped_user)
	) THEN
		RAISE EXCEPTION USING
			ERRCODE = '23503',
			MESSAGE = 'account is no longer active';
	END IF;
	RETURN NEW;
END;
$function$;
