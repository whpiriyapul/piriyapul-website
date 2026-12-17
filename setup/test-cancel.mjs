import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { createHash } from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(
  "create schema extensions; create extension pgcrypto with schema extensions; create role anon;create role authenticated;",
);
const initial = fs
  .readFileSync("setup/schema.sql", "utf8")
  .split("create function")[0]
  .replace("CATALOG", '[{"id":"A","stock":20},{"id":"B","stock":40}]')
  .replace(
    "alter publication supabase_realtime add table public.pyp_signal;",
    "commit;",
  );
await db.exec(initial);
const digest = (
  await db.query(
    "select extensions.crypt('test-only',extensions.gen_salt('bf',4)) as d",
  )
).rows[0].d;
const sql = fs
  .readFileSync("setup/cancel.sql", "utf8")
  .replaceAll("INVITE_HASH", createHash("sha256").update("test").digest("hex"))
  .replace("ADMIN_DIGEST", () => digest);
await db.exec(sql);
await db.exec("set role anon");
const req = crypto.randomUUID();
const book = async (id = crypto.randomUUID()) =>
  (
    await db.query("select public.pyp_book('test','811',$1,$2) as seq", [
      id,
      { A: 3, B: 5 },
    ])
  ).rows[0].seq;
const cancel = async (pass, link = "test") =>
  (await db.query("select public.pyp_cancel($1,1,$2) as result", [link, pass]))
    .rows[0].result;
const read = async () =>
  (await db.query("select public.pyp_list('test','811') as data")).rows[0].data;
assert.equal(await book(req), 1);
assert.equal(await book(), 2);
assert.equal(await cancel("test-only", "invalid"), "denied");
assert.equal(await cancel("wrong"), "denied");
assert.equal((await read()).orders.length, 2);
assert.equal(await cancel("test-only"), "ok");
assert.equal(await cancel("test-only"), "missing");
await assert.rejects(book(req), /cancelled/);
const info = await read();
assert.deepEqual(
  info.orders.map((x) => x.seq),
  [2],
);
assert.equal(info.version, 3);
assert.deepEqual(
  info.products.map((x) => x.booked),
  [3, 5],
);
assert.equal(await book(), 3);
for (let i = 0; i < 4; i++) assert.equal(await cancel("wrong"), "denied");
assert.equal(await cancel("wrong"), "locked");
assert.equal(await cancel("test-only"), "locked");
await assert.rejects(
  db.query("select * from pyp.admin_guard"),
  /permission denied/,
);
await db.exec("reset role");
assert.equal(
  (await db.query("select seq from pyp.orders where cancelled_at is not null"))
    .rows[0].seq,
  1,
);
console.log(
  "OK: authorization, lockout, archive, stock, idempotency, version, sequence",
);
await db.exec(fs.readFileSync("setup/notes.sql","utf8").replaceAll("INVITE_HASH",createHash("sha256").update("test").digest("hex")))
await db.exec("set role anon")
const beforeNotes=await read()
assert.equal(beforeNotes.orders[0].note,"")
assert.deepEqual(beforeNotes.orders[0].line_notes,{})
const uid=crypto.randomUUID()
const withNotes=async(note,items)=> (await db.query("select public.pyp_book_notes('test','811',$1,$2,$3,$4) as seq",[uid,{A:1,B:1},note,items])).rows[0].seq
await assert.rejects(withNotes("x".repeat(501),{}),/invalid_notes/)
await assert.rejects(withNotes("",{C:"other"}),/invalid_notes/)
await assert.rejects(withNotes("",{A:"x".repeat(201)}),/invalid_notes/)
assert.deepEqual(await read(),beforeNotes)
for(let i=0;i<2;i++)assert.equal(await withNotes("ส่งพร้อมกัน",{B:"แยกกล่อง"}),4)
await assert.rejects(withNotes("ต่างกัน",{}),/conflict/)
const last=(await read()).orders.at(-1)
assert.equal(last.note,"ส่งพร้อมกัน")
assert.deepEqual(last.line_notes,{B:"แยกกล่อง"})
assert.equal(await book(),5)
console.log("OK: notes, validation, duplicate, legacy clients")
await db.exec("reset role; update pyp.admin_guard set blocked_until=null,failures=0");
for (const file of ["product-status","manager-session","manager-stock"]) {
  await db.exec(fs.readFileSync("setup/"+file+".sql","utf8").replaceAll("INVITE_HASH",createHash("sha256").update("test").digest("hex")));
}
await db.exec("set role anon");
const token=(await db.query("select public.pyp_manager_login('test','test-only') as s")).rows[0].s.token;
const stock=async (old,n,t=token)=>(await db.query("select public.pyp_manager_stock('test','A',$1,$2,$3) as result",[old,n,t])).rows[0].result;
const initialStock=await read();
assert.equal(await stock(20,40,"bad"),"expired");
assert.equal(await stock(20,-1),"invalid");
assert.equal(await stock(20,9),"booked");
assert.deepEqual(await read(),initialStock);
assert.equal(await stock(20,40),"ok");
assert.equal(await stock(20,25),"changed");
assert.equal(await stock(40,10),"ok");
const result=await read();
assert.deepEqual(result.products[0],{...initialStock.products[0],stock:10});
assert.deepEqual(result.orders,initialStock.orders);
assert.equal(result.version,initialStock.version+2);
await assert.rejects(book(),/stock/);
console.log("OK: stock, booked limit, authorization, stale edits, orders");
await db.close();
