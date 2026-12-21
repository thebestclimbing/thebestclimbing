-- 문제를 완전삭제할 때 운동일지(역대 모든 시즌 포함)까지 CASCADE로 같이 지워지는 걸 막는다.
-- 기존엔 ON DELETE CASCADE였음 (001_initial_schema.sql, 033_create_outdoor_exercise_logs.sql).
ALTER TABLE exercise_logs DROP CONSTRAINT exercise_logs_route_id_fkey;
ALTER TABLE exercise_logs ADD CONSTRAINT exercise_logs_route_id_fkey
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE RESTRICT;

ALTER TABLE outdoor_exercise_logs DROP CONSTRAINT outdoor_exercise_logs_outdoor_route_id_fkey;
ALTER TABLE outdoor_exercise_logs ADD CONSTRAINT outdoor_exercise_logs_outdoor_route_id_fkey
  FOREIGN KEY (outdoor_route_id) REFERENCES outdoor_routes(id) ON DELETE RESTRICT;
