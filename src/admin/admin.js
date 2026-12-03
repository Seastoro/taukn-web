// Panel de Taükn: edita las fotos, las preguntas frecuentes, el aviso y los datos de contacto, y guarda cada cambio en GitHub.
// Al guardar se crea un commit en el repo; GitHub Actions vuelve a publicar el sitio en 1 o 2 minutos.
(() => {
  "use strict";
  const REPO = "Seastoro/taukn-web";
  const RAMA = "main";
  const AUTH = "https://sveltia-cms-auth.seastoro.workers.dev"; // mismo servicio de acceso que seotro.cl, SOCIAT y Emilio Ink
  const API = "https://api.github.com";
  const CLAVE_TOKEN = "taukn-panel-token";
  const BASE = location.pathname.replace(/admin\/?(index\.html)?$/, "");
  const ARCH = { fotos: "src/_data/galeria.json", preguntas: "src/_data/preguntas.json", datos: "src/_data/sitio.json" };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const el = (tag, props = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (k in n && typeof v !== "string") n[k] = v;
      else n.setAttribute(k, v === true ? "" : v);
    }
    kids.forEach((c) => c != null && n.append(c));
    return n;
  };
  const slug = (t, max = 40) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, max) || "foto";
  const azar = () => Math.random().toString(36).slice(2, 7);
  const json = (v) => JSON.stringify(v, null, 2) + "\n";

  // ───────── Estado ─────────
  let token = null;
  try { token = localStorage.getItem(CLAVE_TOKEN); } catch (e) { /* sin almacenamiento */ }
  let galeria = [], preguntas = [], sitio = null;
  let fotosOriginales = [];
  let rutas = new Set();
  let ocupado = false;

  // ───────── GitHub ─────────
  async function gh(ruta, { method = "GET", body, raw = false } = {}) {
    const r = await fetch(API + ruta, {
      method, cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 401) { salir(); throw new Error("Tu sesión venció. Vuelve a entrar."); }
    if (!r.ok) {
      let msg = ""; try { msg = (await r.json()).message || ""; } catch (e) { /* sin detalle */ }
      const err = new Error(`GitHub respondió ${r.status}${msg ? ": " + msg : ""}`); err.status = r.status; throw err;
    }
    return raw ? r.text() : r.status === 204 ? null : r.json();
  }

  // Un commit con varios cambios: [{ ruta, texto } | { ruta, b64 } | { ruta, borrar: true }]
  async function commit(cambios, mensaje) {
    for (let intento = 0; intento < 3; intento++) {
      const ref = await gh(`/repos/${REPO}/git/ref/heads/${RAMA}`);
      const head = ref.object.sha;
      const base = await gh(`/repos/${REPO}/git/commits/${head}`);
      const arbol = [];
      for (const c of cambios) {
        if (c.borrar) { if (rutas.has(c.ruta)) arbol.push({ path: c.ruta, mode: "100644", type: "blob", sha: null }); continue; }
        if (!c.sha) {
          const b = await gh(`/repos/${REPO}/git/blobs`, { method: "POST", body: c.b64 ? { content: c.b64, encoding: "base64" } : { content: c.texto, encoding: "utf-8" } });
          c.sha = b.sha;
        }
        arbol.push({ path: c.ruta, mode: "100644", type: "blob", sha: c.sha });
      }
      const t = await gh(`/repos/${REPO}/git/trees`, { method: "POST", body: { base_tree: base.tree.sha, tree: arbol } });
      const nuevo = await gh(`/repos/${REPO}/git/commits`, { method: "POST", body: { message: mensaje, tree: t.sha, parents: [head] } });
      try {
        await gh(`/repos/${REPO}/git/refs/heads/${RAMA}`, { method: "PATCH", body: { sha: nuevo.sha, force: false } });
        cambios.forEach((c) => (c.borrar ? rutas.delete(c.ruta) : rutas.add(c.ruta)));
        return nuevo.sha;
      } catch (e) {
        if (e.status === 422 && intento < 2) continue; // alguien guardó al mismo tiempo: se reintenta sobre lo último
        throw e;
      }
    }
  }

  // ───────── Barra de estado y seguimiento de la publicación ─────────
  let seguimiento = 0;
  function aviso(txt, tipo = "espera", link = null) {
    const b = $("[data-estado]");
    b.hidden = false;
    b.classList.toggle("ok", tipo === "ok"); b.classList.toggle("mal", tipo === "mal");
    $("[data-estado-txt]").textContent = txt;
    const a = $("[data-estado-link]");
    a.hidden = !link; if (link) { a.href = link.url; a.textContent = link.txt; }
    if (tipo === "ok") setTimeout(() => { if (b.classList.contains("ok") && $("[data-estado-txt]").textContent === txt) b.hidden = true; }, 15000);
  }
  async function seguirPublicacion(sha, enlace) {
    const yo = ++seguimiento;
    aviso("Guardado. Publicando en el sitio, tarda 1 o 2 minutos…");
    const inicio = Date.now();
    while (Date.now() - inicio < 8 * 60 * 1000) {
      await new Promise((r) => setTimeout(r, 8000));
      if (yo !== seguimiento) return;
      try {
        const runs = await gh(`/repos/${REPO}/actions/runs?head_sha=${sha}&per_page=1`);
        const run = runs.workflow_runs && runs.workflow_runs[0];
        if (run && run.status === "completed") {
          if (run.conclusion === "success") aviso("Listo, ya está en el sitio.", "ok", { url: enlace || BASE, txt: "Verlo en el sitio ↗" });
          else aviso("Se guardó, pero la publicación falló. Avísale a Seba.", "mal", { url: run.html_url, txt: "Ver el detalle ↗" });
          return;
        }
      } catch (e) { /* se reintenta en la próxima vuelta */ }
    }
    aviso("Se guardó. La publicación está tardando más de lo normal; revisa el sitio en unos minutos.", "mal");
  }
  async function guardarCon(fn) {
    if (ocupado) return;
    ocupado = true;
    $$("[data-guardar]").forEach((b) => (b.disabled = true));
    try { await fn(); }
    catch (e) { aviso("No se pudo guardar. " + (e.message || e), "mal"); }
    finally { ocupado = false; $$("[data-guardar]").forEach((b) => (b.disabled = false)); }
  }

  // ───────── Fotos ─────────
  const vistaLocal = new Map();
  function urlFoto(pub) {
    if (vistaLocal.has(pub)) return vistaLocal.get(pub);
    const nombre = pub.split("/").pop().replace(/\.[^.]+$/, "");
    return `${BASE}img/${nombre}-480.webp`;
  }
  const urlCruda = (pub) => `https://raw.githubusercontent.com/${REPO}/${RAMA}/src${pub}`;
  function imgFoto(pub, alt = "") {
    const i = el("img", { src: urlFoto(pub), alt, loading: "lazy", decoding: "async" });
    i.addEventListener("error", () => { if (!i.dataset.cruda) { i.dataset.cruda = "1"; i.src = urlCruda(pub); } });
    return i;
  }
  // Achica la foto (máx. 2000 px) y la pasa a WebP, o a JPG si el navegador no sabe hacer WebP
  async function prepararFoto(file) {
    let img;
    try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (e) {
      img = await new Promise((ok, mal) => {
        const i = new Image(); i.onload = () => ok(i);
        i.onerror = () => mal(new Error(`No pude abrir «${file.name}». Prueba con una foto JPG o PNG.`));
        i.src = URL.createObjectURL(file);
      });
    }
    const k = Math.min(1, 2000 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    let blob = await new Promise((ok) => c.toBlob(ok, "image/webp", 0.85));
    let ext = "webp";
    if (!blob || blob.type !== "image/webp") { blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86)); ext = "jpg"; }
    return { blob, ext, url: URL.createObjectURL(blob) };
  }
  const aBase64 = (blob) => new Promise((ok, mal) => {
    const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => mal(r.error); r.readAsDataURL(blob);
  });

  const campoTexto = (obj, k, etq, ph = "", area = false) => el("label", {}, [etq,
    el(area ? "textarea" : "input", { class: "campo", ...(area ? { rows: 3 } : { type: "text" }), value: obj[k] ?? "", placeholder: ph, autocomplete: "off",
      oninput: (e) => { obj[k] = e.target.value; } })]);
  const mover = (lista, k, d, pintar) => { const j = k + d; if (j < 0 || j >= lista.length) return; [lista[k], lista[j]] = [lista[j], lista[k]]; pintar(); };

  function pintarFotos() {
    $("[data-fotos]").replaceChildren(...galeria.map((f, k) => {
      const oculta = f.publicado === false;
      return el("li", { class: oculta ? "oculta" : "" }, [
        el("div", { class: "marco" }, [
          f.nueva ? el("img", { src: f.nueva.url, alt: "" }) : imgFoto(f.foto, f.texto),
          k === 0 ? el("span", { class: "tag", text: "Sale grande" }) : f.nueva ? el("span", { class: "tag nueva", text: "Nueva" }) : null,
        ]),
        el("div", { class: "datos-foto" }, [
          campoTexto(f, "texto", "Qué se ve en la foto", "Ej: El grupo riega el huerto", true),
          campoTexto(f, "texto_en", "En inglés (opcional)", "E.g. The group waters the garden"),
          el("div", { class: "fila-botones" }, [
            el("button", { type: "button", class: "opt", text: "←", "aria-label": "Mover antes", onclick: () => mover(galeria, k, -1, pintarFotos) }),
            el("button", { type: "button", class: "opt", text: "→", "aria-label": "Mover después", onclick: () => mover(galeria, k, 1, pintarFotos) }),
            el("button", { type: "button", class: "opt", "aria-pressed": oculta ? "false" : "true", text: oculta ? "Oculta" : "Publicada",
              onclick: () => { f.publicado = oculta; pintarFotos(); } }),
            el("button", { type: "button", class: "quitar", text: "Quitar", onclick: () => { if (confirm("¿Quitar esta foto del sitio?")) { galeria.splice(k, 1); pintarFotos(); } } }),
          ]),
        ]),
      ]);
    }));
  }
  async function agregarFotos(files) {
    const lista = Array.from(files || []).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!lista.length) return;
    const txt = $("[data-soltar] .grande"); const antes = txt.textContent;
    txt.textContent = `Preparando ${lista.length === 1 ? "la foto" : lista.length + " fotos"}…`;
    for (const file of lista) {
      try { galeria.push({ foto: "", texto: "", texto_en: "", publicado: true, nueva: await prepararFoto(file) }); }
      catch (e) { aviso(e.message, "mal"); }
    }
    txt.textContent = antes;
    pintarFotos();
  }
  $("[data-fotos-input]").addEventListener("change", (e) => { agregarFotos(e.target.files); e.target.value = ""; });
  const soltar = $("[data-soltar]");
  ["dragenter", "dragover"].forEach((t) => soltar.addEventListener(t, (e) => { e.preventDefault(); soltar.classList.add("encima"); }));
  ["dragleave", "drop"].forEach((t) => soltar.addEventListener(t, () => soltar.classList.remove("encima")));
  soltar.addEventListener("drop", (e) => { e.preventDefault(); agregarFotos(e.dataTransfer.files); });

  async function guardarFotos() {
    const sinTexto = galeria.findIndex((f) => !String(f.texto || "").trim());
    if (sinTexto >= 0) { aviso(`Falta escribir qué se ve en la foto ${sinTexto + 1}.`, "mal"); return; }
    aviso(galeria.some((f) => f.nueva) ? "Subiendo fotos…" : "Guardando…");
    const cambios = [];
    for (const f of galeria) {
      if (!f.nueva) continue;
      const pub = `/fotos/galeria/${slug(f.texto)}-${azar()}.${f.nueva.ext}`;
      cambios.push({ ruta: "src" + pub, b64: await aBase64(f.nueva.blob) });
      vistaLocal.set(pub, f.nueva.url);
      f.foto = pub; delete f.nueva;
    }
    const limpia = galeria.map((f) => ({ foto: f.foto, texto: f.texto.trim(), texto_en: String(f.texto_en || "").trim(), publicado: f.publicado !== false }));
    cambios.push({ ruta: ARCH.fotos, texto: json(limpia) });
    // Las fotos que se quitaron se borran del repo
    fotosOriginales.filter((p) => !limpia.some((f) => f.foto === p) && p.startsWith("/fotos/galeria/")).forEach((p) => cambios.push({ ruta: "src" + p, borrar: true }));
    const sha = await commit(cambios, "Panel: actualiza las fotos");
    fotosOriginales = limpia.map((f) => f.foto);
    pintarFotos();
    seguirPublicacion(sha, BASE + "#fotos");
  }

  // ───────── Preguntas ─────────
  function pintarPreguntas() {
    $("[data-preguntas]").replaceChildren(...preguntas.map((p, k) => el("li", {}, [
      campoTexto(p, "pregunta", "Pregunta", "Ej: ¿Qué pasa los días de lluvia?"),
      campoTexto(p, "pregunta_en", "Pregunta en inglés (opcional)", "E.g. What happens on rainy days?"),
      campoTexto(p, "respuesta", "Respuesta", "", true),
      campoTexto(p, "respuesta_en", "Respuesta en inglés (opcional)", "", true),
      el("div", { class: "fila-botones" }, [
        el("button", { type: "button", class: "opt", text: "↑", "aria-label": "Subir", onclick: () => mover(preguntas, k, -1, pintarPreguntas) }),
        el("button", { type: "button", class: "opt", text: "↓", "aria-label": "Bajar", onclick: () => mover(preguntas, k, 1, pintarPreguntas) }),
        el("button", { type: "button", class: "quitar", text: "Quitar esta pregunta", onclick: () => { if (confirm("¿Quitar esta pregunta?")) { preguntas.splice(k, 1); pintarPreguntas(); } } }),
      ]),
    ])));
  }
  $("[data-agregar-pregunta]").addEventListener("click", () => { preguntas.push({ pregunta: "", respuesta: "", pregunta_en: "", respuesta_en: "" }); pintarPreguntas(); });
  async function guardarPreguntas() {
    aviso("Guardando…");
    const limpia = preguntas.map((p) => ({
      pregunta: String(p.pregunta || "").trim(), respuesta: String(p.respuesta || "").trim(),
      pregunta_en: String(p.pregunta_en || "").trim(), respuesta_en: String(p.respuesta_en || "").trim(),
    })).filter((p) => p.pregunta && p.respuesta);
    const sha = await commit([{ ruta: ARCH.preguntas, texto: json(limpia) }], "Panel: actualiza las preguntas frecuentes");
    preguntas = limpia; pintarPreguntas();
    seguirPublicacion(sha, BASE + "#preguntas");
  }

  // ───────── Aviso y datos (src/_data/sitio.json) ─────────
  function pintarDatos() {
    sitio.aviso = sitio.aviso || { mostrar: false, texto: "", texto_en: "" };
    const sw = el("button", { type: "button", role: "switch", class: "interruptor", "aria-checked": sitio.aviso.mostrar ? "true" : "false",
      onclick: () => { sitio.aviso.mostrar = !sitio.aviso.mostrar; sw.setAttribute("aria-checked", sitio.aviso.mostrar ? "true" : "false"); } },
      [el("span", {}, [el("b", { text: "Mostrar un aviso arriba del sitio" }), el("small", { text: "Sirve para contar algo puntual, como que se abrieron los cupos del próximo año." })]), el("span", { class: "perilla", "aria-hidden": "true" })]);
    $("[data-datos]").replaceChildren(
      el("h2", { text: "Aviso" }), sw,
      campoTexto(sitio.aviso, "texto", "Texto del aviso", "Ej: Abrimos los cupos para marzo. Agenda tu visita."),
      campoTexto(sitio.aviso, "texto_en", "Texto en inglés (opcional)", "E.g. Places for March are open. Book a visit."),
      el("h2", { text: "Contacto" }),
      campoTexto(sitio, "whatsapp", "WhatsApp para el enlace (solo números, con 56)", "56974038864"),
      campoTexto(sitio, "whatsapp_visible", "WhatsApp como se lee en el sitio", "+56 9 7403 8864"),
      campoTexto(sitio, "instagram", "Dirección de Instagram (opcional)", "https://www.instagram.com/…"),
      campoTexto(sitio, "instagram_usuario", "Usuario de Instagram, sin @ (opcional)", ""),
      campoTexto(sitio, "google_maps", "Enlace de Google Maps a la escuela (opcional)", "https://maps.app.goo.gl/…"),
    );
  }
  async function guardarDatos() {
    sitio.whatsapp = String(sitio.whatsapp || "").replace(/\D/g, "");
    if (!/^56\d{9}$/.test(sitio.whatsapp)) { aviso("El WhatsApp tiene que tener 11 números y partir con 56.", "mal"); return; }
    aviso("Guardando…");
    const sha = await commit([{ ruta: ARCH.datos, texto: json(sitio) }], "Panel: actualiza el aviso y los datos");
    seguirPublicacion(sha, BASE);
  }

  $$("[data-guardar]").forEach((b) => b.addEventListener("click", () => guardarCon(
    { fotos: guardarFotos, preguntas: guardarPreguntas, datos: guardarDatos }[b.dataset.guardar])));

  // ───────── Entrar, salir y cargar ─────────
  function mostrar(vista) { $$("[data-vista]").forEach((v) => (v.hidden = v.dataset.vista !== vista)); }
  function entrar() {
    const err = $("[data-entrar-error]"); err.hidden = true;
    const origenAuth = new URL(AUTH).origin;
    const w = window.open(`${AUTH}/auth?provider=github&site_id=${encodeURIComponent(location.hostname)}&scope=repo`, "entrar-github", "width=600,height=720");
    if (!w) { err.textContent = "El navegador bloqueó la ventana para entrar. Permite las ventanas emergentes y vuelve a intentar."; err.hidden = false; return; }
    const oir = (e) => {
      if (e.origin !== origenAuth || typeof e.data !== "string") return;
      if (e.data === "authorizing:github") { e.source.postMessage("authorizing:github", e.origin); return; }
      const m = /^authorization:github:(success|error):([\s\S]*)$/.exec(e.data);
      if (!m) return;
      window.removeEventListener("message", oir);
      let datos = {}; try { datos = JSON.parse(m[2]); } catch (x) { /* sin datos */ }
      if (m[1] === "success" && datos.token) {
        token = datos.token;
        try { localStorage.setItem(CLAVE_TOKEN, token); } catch (x) { /* queda solo en esta visita */ }
        cargar();
      } else { err.textContent = "No se pudo entrar: " + (datos.message || datos.error || "intenta de nuevo."); err.hidden = false; }
    };
    window.addEventListener("message", oir);
  }
  function salir() {
    token = null;
    try { localStorage.removeItem(CLAVE_TOKEN); } catch (e) { /* nada */ }
    mostrar("entrar");
  }
  function irA(tab) {
    if (!["fotos", "preguntas", "datos"].includes(tab)) tab = "fotos";
    $$("[data-tab]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tab === tab ? "true" : "false"));
    $$("[data-seccion]").forEach((s) => (s.hidden = s.dataset.seccion !== tab));
    history.replaceState(null, "", "#" + tab);
  }
  $$("[data-tab]").forEach((b) => b.addEventListener("click", () => irA(b.dataset.tab)));

  async function cargar() {
    mostrar("panel");
    $("[data-cargando]").hidden = false;
    $$("[data-seccion]").forEach((s) => (s.hidden = true));
    try {
      const [yo, repo] = await Promise.all([gh("/user"), gh(`/repos/${REPO}`)]);
      const av = $("[data-avatar]"); av.src = yo.avatar_url; av.alt = yo.login; av.title = yo.login;
      if (!repo.permissions || !repo.permissions.push) {
        $("[data-cargando]").textContent = `Tu cuenta de GitHub (${yo.login}) todavía no tiene permiso para editar el sitio. Pídele a Seba que te invite al repositorio y vuelve a entrar.`;
        return;
      }
      const head = (await gh(`/repos/${REPO}/git/ref/heads/${RAMA}`)).object.sha;
      const arbol = await gh(`/repos/${REPO}/git/trees/${head}?recursive=1`);
      rutas = new Set(arbol.tree.filter((x) => x.type === "blob").map((x) => x.path));
      const leer = async (p) => JSON.parse(await gh(`/repos/${REPO}/contents/${p}?ref=${head}`, { raw: true }));
      [galeria, preguntas, sitio] = await Promise.all([leer(ARCH.fotos), leer(ARCH.preguntas), leer(ARCH.datos)]);
      fotosOriginales = galeria.map((f) => f.foto);
      $("[data-cargando]").hidden = true;
      pintarFotos(); pintarPreguntas(); pintarDatos();
      irA(location.hash.slice(1));
    } catch (e) {
      $("[data-cargando]").textContent = "No pude cargar el sitio. " + (e.message || e);
    }
  }

  $("[data-entrar]").addEventListener("click", entrar);
  $("[data-salir]").addEventListener("click", salir);
  if (token) cargar(); else mostrar("entrar");
})();
