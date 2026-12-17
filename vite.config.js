import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

// GitHub Pages serves the generated root document. Vite needs the JSX entry instead.
export default defineConfig({
  base: "./",
  plugins: [{
    name: "pyp-source",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        if (ctx.path === "/index.html" || ctx.path === "/")
          return readFileSync(new URL("./source.html", import.meta.url), "utf8");
        return html;
      },
    },
  }],
});
