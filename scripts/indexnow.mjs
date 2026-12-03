// Avisa a Bing y a los demás buscadores de IndexNow que el sitio cambió (Bing alimenta la búsqueda de ChatGPT y Copilot).
// Uso: node scripts/indexnow.mjs  (después de npm run build). El sitio es corto, así que avisa todas sus páginas.
import fs from "node:fs";

const sitio = JSON.parse(fs.readFileSync("src/_data/sitio.json", "utf8"));
const host = new URL(sitio.dominio).host;
const clave = fs.readdirSync("src").find((f) => /^[0-9a-f]{32}\.txt$/.test(f))?.replace(".txt", "");
if (!clave) { console.log("Sin clave de IndexNow en src/; no se avisa."); process.exit(0); }

const urls = [...fs.readFileSync("_site/sitemap.xml", "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => m[1]).filter((u) => !/\.(webp|jpe?g|png)$/.test(u));

const r = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key: clave, keyLocation: `https://${host}/${clave}.txt`, urlList: urls }),
});
console.log(`IndexNow: ${r.status} ${r.statusText} · ${urls.length} direcciones`);
if (r.status >= 400 && r.status !== 429) console.log(await r.text());
