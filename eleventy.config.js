import { HtmlBasePlugin } from "@11ty/eleventy";
import Image from "@11ty/eleventy-img";
import fs from "node:fs";

import { sitio, URL_SITIO, base, existe, procesar, urlFoto } from "./lib/fotos.js";

const galeriaPublicada = () => {
  const g = JSON.parse(fs.readFileSync("src/_data/galeria.json", "utf8"));
  return g.filter((f) => f.publicado !== false && existe(f.foto));
};

// Quién es Taükn para los buscadores y asistentes: el sitio y la escuela, con una dirección fija cada uno
const ID = { web: URL_SITIO + "/#web", escuela: URL_SITIO + "/#escuela" };
async function entidades() {
  const fotos = (await Promise.all(
    ["/fotos/escuela/lago-villarrica.jpg", "/fotos/escuela/parcela-lefun.jpg", ...galeriaPublicada().slice(0, 6).map((f) => f.foto)].map((f) => urlFoto(f))
  )).filter(Boolean);
  const perfiles = [sitio.instagram, ...(sitio.perfiles || []), sitio.google_maps].filter(Boolean);
  const mapa = sitio.google_maps || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${sitio.direccion}, ${sitio.comuna}, Chile`);
  return {
    id: ID,
    web: {
      "@type": "WebSite", "@id": ID.web, url: URL_SITIO + "/", name: sitio.nombre,
      alternateName: sitio.alias || [], inLanguage: ["es-CL", "en"], publisher: { "@id": ID.escuela },
    },
    escuela: {
      "@type": ["Preschool", "ChildCare"], "@id": ID.escuela,
      name: sitio.nombre, alternateName: sitio.alias || [],
      description: "Bosque escuela en el sector Lefún, camino Villarrica - Pucón: educación holística al aire libre para niñas y niños de 3 a 5 años, en grupos de 8 a 10, inspirada en Forest School, Reggio Emilia y las rutinas de pensamiento de Harvard Project Zero.",
      url: URL_SITIO + "/",
      logo: { "@type": "ImageObject", url: URL_SITIO + "/logo.png", width: 512, height: 512 },
      image: fotos,
      telephone: "+" + sitio.whatsapp,
      contactPoint: { "@type": "ContactPoint", telephone: "+" + sitio.whatsapp, contactType: "admissions", availableLanguage: ["Spanish"] },
      address: { "@type": "PostalAddress", streetAddress: sitio.direccion, addressLocality: sitio.comuna, addressRegion: sitio.region, addressCountry: "CL" },
      hasMap: mapa,
      areaServed: [{ "@type": "City", name: "Villarrica" }, { "@type": "City", name: "Pucón" }],
      audience: { "@type": "PeopleAudience", suggestedMinAge: sitio.edad_min, suggestedMaxAge: sitio.edad_max },
      knowsAbout: ["Educación al aire libre", "Forest School", "Bosque escuela", "Reggio Emilia", "Harvard Project Zero", "Rutinas de pensamiento", "Educación inicial"],
      ...(perfiles.length ? { sameAs: perfiles } : {}),
    },
  };
}

const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// JSON para incrustar en la página sin que su contenido pueda cerrar la etiqueta
const jsonSeguro = (v) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");

export default function (eleventyConfig) {
  eleventyConfig.addPlugin(HtmlBasePlugin);
  ["src/css", "src/js", "src/admin", "src/fuentes", "src/favicon.svg", "src/logo.svg", "src/logo-claro.svg", "src/logo.png", "src/apple-touch-icon.png"].forEach((p) => eleventyConfig.addPassthroughCopy(p));
  eleventyConfig.ignores.add("src/fotos/**");
  // Verificación de Google Search Console: se publica tal cual
  eleventyConfig.addPassthroughCopy("src/google*.html");
  eleventyConfig.ignores.add("src/google*.html");
  // Clave de IndexNow (Bing y otros): un .txt con 32 caracteres hexadecimales en la raíz
  eleventyConfig.addPassthroughCopy("src/[0-9a-f]*.txt");
  // Fotos dentro del texto de los artículos (el panel ya las sube achicadas y en WebP)
  eleventyConfig.addPassthroughCopy("src/fotos/bitacora");
  eleventyConfig.addWatchTarget("src/css/");
  eleventyConfig.addWatchTarget("src/js/");

  eleventyConfig.addGlobalData("urlSitio", URL_SITIO);
  // Demo en GitHub Pages (DEMO=1): la ven las personas, pero no la guardan los buscadores
  eleventyConfig.addGlobalData("demo", process.env.DEMO === "1");
  eleventyConfig.addGlobalData("entidades", entidades);
  eleventyConfig.addGlobalData("fotosGaleria", galeriaPublicada);
  eleventyConfig.addGlobalData("version", () => Date.now().toString(36));
  eleventyConfig.addFilter("absoluta", (ruta) => URL_SITIO + "/" + String(ruta || "").replace(/^\//, ""));
  eleventyConfig.addFilter("ld", (datos) => `<script type="application/ld+json">${jsonSeguro(datos)}</script>`);
  eleventyConfig.addFilter("jsonSeguro", jsonSeguro);
  eleventyConfig.addFilter("esc", esc);
  eleventyConfig.addFilter("fecha_anio", () => new Date().getFullYear());
  eleventyConfig.addFilter("mapa", (s) => s.google_maps || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${s.direccion}, ${s.comuna}, Chile`));

  // Bitácora: artículos publicados, del más nuevo al más antiguo
  eleventyConfig.addCollection("articulos", (api) =>
    api.getFilteredByGlob("src/bitacora/*.md")
      .filter((a) => a.data.publicado !== false)
      .sort((a, b) => String(b.data.fecha).localeCompare(String(a.data.fecha)) || a.data.titulo.localeCompare(b.data.titulo)));

  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  eleventyConfig.addFilter("fechaLarga", (f) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(f || ""));
    return m ? `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}` : "";
  });
  eleventyConfig.addFilter("fechaRss", (f) => new Date(String(f) + "T12:00:00-03:00").toUTCString());
  eleventyConfig.addFilter("minutos", (html) => Math.max(1, Math.round(String(html || "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length / 200)));
  eleventyConfig.addFilter("sinEtiquetas", (html) => String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());

  // Las fotos dentro de los artículos cargan a medida que se baja
  eleventyConfig.amendLibrary("md", (md) => {
    const img = md.renderer.rules.image;
    md.renderer.rules.image = (tokens, idx, opts, env, self) => {
      tokens[idx].attrSet("loading", "lazy");
      tokens[idx].attrSet("decoding", "async");
      return img(tokens, idx, opts, env, self);
    };
  });

  // Foto optimizada: {% foto src, alt, sizes, clase, carga %}
  eleventyConfig.addAsyncShortcode("foto", async (src, alt = "", sizes = "100vw", clase = "", carga = "lazy") => {
    if (!existe(src)) return "";
    const meta = await procesar(src);
    return Image.generateHTML(meta, {
      alt, sizes, class: clase || undefined, loading: carga, decoding: "async",
      fetchpriority: carga === "eager" ? "high" : undefined,
    });
  });

  // URL de una foto a un ancho (con la dirección completa si se pide): {% fotoUrl src, 1600, true %}
  eleventyConfig.addAsyncShortcode("fotoUrl", async (src, ancho = 1600, absoluta = false) => {
    if (!existe(src)) return "";
    const m = await procesar(src);
    const v = m.webp.find((x) => x.width >= ancho) || m.webp[m.webp.length - 1];
    return absoluta ? URL_SITIO + v.url : v.url; // las rutas relativas al sitio las ajusta HtmlBasePlugin
  });

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    pathPrefix: base,
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
