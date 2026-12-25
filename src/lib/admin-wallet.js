export async function getAdminWalletOverview(env) {
  const [services, customers, wallet] = await Promise.all([
    env.DB.prepare("SELECT service_code, display_name, admin_portal_fee_paise, external_cost_note FROM service_catalog WHERE enabled=1 ORDER BY display_name").all(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM customers WHERE role='customer'").first(),
    env.DB.prepare("SELECT COALESCE(SUM(amount_paise),0) AS total FROM wallet_ledger WHERE status='posted'").first()
  ]);
  const rows = services.results || [];
  // The database constraint enforces admin_portal_fee_paise = 0; fail closed if schema/data drift.
  if (rows.some(row => row.admin_portal_fee_paise !== 0)) {
    return Response.json({ error: "Admin service-fee policy verification failed." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return Response.json({
    admin_service_fee_paise: 0,
    customer_count: customers?.total || 0,
    customer_wallet_total_paise: wallet?.total || 0,
    top_up_enabled: false,
    services: rows.map(row => ({ service_code: row.service_code, display_name: row.display_name, admin_portal_fee_paise: row.admin_portal_fee_paise, external_cost_note: row.external_cost_note }))
  }, { headers: { "Cache-Control": "no-store" } });
}
