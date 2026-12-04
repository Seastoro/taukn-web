# taukn-web

Sitio de Taükn Bosque Escuela (Villarrica): la escuela, su filosofía, cómo acompañan, fotos, preguntas frecuentes y un formulario que arma el mensaje de WhatsApp para agendar una visita. Está en español (`/`) y en inglés (`/en/`). Se genera con [Eleventy](https://www.11ty.dev/) y se edita desde un panel propio en `/admin`.

Dirección: **https://taukn.cl** (sale de `dominio` en `src/_data/sitio.json`).

## Editar contenido

Entrar a **/admin** con una cuenta de GitHub que tenga acceso al repositorio (Settings › Collaborators). El inicio de sesión pasa por el servicio `sveltia-cms-auth` en Cloudflare; su variable `ALLOWED_DOMAINS` tiene que incluir `taukn.cl`.

- **Fotos:** subir fotos (se achican y pasan a WebP en el navegador), escribir qué se ve en cada una (en español y, si se quiere, en inglés), ordenarlas, ocultarlas o quitarlas. La primera sale grande.
- **Preguntas:** preguntas frecuentes en español y en inglés. Las que no tienen versión en inglés no salen en `/en/`.
- **Bitácora:** escribir, editar, publicar o dejar como borrador y borrar artículos. Cada uno tiene título, resumen, fecha, foto de portada y texto con subtítulos, negrita, listas, citas, enlaces y fotos, con vista previa.
- **Aviso y datos:** un aviso opcional arriba del sitio (por ejemplo, cuando se abren cupos), el WhatsApp, Instagram y el enlace de Google Maps.

Cada vez que se guarda, el panel crea un commit en `main` y avisa cuando el sitio ya está publicado (1 a 2 minutos).

## Cómo funciona

- **Una página, dos idiomas:** `src/inicio.njk` se genera una vez por idioma con los textos de `src/_data/contenido.json` (`es` y `en`). Cada versión enlaza a la otra (`hreflang`) y el encabezado tiene el botón ES/EN.
- **Bitácora (`/bitacora/`):** los artículos son archivos Markdown en `src/bitacora/` (los crea el panel). Cada uno tiene su página en `/bitacora/<nombre>/` con datos estructurados de artículo (`BlogPosting`) y ruta de navegación; la lista está en `/bitacora/`, los tres más nuevos salen en el inicio y hay un feed RSS en `/bitacora/feed.xml`. Las fotos de los artículos van en `src/fotos/bitacora/`.
- **Agendar visita:** el formulario arma el mensaje (nombre, hija o hijo, edad, qué quiere, horario y comentario), lo muestra antes de enviar y lo abre en WhatsApp. El sitio no guarda datos de nadie.
- **Fotos:** cada foto se publica en WebP a 480, 960 y 1600 px de ancho. Las de la galería están en `src/_data/galeria.json`; las fijas (lago y parcela) en `src/fotos/escuela/`. Al tocar una foto se abre en grande, con flechas y deslizando en el teléfono.
- **Buscadores y asistentes:** título, descripción, dirección canónica y Open Graph en cada idioma. Datos estructurados de la escuela (`Preschool` y `ChildCare`: dirección, edades de 3 a 5, zona Villarrica y Pucón, fotos y logo) y del sitio, más las preguntas frecuentes (`FAQPage`). `sitemap.xml` con fotos e idiomas, `robots.txt` abierto a buscadores y asistentes (Google, Bing, ChatGPT, Perplexity, Claude, Apple) y `llms.txt` con el resumen de la escuela.
- **IndexNow:** después de cada publicación se avisa a Bing y otros buscadores (`scripts/indexnow.mjs`, clave en `src/<clave>.txt`).
- **Fuentes:** Fraunces y Nunito se sirven desde el propio sitio (`src/fuentes/`, licencia OFL), sin pasar por Google.
- **Logo:** `src/logo.svg` (y `logo-claro.svg` para fondos oscuros) es el logo vectorizado; `favicon.svg`, `apple-touch-icon.png` y `logo.png` salen de la figura de la k.

## Publicación

Cada cambio en `main` genera el sitio y lo sube por FTPS al hosting con `.github/workflows/publicar.yml`. Los datos de acceso van en **Settings › Secrets and variables › Actions**: `FTP_SERVIDOR`, `FTP_USUARIO` y `FTP_CLAVE` (cuenta FTP cuya carpeta es la raíz de taukn.cl).

`src/hosting/` genera el `.htaccess` del sitio (https, una sola dirección, encabezados de seguridad y caché) y el del panel.

## Estructura

```
src/
  _data/sitio.json       Nombre, dominio, WhatsApp, dirección, edades, aviso
  _data/contenido.json   Todos los textos de la página, en español e inglés
  _data/galeria.json     Fotos de la galería y lo que se ve en cada una
  _data/preguntas.json   Preguntas frecuentes
  bitacora/              Artículos de la bitácora (.md)
  bitacora.njk           Lista de artículos
  feed.njk               Feed RSS de la bitácora
  _includes/             Plantilla base e íconos
  inicio.njk             El inicio (se genera en / y en /en/)
  fotos/                 Fotos originales (escuela y galería)
  css/ js/ fuentes/      Estilos, comportamiento y fuentes
  admin/                 Panel de edición
  hosting/               .htaccess del sitio y del panel
```

## Trabajar en local

```sh
npm install
npm run dev   # http://localhost:8080
```
