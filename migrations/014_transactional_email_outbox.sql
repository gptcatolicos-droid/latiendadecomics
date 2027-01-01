-- Transactional notifications are durable, not part of the payment gateway call.
CREATE TABLE IF NOT EXISTS transactional_email_outbox (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('payment_confirmed','admin_paid','shipped','delivered')),
  tracking_number TEXT,
  tracking_carrier TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','accepted','failed','skipped')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  first_attempt_at TIMESTAMPTZ,
  claim_token TEXT,
  lease_until TIMESTAMPTZ,
  request_body TEXT,
  provider_id TEXT,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_transactional_mail_due
  ON transactional_email_outbox (next_attempt_at, id) WHERE status IN ('pending','sending');

-- Only new transitions; do not send a retrospective blast to existing customers.
CREATE OR REPLACE FUNCTION enqueue_order_transactional_email() RETURNS trigger AS $$
BEGIN
  IF NEW.payment_status = 'approved' AND OLD.payment_status IS DISTINCT FROM 'approved'
     AND NEW.confirmation_sent_at IS NULL THEN
    INSERT INTO transactional_email_outbox (order_id, event_key, kind)
      VALUES (NEW.id, 'paid/' || NEW.id, 'payment_confirmed'),
             (NEW.id, 'admin-paid/' || NEW.id, 'admin_paid')
      ON CONFLICT (event_key) DO NOTHING;
  END IF;

  IF NEW.payment_status = 'approved' AND NEW.status = 'shipped'
     AND NULLIF(BTRIM(NEW.tracking_number), '') IS NOT NULL
     AND (OLD.status IS DISTINCT FROM NEW.status OR OLD.tracking_number IS DISTINCT FROM NEW.tracking_number
          OR OLD.tracking_carrier IS DISTINCT FROM NEW.tracking_carrier) THEN
    INSERT INTO transactional_email_outbox (order_id, event_key, kind, tracking_number, tracking_carrier)
      VALUES (NEW.id, 'shipped/' || NEW.id || '/' || md5(jsonb_build_array(NEW.tracking_number, NEW.tracking_carrier)::text),
              'shipped', NEW.tracking_number, NEW.tracking_carrier)
      ON CONFLICT (event_key) DO NOTHING;
  END IF;

  IF NEW.payment_status = 'approved' AND NEW.status = 'delivered'
     AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO transactional_email_outbox (order_id, event_key, kind)
      VALUES (NEW.id, 'delivered/' || NEW.id, 'delivered')
      ON CONFLICT (event_key) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS orders_transactional_email ON orders;
CREATE TRIGGER orders_transactional_email
  AFTER UPDATE OF payment_status, status, tracking_number, tracking_carrier ON orders
  FOR EACH ROW EXECUTE FUNCTION enqueue_order_transactional_email();
