-- Alma Nails Spa: initial schema (Cloudflare D1 / SQLite).
-- Conventions:
--   * ids are TEXT (random UUIDs created by the Worker, or readable slugs for seed rows).
--   * money is INTEGER in Colombian pesos (no decimals).
--   * instants are TEXT ISO-8601 in UTC ("2026-12-19T20:00:00.000Z").
--   * working hours are minutes since local midnight (America/Bogota, UTC-5, no DST).
--   * NULL price means "Precio a consultar".

-- ---------------------------------------------------------------- team
-- Everyone who works at the spa. Nail artists take appointments; reception and the owner may not.
CREATE TABLE staff (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'reception', 'artist')),
  title TEXT,                                      -- "Manicurista", "Especialista en pedicure"…
  color TEXT NOT NULL DEFAULT '#8e3b2e',           -- agenda color
  phone TEXT,
  bio TEXT,
  photo_key TEXT,
  -- Pay: commission on what her services bring in, a fixed salary, or both.
  pay_mode TEXT NOT NULL DEFAULT 'commission' CHECK (pay_mode IN ('commission', 'salary', 'mixed')),
  commission_pct INTEGER NOT NULL DEFAULT 0 CHECK (commission_pct BETWEEN 0 AND 100),
  product_commission_pct INTEGER NOT NULL DEFAULT 0 CHECK (product_commission_pct BETWEEN 0 AND 100),
  base_salary INTEGER NOT NULL DEFAULT 0,          -- per month
  takes_bookings INTEGER NOT NULL DEFAULT 1,       -- shows in the agenda and on the booking page
  service_ids TEXT NOT NULL DEFAULT '[]',          -- JSON: services she does ([] = all)
  work_days TEXT NOT NULL DEFAULT '[1,2,3,4,5,6]', -- JSON weekdays (0 = Sunday)
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- ---------------------------------------------------------------- auth
-- Login accounts. role decides what each person sees: owner (everything), reception, artist (only her own work).
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  pin_hash TEXT,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'reception', 'artist')),
  staff_id TEXT REFERENCES staff (id) ON DELETE SET NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  user_agent TEXT
);
CREATE INDEX sessions_expires ON sessions (expires_at);

CREATE TABLE login_attempts (
  ip TEXT PRIMARY KEY,
  fails INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);

-- ---------------------------------------------------------------- settings
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- ---------------------------------------------------------------- schedule
-- Opening hours of the spa. Each artist works these hours on her own work days.
CREATE TABLE working_hours (
  id TEXT PRIMARY KEY,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6), -- 0 = Sunday
  start_min INTEGER NOT NULL CHECK (start_min BETWEEN 0 AND 1440),
  end_min INTEGER NOT NULL CHECK (end_min BETWEEN 0 AND 1440),
  CHECK (end_min > start_min)
);
CREATE INDEX working_hours_weekday ON working_hours (weekday);

-- staff_id NULL = the whole spa is closed; otherwise only that person is off.
CREATE TABLE time_off (
  id TEXT PRIMARY KEY,
  staff_id TEXT REFERENCES staff (id) ON DELETE CASCADE,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'block' CHECK (kind IN ('block', 'lunch', 'day_off', 'vacation', 'personal')),
  note TEXT,
  created_at TEXT NOT NULL,
  CHECK (ends_at > starts_at)
);
CREATE INDEX time_off_range ON time_off (starts_at, ends_at);

CREATE TABLE holiday_overrides (
  day TEXT PRIMARY KEY,
  works INTEGER NOT NULL DEFAULT 1
);

