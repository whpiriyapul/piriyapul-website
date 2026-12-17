import { build } from "vite";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

await build();
const html = readFileSync("dist/index.html", "utf8");
const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)];
if (assets.length < 2 || assets.some(([, path]) => !existsSync("dist/" + path)))
  throw new Error("Missing relative assets");
writeFileSync("index.html", html.replaceAll('"./assets/', '"./dist/assets/'));
