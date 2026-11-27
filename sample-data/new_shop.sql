-- new_shop.sql
-- Sample "migrated" data: the same 7 tables in a schema called new_shop, as if a migration
-- had renamed some tables and columns. Some rows are then deliberately damaged so the
-- checker has something to find. Safe to re-run: it only drops and recreates new_shop.

DROP SCHEMA IF EXISTS new_shop CASCADE;
CREATE SCHEMA new_shop;
SET search_path TO new_shop;

-- 1. customers -> clients (renamed table; full_name -> name, phone -> mobile)
CREATE TABLE clients (
  id            integer PRIMARY KEY,
  name          text NOT NULL,
  email         text,
  mobile        text,
  is_active     boolean NOT NULL,
  credit_limit  numeric(12,2),
  joined_at     timestamptz NOT NULL,
  preferences   jsonb
);

INSERT INTO clients (id, name, email, mobile, is_active, credit_limit, joined_at, preferences)
SELECT
  i,
  'Customer ' || i,
  'customer' || i || '@example.com',
  '+91' || (9000000000 + (i * 7919) % 99999999),
  (i % 5) <> 0,
  ((i * 37) % 9500 + 500) / 100.0,
  timestamptz '2024-01-01 00:00:00+00' + (i * interval '7 hours'),
  jsonb_build_object(
    'newsletter', (i % 2) = 0,
    'theme', CASE WHEN (i % 3) = 0 THEN 'dark' ELSE 'light' END,
    'tags', jsonb_build_array('t' || (i % 4), 'k' || (i % 7))
  )
FROM generate_series(1, 200) AS i;

-- 2. products -> items (renamed table; title -> name, price -> unit_price with 3 decimals)
CREATE TABLE items (
  id            integer PRIMARY KEY,
  sku           text NOT NULL,
  name          text NOT NULL,
  unit_price    numeric(10,3) NOT NULL,
  stock         integer NOT NULL,
  is_published  boolean NOT NULL,
  attributes    jsonb,
  created_at    timestamptz NOT NULL
);

INSERT INTO items (id, sku, name, unit_price, stock, is_published, attributes, created_at)
SELECT
  i,
  'SKU-' || lpad(i::text, 5, '0'),
  'Product ' || i,
  ((i * 53) % 49000 + 1000) / 100.0,
  (i * 13) % 500,
  (i % 7) <> 0,
  jsonb_build_object(
    'color', (ARRAY['red', 'green', 'blue', 'black'])[(i % 4) + 1],
    'weight_kg', ((i % 20) + 1) / 4.0,
    'dimensions', jsonb_build_object('w', (i % 30) + 5, 'h', (i % 12) + 3)
  ),
  timestamptz '2023-06-01 00:00:00+00' + (i * interval '1 day')
FROM generate_series(1, 150) AS i;

-- 3. orders -> orders (same table name; total_amount -> grand_total)
CREATE TABLE orders (
  id            bigint PRIMARY KEY,
  customer_id   integer NOT NULL,
  status        text NOT NULL,
  grand_total   numeric(12,2) NOT NULL,
  placed_at     timestamptz NOT NULL,
  shipped_at    timestamp,
  notes         text,
  metadata      json
);

INSERT INTO orders (id, customer_id, status, grand_total, placed_at, shipped_at, notes, metadata)
SELECT
  (1000 + i)::bigint,
  (i % 200) + 1,
  (ARRAY['pending', 'paid', 'shipped', 'delivered', 'cancelled'])[(i % 5) + 1],
  ((i * 97) % 99000 + 1000) / 100.0,
  timestamptz '2024-02-01 00:00:00+00' + (i * interval '45 minutes'),
  CASE WHEN (i % 5) >= 2 THEN timestamp '2024-02-02 09:30:00' + (i * interval '45 minutes') ELSE NULL END,
  CASE WHEN (i % 10) = 0 THEN 'Gift wrap' ELSE NULL END,
  json_build_object(
    'source', CASE WHEN (i % 2) = 0 THEN 'web' ELSE 'app' END,
    'coupon', CASE WHEN (i % 9) = 0 THEN 'SAVE10' ELSE NULL END
  )
FROM generate_series(1, 500) AS i;

-- 4. order_items (no primary key here, which is how duplicates can sneak in)
CREATE TABLE order_items (
  id          bigint NOT NULL,
  order_id    bigint NOT NULL,
  product_id  integer NOT NULL,
  quantity    integer NOT NULL,
  unit_price  numeric(10,2) NOT NULL,
  discount    numeric(5,2) NOT NULL
);

INSERT INTO order_items (id, order_id, product_id, quantity, unit_price, discount)
SELECT
  i,
  1000 + (i % 500) + 1,
  (i % 150) + 1,
  (i % 5) + 1,
  ((i * 53) % 49000 + 1000) / 100.0,
  (i % 4) * 2.5
FROM generate_series(1, 1000) AS i;

