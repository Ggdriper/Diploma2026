-- Add category column to products table
ALTER TABLE orders.products ADD COLUMN IF NOT EXISTS category VARCHAR(50);

-- Create index for category filtering
CREATE INDEX IF NOT EXISTS idx_products_category ON orders.products(category);
