import test from "node:test";
import assert from "node:assert/strict";
import { createComplaint, listComplaints, updateComplaint } from "../src/lib/complaints.js";

function mockDb({ complaint = { id: "complaint-1", status: "open" } } = {}) {
  const calls=[];
  return { calls, prepare(sql) { return {
    values:[], bind(...values){this.values=values;return this;},
    async first(){calls.push({sql,values:this.values});return sql.includes("FROM complaints")?complaint:null;},
    async all(){calls.push({sql,values:this.values});return {results:[]};},
    async run(){calls.push({sql,values:this.values});return {success:true};}
  };}};
}
const request=(body)=>new Request("https://portal.example/api/complaints",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
test("customer can create a bounded complaint",async()=>{const DB=mockDb();const r=await createComplaint(request({subject:"Print quality",message:"The printed page is not clear enough."}),{DB},{customer_id:"c1"});assert.equal(r.status,201);assert.equal(DB.calls.some(x=>x.sql.startsWith("INSERT INTO complaints")),true);});
test("complaint rejects too-short details",async()=>{const r=await createComplaint(request({subject:"Help",message:"short"}),{DB:mockDb()},{customer_id:"c1"});assert.equal(r.status,400);});
test("customer complaint list is scoped to the signed-in customer",async()=>{const DB=mockDb();await listComplaints({DB},{role:"customer",customer_id:"c9"});assert.match(DB.calls[0].sql,/WHERE customer_id=\?/);assert.deepEqual(DB.calls[0].values,["c9"]);});
test("non-admin cannot update complaint status",async()=>{const r=await updateComplaint(request({status:"resolved"}),{DB:mockDb()},{role:"customer",customer_id:"c1"},"complaint-1");assert.equal(r.status,403);});
test("admin status update is audited",async()=>{const DB=mockDb();const r=await updateComplaint(request({status:"resolved"}),{DB},{role:"admin",customer_id:"admin-1"},"complaint-1");assert.equal(r.status,200);assert.equal(DB.calls.some(x=>x.sql.includes("complaint_audit_log")),true);});
