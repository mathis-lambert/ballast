-- Time-tracking rules enforced by PostgreSQL itself, like 0001_integrity.sql.
-- Error code 23001 (restrict_violation) is mapped to a user-facing message by the app.

-- 1. One timer at a time, and a running session is never billed.
CREATE UNIQUE INDEX time_entries_one_running ON time_entries ((true)) WHERE ended_at IS NULL AND deleted_at IS NULL;
--> statement-breakpoint
ALTER TABLE time_entries ADD CONSTRAINT time_entries_running_unbilled CHECK (ended_at IS NOT NULL OR invoice_id IS NULL);
--> statement-breakpoint

-- 2. Every change gets a new place in the sync feed (and, for sessions, a new version).
CREATE OR REPLACE FUNCTION ballast_time_touch() RETURNS trigger AS $$
BEGIN
  NEW.seq := nextval('time_change_seq');
  NEW.updated_at := now();
  IF TG_TABLE_NAME = 'time_entries' THEN
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER projects_touch BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION ballast_time_touch();
--> statement-breakpoint
CREATE TRIGGER time_entries_touch BEFORE UPDATE ON time_entries
  FOR EACH ROW EXECUTE FUNCTION ballast_time_touch();
--> statement-breakpoint

-- 3. Sessions are real past work, billed only to their own client, and frozen once billed.
--    A session billed by an issued invoice changes only to be released, once credit notes
--    have cancelled that invoice entirely.
CREATE OR REPLACE FUNCTION ballast_protect_time_entries() RETURNS trigger AS $$
DECLARE
  billed record;
  entry_client uuid;
  credited numeric;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.invoice_id IS NOT NULL THEN
    SELECT state, total INTO billed FROM invoices WHERE id = OLD.invoice_id;
    IF billed.state = 'issued' THEN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'This session is billed by an issued invoice and cannot be deleted.' USING ERRCODE = 'restrict_violation';
      END IF;
      SELECT coalesce(sum(-total), 0) INTO credited FROM invoices
        WHERE credited_invoice_id = OLD.invoice_id AND state = 'issued';
      IF NEW.invoice_id IS NOT NULL
         OR credited < billed.total
         OR (to_jsonb(NEW) - 'invoice_id' - 'seq' - 'version' - 'updated_at')
            IS DISTINCT FROM (to_jsonb(OLD) - 'invoice_id' - 'seq' - 'version' - 'updated_at') THEN
        RAISE EXCEPTION 'This session is billed by an issued invoice and cannot be changed. Issue a credit note for the whole invoice to release it.'
          USING ERRCODE = 'restrict_violation';
      END IF;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;

  IF (TG_OP = 'INSERT' OR NEW.started_at IS DISTINCT FROM OLD.started_at OR NEW.ended_at IS DISTINCT FROM OLD.ended_at)
     AND (NEW.started_at > now() + interval '5 minutes' OR NEW.ended_at > now() + interval '5 minutes') THEN
    RAISE EXCEPTION 'A session cannot be in the future.' USING ERRCODE = 'restrict_violation';
  END IF;

  IF NEW.invoice_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.invoice_id IS DISTINCT FROM OLD.invoice_id) THEN
    SELECT client_id INTO entry_client FROM projects WHERE id = NEW.project_id;
    IF NOT EXISTS (SELECT 1 FROM invoices WHERE id = NEW.invoice_id AND kind = 'invoice' AND client_id = entry_client) THEN
      RAISE EXCEPTION 'A session can only be billed by an invoice of its own client.' USING ERRCODE = 'restrict_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER time_entries_protect BEFORE INSERT OR UPDATE OR DELETE ON time_entries
  FOR EACH ROW EXECUTE FUNCTION ballast_protect_time_entries();