-- ---------------------------------------------------------------- catalog
CREATE TABLE service_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE services (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES service_categories (id),
  kind TEXT NOT NULL DEFAULT 'service' CHECK (kind IN ('service', 'addon')),
  name TEXT NOT NULL,
  description TEXT,
  price INTEGER CHECK (price IS NULL OR price >= 0),
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  duration_confirmed INTEGER NOT NULL DEFAULT 1,
  retouch_days INTEGER,
  bookable_online INTEGER NOT NULL DEFAULT 1,
  deposit_rule TEXT NOT NULL DEFAULT 'inherit' CHECK (deposit_rule IN ('inherit', 'always', 'never')),
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX services_category ON services (category_id, sort);

CREATE TABLE service_photos (
  id TEXT PRIMARY KEY,
  service_id TEXT NOT NULL REFERENCES services (id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE gallery (
  id TEXT PRIMARY KEY,
  r2_key TEXT NOT NULL,
  caption TEXT,
  service_id TEXT REFERENCES services (id) ON DELETE SET NULL,
  staff_id TEXT REFERENCES staff (id) ON DELETE SET NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  width INTEGER,
  height INTEGER,
  bytes INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX gallery_sort ON gallery (sort);

-- ---------------------------------------------------------------- clients
CREATE TABLE clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  birthday TEXT,
  notes TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  deposit_rule TEXT NOT NULL DEFAULT 'inherit' CHECK (deposit_rule IN ('inherit', 'always', 'never')),
  preferred_staff_id TEXT REFERENCES staff (id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'admin' CHECK (source IN ('admin', 'online', 'import')),
  search TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX clients_search ON clients (search);
CREATE INDEX clients_birthday ON clients (birthday);

-- ---------------------------------------------------------------- appointments
CREATE TABLE appointments (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients (id),
  staff_id TEXT REFERENCES staff (id) ON DELETE SET NULL,
  staff_requested INTEGER NOT NULL DEFAULT 0,       -- 1 = the client chose this artist
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,                             -- includes the cleanup buffer
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'arrived', 'completed', 'no_show', 'cancelled')),
  source TEXT NOT NULL DEFAULT 'admin' CHECK (source IN ('admin', 'online')),
  expected_total INTEGER,
  client_note TEXT,
  internal_note TEXT,
  complimentary INTEGER NOT NULL DEFAULT 0,
  deposit_required INTEGER NOT NULL DEFAULT 0,
  deposit_amount INTEGER,
  deposit_status TEXT NOT NULL DEFAULT 'none' CHECK (deposit_status IN ('none', 'pending', 'received', 'refunded', 'forfeited')),
  deposit_proof_key TEXT,
  public_token TEXT NOT NULL UNIQUE,
  cancel_reason TEXT,
  cancelled_by TEXT CHECK (cancelled_by IS NULL OR cancelled_by IN ('owner', 'client')),
  confirmed_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (ends_at > starts_at)
);
CREATE INDEX appointments_range ON appointments (starts_at, ends_at);
CREATE INDEX appointments_client ON appointments (client_id, starts_at);
CREATE INDEX appointments_status ON appointments (status, starts_at);
CREATE INDEX appointments_staff ON appointments (staff_id, starts_at);

CREATE TABLE appointment_services (
  appointment_id TEXT NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
  service_id TEXT REFERENCES services (id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'service',
  price INTEGER,
  duration_min INTEGER NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (appointment_id, sort)
);
CREATE INDEX appointment_services_service ON appointment_services (service_id);

CREATE TABLE appointment_photos (
  id TEXT PRIMARY KEY,
  appointment_id TEXT NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
  client_id TEXT REFERENCES clients (id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'result' CHECK (kind IN ('result', 'reference')),
  bytes INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX appointment_photos_appointment ON appointment_photos (appointment_id, kind);
CREATE INDEX appointment_photos_client ON appointment_photos (client_id);

CREATE TABLE message_log (
  id TEXT PRIMARY KEY,
  template TEXT NOT NULL,
  client_id TEXT REFERENCES clients (id) ON DELETE CASCADE,
  appointment_id TEXT REFERENCES appointments (id) ON DELETE CASCADE,
  sent_at TEXT NOT NULL
);
CREATE INDEX message_log_appointment ON message_log (appointment_id, template);
CREATE INDEX message_log_client ON message_log (client_id, template, sent_at);

-- ---------------------------------------------------------------- money
CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  appointment_id TEXT REFERENCES appointments (id) ON DELETE SET NULL,
  client_id TEXT REFERENCES clients (id) ON DELETE SET NULL,
  staff_id TEXT REFERENCES staff (id) ON DELETE SET NULL, -- who did the service (for commissions)
  kind TEXT NOT NULL DEFAULT 'service' CHECK (kind IN ('service', 'deposit', 'refund')),
  amount INTEGER NOT NULL,
  tip INTEGER NOT NULL DEFAULT 0,
  method TEXT NOT NULL CHECK (method IN ('cash', 'nequi', 'daviplata', 'transfer', 'card', 'other')),
  note TEXT,
  paid_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX payments_paid_at ON payments (paid_at);
CREATE INDEX payments_appointment ON payments (appointment_id);

CREATE TABLE expenses (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('supplies', 'rent', 'utilities', 'transport', 'training', 'equipment', 'payroll', 'products', 'other')),
  description TEXT,
  amount INTEGER NOT NULL CHECK (amount > 0),
  spent_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX expenses_spent_at ON expenses (spent_at);

CREATE TABLE other_income (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('external_work', 'product_sale', 'class', 'other')),
  description TEXT,
  amount INTEGER NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL CHECK (method IN ('cash', 'nequi', 'daviplata', 'transfer', 'card', 'other')),
  received_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX other_income_received_at ON other_income (received_at);

-- Advances ("vales"), bonuses, deductions and settlements paid to the team.
CREATE TABLE staff_payouts (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('advance', 'bonus', 'deduction', 'settlement')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  period_from TEXT,                                  -- YYYY-MM-DD (settlements)
  period_to TEXT,
  method TEXT NOT NULL DEFAULT 'cash',
  note TEXT,
  expense_id TEXT REFERENCES expenses (id) ON DELETE SET NULL,
  paid_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX staff_payouts_staff ON staff_payouts (staff_id, paid_at);

-- ---------------------------------------------------------------- inventory
-- Supplies: what the team uses (polish, files, acetone…).
CREATE TABLE supplies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  unit TEXT NOT NULL DEFAULT 'unidad',
  stock REAL NOT NULL DEFAULT 0,
  min_stock REAL NOT NULL DEFAULT 0,
  unit_cost INTEGER,
  supplier TEXT,
  notes TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE supply_movements (
  id TEXT PRIMARY KEY,
  supply_id TEXT NOT NULL REFERENCES supplies (id) ON DELETE CASCADE,
  qty REAL NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('purchase', 'use', 'adjust')),
  staff_id TEXT REFERENCES staff (id) ON DELETE SET NULL,
  expense_id TEXT REFERENCES expenses (id) ON DELETE SET NULL,
  note TEXT,
  at TEXT NOT NULL
);
CREATE INDEX supply_movements_supply ON supply_movements (supply_id, at);

-- Products: what the spa sells at the front desk (oils, creams, gift kits…).
CREATE TABLE products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT,
  category TEXT,
  sku TEXT,
  price INTEGER NOT NULL CHECK (price >= 0),
  cost INTEGER,
  stock INTEGER NOT NULL DEFAULT 0,
  min_stock INTEGER NOT NULL DEFAULT 0,
  photo_key TEXT,
  description TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE product_sales (
  id TEXT PRIMARY KEY,
  client_id TEXT REFERENCES clients (id) ON DELETE SET NULL,
  staff_id TEXT REFERENCES staff (id) ON DELETE SET NULL,   -- who sold it (product commission)
  appointment_id TEXT REFERENCES appointments (id) ON DELETE SET NULL,
  total INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  method TEXT NOT NULL CHECK (method IN ('cash', 'nequi', 'daviplata', 'transfer', 'card', 'other')),
  note TEXT,
  sold_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX product_sales_sold_at ON product_sales (sold_at);

CREATE TABLE product_sale_items (
  sale_id TEXT NOT NULL REFERENCES product_sales (id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products (id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price INTEGER NOT NULL,
  unit_cost INTEGER,
  PRIMARY KEY (sale_id, name)
);

CREATE TABLE product_movements (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  qty INTEGER NOT NULL,                              -- + purchase/return, - sale/internal use
  reason TEXT NOT NULL CHECK (reason IN ('purchase', 'sale', 'adjust', 'return', 'internal')),
  sale_id TEXT REFERENCES product_sales (id) ON DELETE SET NULL,
  expense_id TEXT REFERENCES expenses (id) ON DELETE SET NULL,
  note TEXT,
  at TEXT NOT NULL
);
CREATE INDEX product_movements_product ON product_movements (product_id, at);

-- ---------------------------------------------------------------- waitlist, notifications & visits
CREATE TABLE waitlist (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  day TEXT NOT NULL,
  service_ids TEXT NOT NULL DEFAULT '[]',
  note TEXT,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'notified', 'booked', 'closed')),
  created_at TEXT NOT NULL
);
CREATE INDEX waitlist_day ON waitlist (day, status);

-- One row per device where someone turned on notifications.
CREATE TABLE push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users (id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  device TEXT,
  created_at TEXT NOT NULL
);

-- In-app notification center (the bell). Everything that is pushed is also saved here.
-- audience: 'managers' (owner + reception), 'all', or 'staff' with staff_id.
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  url TEXT,
  audience TEXT NOT NULL DEFAULT 'managers' CHECK (audience IN ('managers', 'all', 'staff')),
  staff_id TEXT REFERENCES staff (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
CREATE INDEX notifications_created ON notifications (created_at);

CREATE TABLE notification_reads (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  last_read_at TEXT NOT NULL,
  PRIMARY KEY (user_id)
);

CREATE TABLE visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  day TEXT NOT NULL,
  visitor TEXT NOT NULL,
  event TEXT NOT NULL,
  path TEXT,
  detail TEXT,
  source TEXT,
  city TEXT,
  region TEXT,
  country TEXT,
  device TEXT
);
CREATE INDEX visits_day_event ON visits (day, event);
