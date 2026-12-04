import Image from "@11ty/eleventy-img";
import { urlFoto, procesar, existe } from "../../lib/fotos.js";

const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Cada artículo de la bitácora es un .md en esta carpeta (el panel los crea y edita).
// El texto se lee como Markdown puro: lo que escriban no se interpreta como plantilla.
export default {
  layout: "articulo.njk",
  templateEngineOverride: "md",
  idioma: "es",
  og_tipo: "article",
  eleventyComputed: {
    permalink: (d) => (d.publicado === false ? false : `/bitacora/${d.page.fileSlug}/`),
    meta_titulo: (d) => `${d.titulo} · Bitácora de Taükn`,
    meta_descripcion: (d) => d.resumen,
    meta_imagen: (d) => d.portada,
    meta_imagen_alt: (d) => d.portada_texto,
    // Foto de la tarjeta ya armada: así las tarjetas no esperan nada al dibujarse
    portada_tarjeta: async (d) => (existe(d.portada)
      ? Image.generateHTML(await procesar(d.portada), { alt: esc(d.portada_texto || ""), sizes: "(max-width: 600px) 100vw, (max-width: 900px) 50vw, 33vw", loading: "lazy", decoding: "async" })
      : ""),
    portada_url: async (d) => (d.portada ? await urlFoto(d.portada) : ""),
  },
};
