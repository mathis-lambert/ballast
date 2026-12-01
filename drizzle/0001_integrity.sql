-- Integrity rules enforced by PostgreSQL itself, so they hold whatever the application does.
-- Error code 23001 (restrict_violation) is mapped to a user-facing message by the app.

-- 1. An issued invoice or credit note is immutable, except operational fields:
--    sent_at, the archived PDF reference (set once) and updated_at.
CREATE OR REPLACE FUNCTION ballast_protect_invoice_update() RETURNS trigger AS $$
BEGIN
  IF OLD.state = 'issued' THEN
    IF (to_jsonb(NEW) - 'sent_at' - 'pdf_file_id' - 'updated_at')
       IS DISTINCT FROM (to_jsonb(OLD) - 'sent_at' - 'pdf_file_id' - 'updated_at') THEN
      RAISE EXCEPTION 'Invoice % is issued and cannot be modified. Issue a credit note instead.', OLD.number
        USING ERRCODE = 'restrict_violation';
    END IF;
    IF OLD.pdf_file_id IS NOT NULL AND NEW.pdf_file_id IS DISTINCT FROM OLD.pdf_file_id THEN
      RAISE EXCEPTION 'The original PDF of invoice % is archived and cannot be replaced.', OLD.number
        USING ERRCODE = 'restrict_violation';
    END IF;
  END IF;

  -- Chronological order within a series: an invoice can't be issued with a date earlier than
  -- an invoice already issued in the same series.
  IF OLD.state = 'draft' AND NEW.state = 'issued' THEN
    IF EXISTS (
      SELECT 1 FROM invoices
      WHERE series_id = NEW.series_id AND state = 'issued' AND id <> NEW.id AND issue_date > NEW.issue_date
    ) THEN
      RAISE EXCEPTION 'Issue date % is earlier than an invoice already issued in this series.', NEW.issue_date
        USING ERRCODE = 'restrict_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER invoices_protect_update BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION ballast_protect_invoice_update();
--> statement-breakpoint

-- 2. Issued documents are never deleted.
CREATE OR REPLACE FUNCTION ballast_protect_invoice_delete() RETURNS trigger AS $$
BEGIN
  IF OLD.state = 'issued' THEN
    RAISE EXCEPTION 'Invoice % is issued and cannot be deleted. Issue a credit note instead.', OLD.number
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER invoices_protect_delete BEFORE DELETE ON invoices
  FOR EACH ROW EXECUTE FUNCTION ballast_protect_invoice_delete();
--> statement-breakpoint

-- 3. Lines of an issued document are frozen.
CREATE OR REPLACE FUNCTION ballast_protect_lines() RETURNS trigger AS $$
DECLARE
  parent_state text;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    SELECT state INTO parent_state FROM invoices WHERE id = OLD.invoice_id;
    IF parent_state = 'issued' THEN
      RAISE EXCEPTION 'Lines of an issued invoice cannot be changed.' USING ERRCODE = 'restrict_violation';
    END IF;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT state INTO parent_state FROM invoices WHERE id = NEW.invoice_id;
    IF parent_state = 'issued' THEN
      RAISE EXCEPTION 'Lines cannot be added to an issued invoice.' USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER invoice_lines_protect BEFORE INSERT OR UPDATE OR DELETE ON invoice_lines
  FOR EACH ROW EXECUTE FUNCTION ballast_protect_lines();
--> statement-breakpoint

-- 4. Payments only on issued invoices (not on drafts or credit notes).
CREATE OR REPLACE FUNCTION ballast_check_payment() RETURNS trigger AS $$
DECLARE
  parent record;
BEGIN
  SELECT state, kind INTO parent FROM invoices WHERE id = NEW.invoice_id;
  IF parent.state <> 'issued' OR parent.kind <> 'invoice' THEN
    RAISE EXCEPTION 'Payments can only be recorded on issued invoices.' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER payments_check BEFORE INSERT OR UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION ballast_check_payment();
--> statement-breakpoint

-- 5. Archived invoice PDFs are immutable records.
CREATE OR REPLACE FUNCTION ballast_protect_archived_files() RETURNS trigger AS $$
BEGIN
  IF OLD.kind IN ('invoice_pdf', 'original_pdf') THEN
    RAISE EXCEPTION 'Archived invoice files cannot be modified or deleted.' USING ERRCODE = 'restrict_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER files_protect BEFORE UPDATE OR DELETE ON files
  FOR EACH ROW EXECUTE FUNCTION ballast_protect_archived_files();
--> statement-breakpoint

-- 6. A filed DES keeps the figures that were declared.
CREATE OR REPLACE FUNCTION ballast_protect_filed_des() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.status = 'filed' THEN
    RAISE EXCEPTION 'A filed declaration cannot be deleted.' USING ERRCODE = 'restrict_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'filed' AND (
       NEW.status IS DISTINCT FROM OLD.status OR NEW.summary IS DISTINCT FROM OLD.summary
    OR NEW.filed_at IS DISTINCT FROM OLD.filed_at OR NEW.period IS DISTINCT FROM OLD.period) THEN
    RAISE EXCEPTION 'A filed declaration cannot be changed.' USING ERRCODE = 'restrict_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER des_declarations_protect BEFORE UPDATE OR DELETE ON des_declarations
  FOR EACH ROW EXECUTE FUNCTION ballast_protect_filed_des();
--> statement-breakpoint

-- 7. The audit log is append-only.
CREATE OR REPLACE FUNCTION ballast_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'The audit log is append-only.' USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION ballast_append_only();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION ballast_append_only();
