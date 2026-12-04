// Fotos del sitio y dirección pública: lo usan eleventy.config.js y los datos de la bitácora.
import Image from "@11ty/eleventy-img";
import path from "node:path";
import fs from "node:fs";

// Dirección del sitio: la de src/_data/sitio.json («dominio»), salvo que la publicación entregue otra.
export const sitio = JSON.parse(fs.readFileSync(new URL("../src/_data/sitio.json", import.meta.url), "utf8"));
export const PREFIJO = process.env.PATH_PREFIX || "/";
export const URL_SITIO = (process.env.SITE_URL || sitio.dominio || "http://localhost:8080").replace(/\/$/, "");
export const base = PREFIJO.endsWith("/") ? PREFIJO : PREFIJO + "/";

// Cada foto se publica en WebP a tres anchos: 480 (grilla), 960 y 1600 (portada y vista completa).
export const ANCHOS = [480, 960, 1600, "auto"]; // «auto»: también el ancho original, si es menor que 1600
export const existe = (src) => src && fs.existsSync(path.join("src", src));
export const procesar = (src, widths = ANCHOS) =>
  Image(path.join("src", src), {
    widths,
    formats: ["webp"],
    outputDir: "_site/img/",
    urlPath: "/img/",
    sharpOptions: { autoOrient: true },
    filenameFormat: (id, s, width, format) => `${path.basename(s, path.extname(s))}-${width}.${format}`,
  });

// Dirección completa de una foto a un ancho («» si no existe)
export const urlFoto = async (src, ancho = 1600) => {
  if (!existe(src)) return "";
  const m = await procesar(src);
  const v = m.webp.find((x) => x.width >= ancho) || m.webp[m.webp.length - 1];
  return URL_SITIO + v.url;
};

