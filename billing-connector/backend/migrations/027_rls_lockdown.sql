-- Migration 027: Lock down Supabase tables with Row Level Security (RLS)
-- Purpose: Prevent the public anon key from reading/modifying orders, customers,
-- or company settings directly. Only the server-side proxy (service_role) or
-- authenticated website users accessing their own rows should be permitted.

-- 1. Enable RLS on all sensitive tables
ALTER TABLE IF EXISTS orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS offline_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS products ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS categories ENABLE ROW LEVEL SECURITY;

-- 2. Revoke blanket anon write access and restrict anon reads to public storefront catalog
REVOKE ALL ON TABLE orders FROM anon;
REVOKE ALL ON TABLE order_items FROM anon;
REVOKE ALL ON TABLE offline_customers FROM anon;
REVOKE ALL ON TABLE payment_transactions FROM anon;

-- Public storefront catalog & non-secret company branding read policies (anon + authenticated)
DROP POLICY IF EXISTS "public_read_published_products" ON products;
CREATE POLICY "public_read_published_products"
  ON products FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "public_read_product_variants" ON product_variants;
CREATE POLICY "public_read_product_variants"
  ON product_variants FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "public_read_categories" ON categories;
CREATE POLICY "public_read_categories"
  ON categories FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "public_read_company_settings" ON company_settings;
CREATE POLICY "public_read_company_settings"
  ON company_settings FOR SELECT
  TO anon, authenticated
  USING (true);

-- Website authenticated users can read ONLY their own orders and order items
DROP POLICY IF EXISTS "users_read_own_orders" ON orders;
CREATE POLICY "users_read_own_orders"
  ON orders FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_read_own_order_items" ON order_items;
CREATE POLICY "users_read_own_order_items"
  ON order_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id AND o.user_id = auth.uid()
    )
  );

-- Note: service_role automatically bypasses RLS and must ONLY be used inside server-proxy.
