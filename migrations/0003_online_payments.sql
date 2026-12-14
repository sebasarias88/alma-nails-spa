-- Online payments through a payment gateway (Nequi, PSE, card, Bancolombia button).
-- SQLite can't change a CHECK constraint in place, so the payments table is rebuilt with the
-- new method 'online' and the gateway reference. No other table points to payments.
CREATE TABLE payments_new (
  id TEXT PRIMARY KEY,
  appointment_id TEXT REFERENCES appointments (id) ON DELETE SET NULL,
  client_id TEXT REFERENCES clients (id) ON DELETE SET NULL,
  staff_id TEXT REFERENCES staff (id) ON DELETE SET NULL, -- who did the service (for commissions)
  kind TEXT NOT NULL DEFAULT 'service' CHECK (kind IN ('service', 'deposit', 'refund')),
  amount INTEGER NOT NULL,
  tip INTEGER NOT NULL DEFAULT 0,
  method TEXT NOT NULL CHECK (method IN ('cash', 'nequi', 'daviplata', 'transfer', 'card', 'online', 'other')),
  reference TEXT, -- gateway transaction reference (online payments)
  note TEXT,
  paid_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
INSERT INTO payments_new (id, appointment_id, client_id, staff_id, kind, amount, tip, method, note, paid_at, created_at)
  SELECT id, appointment_id, client_id, staff_id, kind, amount, tip, method, note, paid_at, created_at FROM payments;
DROP TABLE payments;
ALTER TABLE payments_new RENAME TO payments;
CREATE INDEX payments_paid_at ON payments (paid_at);
CREATE INDEX payments_appointment ON payments (appointment_id);
