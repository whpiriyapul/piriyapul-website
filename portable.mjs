import { build } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import fs from "node:fs";
const invite = fs.readFileSync("setup/invite.txt", "utf8").trim();
if (!/^[0-9a-f]{36}$/.test(invite)) throw Error("Invalid invite");
await build({
  publicDir: false,
  plugins: [viteSingleFile()],
  build: { outDir: "share", assetsInlineLimit: 1e8 },
  define: { __FILE_INVITE__: JSON.stringify(invite) },
});
const src = fs.readFileSync("share/index.html", "utf8");
fs.writeFileSync(
  "share/PYP-Export.html",
  src.replace('type="module" crossorigin', 'type="module"'),
);
