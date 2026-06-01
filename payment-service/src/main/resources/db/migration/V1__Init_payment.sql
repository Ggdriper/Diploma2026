CREATE TABLE IF NOT EXISTS payment.payments (
    id             UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_id       UUID NOT NULL UNIQUE,
    amount         NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
    status         VARCHAR(50) NOT NULL
                       CHECK (status IN ('PENDING','COMPLETED','FAILED','REFUNDED')),
    transaction_id VARCHAR(255),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_status   ON payment.payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payment.payments(order_id);
