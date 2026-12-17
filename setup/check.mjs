import fs from "node:fs";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
const [url, api] = fs
  .readFileSync("db.js", "utf8")
  .match(/https:\/\/[a-z]+\.supabase\.co|sb_publishable_[a-zA-Z0-9_-]+/g);
const db = createClient(url, api);
const invite = fs.readFileSync("setup/invite.txt", "utf8").trim();
const get = async (invite, sales_code) => {
  const { data, error } = await db.rpc("pyp_list", { invite, sales_code });
  assert.ifError(error);
  return data;
};
assert.equal(await get("bad", "811"), null);
assert.equal(await get(invite, "a"), null);
const { products, orders } = await get(invite, "811");
const items = JSON.parse(fs.readFileSync("setup/catalog.json", "utf8"));
assert.equal(products.length, 19);
assert.deepEqual(
  products.map(({ booked, ...p }) => p),
  items,
);
for (const p of products)
  assert.equal(
    p.booked,
    orders.reduce((sum, o) => sum + (o.items[p.id] || 0), 0),
  );
const result = await db.rpc("pyp_book", {
  invite,
  sales_code: "811",
  request_id: crypto.randomUUID(),
  cart: { 62757998: 99999 },
});
assert.equal(result.error?.message, "stock");
console.log(
  "OK: catalog, access, totals and stock limit",
  orders.length,
  "orders",
);
