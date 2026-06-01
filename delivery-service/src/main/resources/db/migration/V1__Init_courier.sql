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

CREATE INDEX IF NOT EXISTS idx_couriers_available    ON courier.couriers(is_available);
CREATE INDEX IF NOT EXISTS idx_couriers_coordinates  ON courier.couriers(current_latitude, current_longitude);
