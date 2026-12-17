import fs from "node:fs";
import { randomBytes, createHash } from "node:crypto";
const read = (f) => fs.readFileSync("setup/" + f, "utf8");
if (!fs.existsSync("setup/invite.txt"))
  fs.writeFileSync("setup/invite.txt", randomBytes(18).toString("hex"));
const hash = createHash("sha256").update(read("invite.txt")).digest("hex");
const check =
  "encode(sha256(convert_to(coalesce(invite,''),'UTF8')),'hex')='" + hash + "'";
const sql = read("schema.sql")
  .replace("CATALOG", read("catalog.json"))
  .replaceAll("(sales_code text", "(invite text,sales_code text")
  .replaceAll("pyp_book(text,uuid", "pyp_book(text,text,uuid")
  .replaceAll("pyp_list(text)", "pyp_list(text,text)")
  .replace(
    "if sales_code is null",
    "if not (" + check + ") or sales_code is null",
  )
  .replace("where sales_code ~", "where " + check + " and sales_code ~");
fs.writeFileSync("setup/install.sql", sql);
