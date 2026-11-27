-- old_shop.sql
-- Sample "original" data: 7 tables in a schema called old_shop.
-- Safe to re-run: it only drops and recreates the old_shop schema.

DROP SCHEMA IF EXISTS old_shop CASCADE;
CREATE SCHEMA old_shop;
SET search_path TO old_shop;

-- 1. customers (integer key, 200 rows)
CREATE TABLE customers (
  id            integer PRIMARY KEY,
  full_name     text NOT NULL,
  email         text,
  phone         text,
  is_active     boolean NOT NULL,
  credit_limit  numeric(12,2),
  joined_at     timestamptz NOT NULL,
  preferences   jsonb
);

INSERT INTO customers (id, full_name, email, phone, is_active, credit_limit, joined_at, preferences)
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

-- 2. products (integer key, 150 rows)
CREATE TABLE products (
  id            integer PRIMARY KEY,
  sku           text NOT NULL,
  title         text NOT NULL,
  price         numeric(10,2) NOT NULL,
  stock         integer NOT NULL,
  is_published  boolean NOT NULL,
  attributes    jsonb,
  created_at    timestamptz NOT NULL
);

INSERT INTO products (id, sku, title, price, stock, is_published, attributes, created_at)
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

-- 3. orders (bigint key, 500 rows)
CREATE TABLE orders (
  id            bigint PRIMARY KEY,
  customer_id   integer NOT NULL REFERENCES customers (id),
  status        text NOT NULL,
  total_amount  numeric(12,2) NOT NULL,
  placed_at     timestamptz NOT NULL,
  shipped_at    timestamp,
  notes         text,
  metadata      json
);

INSERT INTO orders (id, customer_id, status, total_amount, placed_at, shipped_at, notes, metadata)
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

-- 4. order_items (bigint key, 1000 rows)
CREATE TABLE order_items (
  id          bigint PRIMARY KEY,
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

-- 5. employees (uuid key, 60 rows)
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

-- 6. invoices (text key, 300 rows)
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

-- 7. reviews (integer key, 400 rows)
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

RESET search_path;
