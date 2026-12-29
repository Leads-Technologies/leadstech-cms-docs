-- Read catalog metadata only. Use a dedicated empty rehearsal environment.
BEGIN READ ONLY;
WITH cols AS (
  SELECT table_name, column_name, is_nullable = 'YES' AS nullable
    FROM information_schema.columns
   WHERE table_schema = 'public'
), fks AS (
  SELECT rel.relname src, att.attname col, dest.relname dst, da.attname target, NOT att.attnotnull nullable,
         CASE con.confdeltype WHEN 'c' THEN 'cascade' WHEN 'n' THEN 'set null'
           WHEN 'a' THEN 'no action' WHEN 'd' THEN 'set default' WHEN 'r' THEN 'restrict' END action,
         array_length(con.conkey, 1) width
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_class dest ON dest.oid = con.confrelid
   CROSS JOIN LATERAL unnest(con.conkey, con.confkey) AS pair(k, v)
    JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = pair.k
    JOIN pg_attribute da ON da.attrelid = dest.oid AND da.attnum = pair.v
   WHERE con.contype = 'f' AND con.connamespace = 'public'::regnamespace
)
SELECT json_build_object(
  'tables', (SELECT json_agg(tablename ORDER BY tablename) FROM pg_tables WHERE schemaname='public'),
  'columns', (SELECT json_agg(json_build_array(table_name, column_name, nullable) ORDER BY table_name, column_name) FROM cols),
  'indexes', (SELECT json_agg(indexdef ORDER BY indexdef) FROM pg_indexes WHERE schemaname='public'),
  'foreignKeys', (SELECT json_agg(row_to_json(fks) ORDER BY src, col, dst, target) FROM fks)
);
COMMIT;
