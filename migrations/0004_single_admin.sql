CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_single_admin ON customers(role) WHERE role='admin';
