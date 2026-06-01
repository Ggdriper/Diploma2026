CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS orders.products (
    id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name         VARCHAR(255) NOT NULL,
    description  TEXT,
    price        NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    image_url    TEXT,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

CREATE TABLE IF NOT EXISTS orders.order_items (
    id                UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_id          UUID NOT NULL REFERENCES orders.orders(id) ON DELETE CASCADE,
    product_id        UUID NOT NULL REFERENCES orders.products(id) ON DELETE RESTRICT,
    quantity          INTEGER NOT NULL CHECK (quantity > 0),
    price_at_purchase NUMERIC(10,2) NOT NULL CHECK (price_at_purchase >= 0)
);

CREATE TABLE IF NOT EXISTS orders.order_events (
    id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_id   UUID NOT NULL REFERENCES orders.orders(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    payload    JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id    ON orders.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_courier_id ON orders.orders(courier_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON orders.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_events_order_id   ON orders.order_events(order_id);
