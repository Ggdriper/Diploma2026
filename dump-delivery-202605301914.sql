--
-- PostgreSQL script for existing delivery database
-- Based on current Flyway migrations (V1-V5)
-- Generated: 2026-05-30
--
-- NOTE: Run this on the existing 'delivery' database via DBeaver SQL Editor or psql
--

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Schemas
--

CREATE SCHEMA IF NOT EXISTS auth;
ALTER SCHEMA auth OWNER TO postgres;

CREATE SCHEMA IF NOT EXISTS courier;
ALTER SCHEMA courier OWNER TO postgres;

CREATE SCHEMA IF NOT EXISTS orders;
ALTER SCHEMA orders OWNER TO postgres;

CREATE SCHEMA IF NOT EXISTS payment;
ALTER SCHEMA payment OWNER TO postgres;

--
-- Extensions
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;
COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';

SET default_tablespace = '';
SET default_table_access_method = heap;

--
-- auth schema
--

CREATE TABLE IF NOT EXISTS auth.roles (
    id   BIGSERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);
ALTER TABLE auth.roles OWNER TO postgres;

CREATE TABLE IF NOT EXISTS auth.users (
    id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    first_name    VARCHAR(100) NOT NULL,
    last_name     VARCHAR(100) NOT NULL,
    role          VARCHAR(30) NOT NULL DEFAULT 'USER'
                      CHECK (role IN ('USER','COURIER','ADMIN')),
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE auth.users OWNER TO postgres;

CREATE INDEX IF NOT EXISTS idx_users_email ON auth.users USING btree (email);

--
-- courier schema
--

CREATE TABLE IF NOT EXISTS courier.couriers (
    id                UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id           UUID NOT NULL UNIQUE,
    current_latitude  NUMERIC(9,6),
    current_longitude NUMERIC(9,6),
    is_available      BOOLEAN NOT NULL DEFAULT TRUE,
    rating            NUMERIC(2,1) NOT NULL DEFAULT 5.0
                          CHECK (rating >= 0 AND rating <= 5),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE courier.couriers OWNER TO postgres;

CREATE INDEX IF NOT EXISTS idx_couriers_available    ON courier.couriers USING btree (is_available);
CREATE INDEX IF NOT EXISTS idx_couriers_coordinates  ON courier.couriers USING btree (current_latitude, current_longitude);

--
-- orders schema
--

CREATE TABLE IF NOT EXISTS orders.products (
    id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name         VARCHAR(255) NOT NULL,
    description  TEXT,
    price        NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    image_url    TEXT,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    category     VARCHAR(50),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE orders.products OWNER TO postgres;

CREATE INDEX IF NOT EXISTS idx_products_category ON orders.products USING btree (category);

CREATE TABLE IF NOT EXISTS orders.orders (
    id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id          UUID NOT NULL,
    courier_id       UUID,
    status           VARCHAR(50) NOT NULL
                         CHECK (status IN ('CREATED','PAYMENT_PENDING','PAID','COURIER_ASSIGNED','IN_DELIVERY','DELIVERED','CANCELLED')),
    total_amount     NUMERIC(10,2) NOT NULL CHECK (total_amount >= 0),
    delivery_cost    NUMERIC(10,2) DEFAULT 0,
    delivery_address TEXT NOT NULL,
    latitude         NUMERIC(9,6),
    longitude        NUMERIC(9,6),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE orders.orders OWNER TO postgres;

CREATE INDEX IF NOT EXISTS idx_orders_user_id    ON orders.orders USING btree (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders.orders USING btree (status);
CREATE INDEX IF NOT EXISTS idx_orders_courier_id ON orders.orders USING btree (courier_id);

CREATE TABLE IF NOT EXISTS orders.order_items (
    id                UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_id          UUID NOT NULL REFERENCES orders.orders(id) ON DELETE CASCADE,
    product_id        UUID NOT NULL REFERENCES orders.products(id) ON DELETE RESTRICT,
    quantity          INTEGER NOT NULL CHECK (quantity > 0),
    price_at_purchase NUMERIC(10,2) NOT NULL CHECK (price_at_purchase >= 0),
    removed_options   TEXT,
    added_options     TEXT
);
ALTER TABLE orders.order_items OWNER TO postgres;

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON orders.order_items USING btree (order_id);

CREATE TABLE IF NOT EXISTS orders.order_events (
    id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_id   UUID NOT NULL REFERENCES orders.orders(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    payload    JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE orders.order_events OWNER TO postgres;

CREATE INDEX IF NOT EXISTS idx_order_events_order_id ON orders.order_events USING btree (order_id);

--
-- payment schema
--

CREATE TABLE IF NOT EXISTS payment.payments (
    id             UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_id       UUID NOT NULL UNIQUE,
    amount         NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
    status         VARCHAR(50) NOT NULL
                       CHECK (status IN ('PENDING','COMPLETED','FAILED','REFUNDED')),
    transaction_id VARCHAR(255),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE payment.payments OWNER TO postgres;

CREATE INDEX IF NOT EXISTS idx_payments_status   ON payment.payments USING btree (status);
CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payment.payments USING btree (order_id);

--
-- Seed data: users (from V2__Seed_users.sql)
--

INSERT INTO auth.users (id, email, password_hash, first_name, last_name, role, is_active)
VALUES
  ('d36f6436-f295-423b-bdea-a7d2f2f77257',
   'admin@delivery.com',
   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
   'System', 'Admin', 'ADMIN', TRUE),
  ('6e72bee5-ff64-4c57-b14c-44b799a8c819',
   'user@delivery.com',
   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
   'Ivan', 'Petrov', 'USER', TRUE),
  ('e2b5246f-8fd0-469a-8647-72df42acbf37',
   'courier@delivery.com',
   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
   'Alexey', 'Sidorov', 'COURIER', TRUE)
ON CONFLICT (email) DO UPDATE
  SET password_hash = EXCLUDED.password_hash,
      first_name    = EXCLUDED.first_name,
      last_name     = EXCLUDED.last_name;

--
-- Seed data: couriers (from V2__Seed_couriers.sql)
--

INSERT INTO courier.couriers (id, user_id, current_latitude, current_longitude, is_available, rating)
VALUES ('d9e394d8-4d96-4c27-a5ab-77eee99c8c9c',
        'e2b5246f-8fd0-469a-8647-72df42acbf37',
        43.115500, 131.885500, TRUE, 4.9)
ON CONFLICT (user_id) DO NOTHING;

--
-- Seed data: products (from V4__Seed_products_with_categories.sql)
--

INSERT INTO orders.products (id, name, description, price, image_url, is_available, category) VALUES
  -- Хотдоги
  (gen_random_uuid(), 'Классический хотдог', 'Сочная сосиска в мягкой булочке с кетчупом и горчицей', 280.00, 'https://images.unsplash.com/photo-1612392062126-2f3db5023f3e?w=400', TRUE, 'Хотдоги'),
  (gen_random_uuid(), 'Хотдог с беконом', 'Сосиска обёрнутая беконом, карамелизированный лук, соус BBQ', 350.00, 'https://images.unsplash.com/photo-1542345812-d98b5cd6cf98?w=400', TRUE, 'Хотдоги'),
  (gen_random_uuid(), 'Чикаго хотдог', 'Сосиска, огурец, томаты, перец, лук, горчица, салат', 320.00, 'https://images.unsplash.com/photo-1599599810769-bcde5a160d32?w=400', TRUE, 'Хотдоги'),

  -- Бургеры
  (gen_random_uuid(), 'Классический бургер', 'Говяжья котлета, сыр чеддер, салат, томат, соус', 420.00, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400', TRUE, 'Бургеры'),
  (gen_random_uuid(), 'Двойной чизбургер', 'Две говяжьи котлеты, двойной сыр, бекон, соус', 580.00, 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=400', TRUE, 'Бургеры'),
  (gen_random_uuid(), 'Чикен бургер', 'Хрустящая куриная котлета, coleslaw, соус тартар', 380.00, 'https://images.unsplash.com/photo-1561758033-d8f2384f3f5f?w=400', TRUE, 'Бургеры'),
  (gen_random_uuid(), 'Вегgie бургер', 'Бургер из овощной котлеты, авокадо, свежие овощи', 450.00, 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=400', TRUE, 'Бургеры'),

  -- Боксы с картошкой/фрикадельками
  (gen_random_uuid(), 'Бокс Картошка+Наггетсы', 'Картофель фри + 6 куриных наггетсов, соус на выбор', 450.00, 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?w=400', TRUE, 'Боксы'),
  (gen_random_uuid(), 'Бокс Картошка+Фрикадельки', 'Картофель фри + 5 мясных фрикаделек, соус', 480.00, 'https://images.unsplash.com/photo-1606755962773-ee3466a58c64?w=400', TRUE, 'Боксы'),
  (gen_random_uuid(), 'Детский бокс', 'Мини-бургер, картошка, наггетс, сок, игрушка', 550.00, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400', TRUE, 'Боксы'),
  (gen_random_uuid(), 'ФAMILY бокс', '2 бургера, 2 картошки фри, 6 наггетсов, 2 напитка', 1200.00, 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?w=400', TRUE, 'Боксы'),

  -- Шаурма
  (gen_random_uuid(), 'Классическая шаурма', 'Курица, свежие овощи, чесночный соус в лаваше', 380.00, 'https://images.unsplash.com/photo-1643761554088-69055f521958?w=400', TRUE, 'Шаурма'),
  (gen_random_uuid(), 'Шаурма сырная', 'Курица, много сыра, овощи, фирменный соус', 450.00, 'https://images.unsplash.com/photo-1603360946369-dc9bb6258143?w=400', TRUE, 'Шаурма'),
  (gen_random_uuid(), 'Говяжья шаурма', 'Говядина, овощи, соус ткемали в лаваше', 520.00, 'https://images.unsplash.com/photo-1561651823-34a0658ebc9d?w=400', TRUE, 'Шаурма'),
  (gen_random_uuid(), 'Вегетарианская шаурма', 'Грибы, овощи, хумус, зелень в лаваше', 350.00, 'https://images.unsplash.com/photo-1543339308-43e59d6b73a6?w=400', TRUE, 'Шаурма'),

  -- Биг Доги (большие хотдоги)
  (gen_random_uuid(), 'Биг Дог Классик', 'Двойная сосиска в удлинённой булочке, соус', 450.00, 'https://images.unsplash.com/photo-1542345812-d98b5cd6cf98?w=400', TRUE, 'Биг Доги'),
  (gen_random_uuid(), 'Биг Дог Чиз', 'Двойная сосиска, двойной сыр, бекон, лук', 550.00, 'https://images.unsplash.com/photo-1612392062126-2f3db5023f3e?w=400', TRUE, 'Биг Доги'),
  (gen_random_uuid(), 'Биг Дог BBQ', 'Двойная сосиска, соус BBQ, лук фри, бекон', 580.00, 'https://images.unsplash.com/photo-1599599810769-bcde5a160d32?w=400', TRUE, 'Биг Доги'),

  -- Напитки и добавки
  (gen_random_uuid(), 'Coca-Cola 0.5л', 'Охлаждённая классическая Coca-Cola', 120.00, 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400', TRUE, 'Напитки'),
  (gen_random_uuid(), 'Fanta 0.5л', 'Освежающая апельсиновая Fanta', 120.00, 'https://images.unsplash.com/photo-1624517452488-181783f3c891?w=400', TRUE, 'Напитки'),
  (gen_random_uuid(), 'Sprite 0.5л', 'Освежающая Sprite с лимоном и лаймом', 120.00, 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400', TRUE, 'Напитки'),
  (gen_random_uuid(), 'Молочный коктейль', 'Густой молочный коктейль (ваниль/шоколад/клубника)', 250.00, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=400', TRUE, 'Напитки'),
  (gen_random_uuid(), 'Картофель фри большой', 'Большая порция золотистой картошки фри', 220.00, 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?w=400', TRUE, 'Добавки'),
  (gen_random_uuid(), 'Луковые кольца', 'Хрустящие луковые кольца в панировке', 280.00, 'https://images.unsplash.com/photo-1639024471283-03518883512d?w=400', TRUE, 'Добавки'),
  (gen_random_uuid(), 'Сырные палочки', '5 сырных палочек моцареллы с соусом', 350.00, 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=400', TRUE, 'Добавки');
