import test from "node:test";
import assert from "node:assert/strict";
import { getAdminWalletOverview } from "../src/lib/admin-wallet.js";
function mockDb({fee=0}={}){return {prepare(sql){return {async all(){return {results:[{service_code:"pan",display_name:"PAN Card Services",admin_portal_fee_paise:fee,external_cost_note:"Provider fees may apply."}]}},async first(){if(sql.includes("COUNT(*)"))return {total:4};return {total:12500};}};}};}
test("Admin wallet overview reports zero admin fees and read-only customer wallet totals",async()=>{const response=await getAdminWalletOverview({DB:mockDb()});assert.equal(response.status,200);assert.deepEqual(await response.json(),{admin_service_fee_paise:0,customer_count:4,customer_wallet_total_paise:12500,top_up_enabled:false,services:[{service_code:"pan",display_name:"PAN Card Services",admin_portal_fee_paise:0,external_cost_note:"Provider fees may apply."}]});});
test("Admin wallet overview fails closed if any admin fee is non-zero",async()=>{const response=await getAdminWalletOverview({DB:mockDb({fee:100})});assert.equal(response.status,503);});
