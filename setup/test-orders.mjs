import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec("create role anon;create role authenticated;");
const token = "test";
const sql = fs
  .readFileSync("setup/schema.sql", "utf8")
  .replace("CATALOG", fs.readFileSync("setup/catalog.json", "utf8"))
  .replace(
    "alter publication supabase_realtime add table public.pyp_signal;",
    "",
  );
await db.exec(sql);
await db.exec("set role anon");
const req = crypto.randomUUID();
const book = async (code, cart, id = crypto.randomUUID()) =>
  (await db.query("select public.pyp_book($1,$2,$3) as seq", [code, id, cart]))
    .rows[0].seq;
const lines = { 62757998: 10, 64775140: 5 };
assert.equal(await book("811", lines, req), 1);
assert.equal(await book("811", lines, req), 1);
await assert.rejects(book("812", { 62757998: 5, 64775140: 600 }), /stock/);
await assert.rejects(book("812", { 62757998: -5 }), /invalid/);
const results = await Promise.allSettled(
  ["812", "813"].map((c) => book(c, { 62757998: 390 })),
);
assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
const { products, orders } = (
  await db.query("select public.pyp_list('811') as data")
).rows[0].data;
assert.equal(products[0].booked, 400);
assert.equal(products[13].booked, 5);
assert.deepEqual(
  orders.map((o) => o.seq),
  [1, 2],
);
console.log(
  "OK: retry, atomic rollback, invalid quantity, last stock, sequence",
);
await db.close();
