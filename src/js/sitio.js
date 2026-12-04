// Taükn: cabecera, aparición al bajar, visor de fotos y mensaje de WhatsApp para agendar la visita.
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const WA = (document.currentScript && document.currentScript.dataset.wa) || "";
  document.documentElement.classList.add("js");

  // Cabecera con línea al bajar
  const cab = $("[data-cab]");
  const sombra = () => cab && cab.classList.toggle("sombra", scrollY > 8);
  addEventListener("scroll", sombra, { passive: true }); sombra();

  // Menú del celular
  const menuBt = $("[data-menu]");
  if (menuBt && cab) {
    const nav = $("#menu");
    const poner = (abrir) => { cab.classList.toggle("abierto", abrir); menuBt.setAttribute("aria-expanded", abrir ? "true" : "false"); };
    menuBt.addEventListener("click", () => poner(menuBt.getAttribute("aria-expanded") !== "true"));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) poner(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && cab.classList.contains("abierto")) { poner(false); menuBt.focus(); } });
    document.addEventListener("click", (e) => { if (cab.classList.contains("abierto") && !cab.contains(e.target)) poner(false); });
    matchMedia("(min-width: 921px)").addEventListener("change", (m) => { if (m.matches) poner(false); });
  }

  // Aparición al bajar
  const rv = $$(".rv");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    rv.forEach((x) => io.observe(x));
  } else rv.forEach((x) => x.classList.add("visto"));

  // Visor de fotos
  const visor = $("[data-visor]");
  const fotos = $$("[data-foto]");
  let actual = 0;
  function mostrar(k) {
    actual = (k + fotos.length) % fotos.length;
    const a = fotos[actual];
    const img = $("[data-visor-img]");
    img.src = a.getAttribute("href");
    img.alt = a.dataset.texto || "";
    $("[data-visor-txt]").textContent = a.dataset.texto || "";
  }
  if (visor && fotos.length && typeof visor.showModal === "function") {
    fotos.forEach((a, k) => a.addEventListener("click", (e) => { e.preventDefault(); mostrar(k); visor.showModal(); }));
    $("[data-visor-cerrar]").addEventListener("click", () => visor.close());
    $("[data-visor-ant]").addEventListener("click", () => mostrar(actual - 1));
    $("[data-visor-sig]").addEventListener("click", () => mostrar(actual + 1));
    visor.addEventListener("click", (e) => { if (e.target === visor || e.target.tagName === "FIGURE") visor.close(); });
    visor.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") mostrar(actual - 1);
      if (e.key === "ArrowRight") mostrar(actual + 1);
    });
    let x0 = null;
    visor.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    visor.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) mostrar(actual + (dx < 0 ? 1 : -1));
    });
  }

  // Mensaje para agendar la visita
  const form = $("[data-visita]");
  if (form) {
    let M = {};
    try { M = JSON.parse($("[data-msg]", form).textContent); } catch (e) { /* sin textos */ }
    const valor = (k) => { const b = $(`[data-opcion="${k}"] [aria-pressed="true"]`, form); return b ? b.dataset.valor : ""; };
    const campo = (k) => ($(`[data-campo="${k}"]`, form).value || "").trim();
    const ultimoHorario = () => { const bs = $$('[data-opcion="horario"] .opt', form); return bs.length ? bs[bs.length - 1].dataset.valor : ""; };
    function armar() {
      const nombre = campo("nombre"), hijo = campo("hijo"), comentario = campo("comentario");
      const edad = valor("edad"), quiero = valor("quiero"), horario = valor("horario");
      let quien = hijo || (edad ? M.mi_hijo : "");
      let detalle = "";
      if (quien) detalle = ` ${M.para} ${quien}` + (edad ? ` (${edad}${/\d$/.test(edad) ? M.anios : ""})` : "");
      const lineas = [M.hola + (nombre ? ` ${M.soy} ${nombre}.` : "")];
      lineas.push((M[quiero] || "") + detalle + ".");
      if (horario) lineas.push(horario === ultimoHorario() ? M.adapto : `${M.acomoda} ${horario.toLowerCase()}.`);
      if (comentario) lineas.push(comentario);
      return lineas.join("\n");
    }
    function pintar() {
      const t = armar();
      $("[data-vista]", form).textContent = t;
      $("[data-enviar]", form).href = `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
    }
    $$("[data-opcion]", form).forEach((g) => g.addEventListener("click", (e) => {
      const b = e.target.closest(".opt"); if (!b) return;
      const ya = b.getAttribute("aria-pressed") === "true";
      $$(".opt", g).forEach((x) => x.setAttribute("aria-pressed", "false"));
      // La edad se puede desmarcar; las demás siempre tienen una opción elegida
      b.setAttribute("aria-pressed", ya && g.dataset.opcion === "edad" ? "false" : "true");
      pintar();
    }));
    $$("[data-campo]", form).forEach((i) => i.addEventListener("input", pintar));
    form.addEventListener("submit", (e) => e.preventDefault());
    pintar();
  }
})();
