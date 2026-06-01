-- Add columns for order item options (removed and added ingredients)
ALTER TABLE orders.order_items 
ADD COLUMN IF NOT EXISTS removed_options TEXT,
ADD COLUMN IF NOT EXISTS added_options TEXT;