-- 5. employees (unchanged structure)
CREATE TABLE employees (
  id             uuid PRIMARY KEY,
  employee_code  text NOT NULL,
  first_name     text NOT NULL,
  last_name      text NOT NULL,
  department     text NOT NULL,
  salary         numeric(12,2) NOT NULL,
  hired_on       date NOT NULL,
  is_manager     boolean NOT NULL,
  skills         jsonb
);

INSERT INTO employees (id, employee_code, first_name, last_name, department, salary, hired_on, is_manager, skills)
SELECT
  md5('employee-' || i)::uuid,
  'EMP-' || lpad(i::text, 4, '0'),
  'First' || i,
  'Last' || i,
  (ARRAY['Engineering', 'Sales', 'Support', 'Finance'])[(i % 4) + 1],
  30000 + (i * 1237) % 70000,
  date '2020-01-01' + (i * 11),
  (i % 10) = 0,
  jsonb_build_array('sql', 'node', 'k' || (i % 3))
FROM generate_series(1, 60) AS i;

-- 6. invoices (unchanged structure)
CREATE TABLE invoices (
  invoice_no  text PRIMARY KEY,
  order_id    bigint NOT NULL,
  amount_due  numeric(12,2) NOT NULL,
  paid        boolean NOT NULL,
  due_date    date NOT NULL,
  issued_at   timestamptz NOT NULL
);

INSERT INTO invoices (invoice_no, order_id, amount_due, paid, due_date, issued_at)
SELECT
  'INV-' || lpad(i::text, 5, '0'),
  (1000 + i)::bigint,
  ((i * 97) % 99000 + 1000) / 100.0,
  (i % 3) = 0,
  date '2024-03-01' + (i % 60),
  timestamptz '2024-02-15 08:00:00+00' + (i * interval '2 hours')
FROM generate_series(1, 300) AS i;

-- 7. reviews (unchanged and left untouched: this one should pass)
CREATE TABLE reviews (
  id           integer PRIMARY KEY,
  product_id   integer NOT NULL,
  customer_id  integer NOT NULL,
  rating       integer NOT NULL,
  comment      text,
  created_at   timestamptz NOT NULL
);

INSERT INTO reviews (id, product_id, customer_id, rating, comment, created_at)
SELECT
  i,
  (i % 150) + 1,
  (i % 200) + 1,
  (i % 5) + 1,
  CASE WHEN (i % 4) = 0 THEN NULL ELSE 'Review text number ' || i END,
  timestamptz '2024-04-01 00:00:00+00' + (i * interval '3 hours')
FROM generate_series(1, 400) AS i;

-- ---------------------------------------------------------------------------
-- Deliberate damage (this is what the checker should find)
-- ---------------------------------------------------------------------------

-- clients: 3 missing rows, 1 extra row, 4 changed values
DELETE FROM clients WHERE id IN (10, 55, 120);
UPDATE clients SET name = 'Custmer 7' WHERE id = 7;
UPDATE clients SET email = NULL WHERE id = 21;
UPDATE clients SET credit_limit = credit_limit + 100 WHERE id IN (30, 31);
INSERT INTO clients (id, name, email, mobile, is_active, credit_limit, joined_at, preferences)
VALUES (9001, 'Ghost Client', 'ghost@example.com', '+910000000000', true, 0, now(), '{}'::jsonb);

-- items: 7 changed values (the 3-decimal price column on its own is NOT a difference)
UPDATE items SET unit_price = unit_price * 1.10 WHERE id IN (5, 6, 7, 8, 9);
UPDATE items SET is_published = NOT is_published WHERE id = 40;
UPDATE items SET attributes = jsonb_set(attributes, '{color}', '"purple"') WHERE id = 77;

-- orders: 5 missing rows, 6 changed values
DELETE FROM orders WHERE id IN (1010, 1020, 1030, 1040, 1050);
UPDATE orders SET placed_at = placed_at + interval '1 second' WHERE id IN (1100, 1101, 1102, 1103);
UPDATE orders SET status = 'cancelled' WHERE id IN (1200, 1201);

-- order_items: 2 missing rows and 2 duplicated keys (the row count still equals the source)
DELETE FROM order_items WHERE id IN (100, 200);
INSERT INTO order_items SELECT * FROM order_items WHERE id IN (15, 16);

-- employees: 3 changed values
UPDATE employees SET salary = salary + 5000 WHERE employee_code = 'EMP-0007';
UPDATE employees SET hired_on = hired_on + 1 WHERE employee_code = 'EMP-0015';
UPDATE employees SET skills = skills || '"extra"'::jsonb WHERE employee_code = 'EMP-0033';

-- invoices: 1 missing row, 3 changed values
UPDATE invoices SET paid = NOT paid WHERE invoice_no IN ('INV-00010', 'INV-00020', 'INV-00030');
DELETE FROM invoices WHERE invoice_no = 'INV-00250';

RESET search_path;
