# Building Maintenance Enterprise: sitio web

Sitio estático (HTML, CSS, JS, Bootstrap 5.3 y EmailJS) listo para publicarse gratis en **Cloudflare Pages**.

## Estructura

```
index.html      Inicio (foto del edificio, barra antes/después, insignias NAWBO)
services.html   Servicios (los 8 servicios nuevos)
apply.html      Aplicar (solicitud de empleo, se envía a RH)
contact.html    Contacto (datos, mapa y formulario que llega a Yaneth)
book.html       Reservar (lun–vie, 8:00–4:00 Central cada 30 min; los horarios ocupados desaparecen)
functions/      API de disponibilidad (Cloudflare Pages Functions + KV), gratis
404.html        Página no encontrada
_headers        Encabezados de seguridad para Cloudflare (CSP, HSTS, anti-iframe, etc.)
_redirects      Redirige las URLs viejas de Wix (/about-us, /booking-calendar/...)
assets/js/config.js   ← ÚNICO archivo que hay que editar
```

Todo (Bootstrap, íconos y fuente Poppins) está incluido en el proyecto, así que el sitio no depende de CDNs externos.

---

## 1. Configurar EmailJS (gratis: 200 correos/mes, 2 plantillas)

1. Crea una cuenta en https://www.emailjs.com
2. **Email Services → Add New Service → Outlook**, e inicia sesión con el correo de Yaneth. Copia el **Service ID**.
3. **Account → General**: copia el **Public Key**.
4. **Account → Security**: activa la opción de dominios permitidos y agrega `buildingmaintenanceenterprise.com` (y tu dominio `*.pages.dev`). Así nadie puede usar tu cuenta desde otro sitio.
5. Crea las **2 plantillas** de abajo y copia sus **Template ID**.
6. Pega los 4 valores en `assets/js/config.js`.

### Plantilla 1: "office" (Contacto + Reservas → Yaneth)

- **To Email:** `cisneros.yaneth@outlook.com`  ← *aquí se cambia el correo en el futuro*
- **From Name:** `BME Website`
- **Reply To:** `{{reply_to}}`
- **Subject:** `{{subject}}`
- **Content** (pestaña *Code/HTML*):

```html
<h2 style="color:#006837">{{form_type}}</h2>
<p><b>Booking ID:</b> {{booking_id}}</p>
<p><b>Service:</b> {{service}}<br>
<b>Date:</b> {{date_label}}<br>
<b>Time:</b> {{time_label}}</p>
<p><b>Name:</b> {{name}}<br>
<b>Company:</b> {{company}}<br>
<b>Email:</b> {{email}}<br>
<b>Phone:</b> {{phone}}<br>
<b>Address:</b> {{address}}<br>
<b>Property type:</b> {{property_type}}</p>
<p><b>Message / Notes:</b><br>{{message}}</p>
<p><b>Time slot blocked on website:</b> {{slot_reserved}}<br>
<a href="{{release_url}}">Free this time slot (if the client cancels)</a></p>
<p>
  <a href="{{outlook_link}}" style="background:#006837;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">📅 Add to Outlook calendar</a>
  &nbsp; <a href="{{outlook_office_link}}">(Microsoft 365 / work account)</a>
</p>
<p style="color:#888;font-size:12px">Sent {{submitted_at}} from {{page_url}}</p>
```

En los mensajes de contacto, los campos de reserva simplemente llegan vacíos.

### Plantilla 2: "hr" (Solicitudes de empleo → RH)

- **To Email:** *correo de RH*
- **Reply To:** `{{reply_to}}`
- **Subject:** `{{subject}}`
- **Content:**

```html
<h2 style="color:#006837">New job application</h2>
<p><b>Name:</b> {{first_name}} {{last_name}}<br>
<b>Email:</b> {{email}}<br>
<b>Cell phone:</b> {{phone}}<br>
<b>Home address:</b> {{address}}<br>
<b>Role applying for:</b> {{role}}<br>
<b>Working hours:</b> {{hours}}</p>
<p><b>Job history:</b><br>{{job_history}}</p>
<p style="color:#888;font-size:12px">Sent {{submitted_at}}</p>
```

> **Cambiar el correo en el futuro:** EmailJS → Email Templates → abre la plantilla → "To Email" → Save. No hay que tocar el código ni volver a publicar el sitio. Si cambian de cuenta de Outlook, en *Email Services* se reconecta el servicio con la cuenta nueva.

**Usa siempre llaves dobles `{{ }}`** (nunca triples): así EmailJS limpia el texto que escribe el visitante.

Mientras `config.js` tenga los valores `YOUR_...`, el sitio funciona en **modo vista previa**: los formularios validan y muestran el mensaje de éxito, pero no se envía ningún correo.

---

## 2. Cómo funciona el calendario y Outlook

1. El cliente elige servicio, día (**lunes a viernes**) y hora (**8:00 AM a 4:00 PM, hora Central, cada 30 min**) y llena sus datos (obligatorios, sin crear cuenta).
2. El sitio **bloquea ese horario** en la base de datos gratuita de Cloudflare (KV): desaparece para todos los demás visitantes. Si dos personas eligen la misma hora al mismo tiempo, la segunda recibe un aviso para escoger otra.
3. A Yaneth le llega el correo con todos los datos, el botón **"Add to Outlook calendar"** (un clic y queda en su calendario) y un enlace **"Free this time slot"** por si el cliente cancela: al abrirlo, el horario vuelve a quedar disponible.
4. El cliente ve su confirmación y puede descargar el evento (.ics).

Horarios, días y anticipación se ajustan en `assets/js/config.js → booking` **y** en `functions/_shared.js → RULES` (deben coincidir).

---

## 3. Publicar en Cloudflare Pages (gratis)

> Como ahora el sitio tiene la carpeta `functions/` (la que bloquea horarios), **no se puede publicar arrastrando la carpeta** en el panel: Cloudflare no compila Functions con ese método. Usa una de estas dos opciones:

**Opción A: Wrangler (desde tu computadora)**
1. Instala Node.js (https://nodejs.org, versión LTS).
2. Abre una terminal en la carpeta `bme-sitio` y ejecuta:
   ```
   npx wrangler login
   npx wrangler pages deploy . --project-name bme-site
   ```
   Cada vez que cambies algo, repite el segundo comando.

**Opción B: GitHub** (se publica solo cada vez que subes cambios): sube la carpeta a un repositorio y en Cloudflare elige *Workers & Pages → Create → Pages → Connect to Git*. Build command: vacío. Output directory: `/`.

**Después, una sola vez, en el panel de Cloudflare:**
1. *Storage & Databases → KV → Create namespace* → nombre `bme-bookings`.
2. Proyecto `bme-site` → *Settings → Bindings → Add → KV namespace* → Variable name **`BOOKINGS`** → elige `bme-bookings`.
3. *Settings → Variables and Secrets → Add* → tipo **Secret**, nombre **`RELEASE_SECRET`**, valor: una frase larga al azar (por ejemplo 40 letras y números). Es la llave que protege el enlace "Free this time slot".
4. Vuelve a publicar (paso A.2) para que tome los cambios.

Sin esos pasos el sitio funciona igual, pero no oculta los horarios ocupados.

El plan gratis de KV da 100,000 lecturas y 1,000 escrituras al día, mucho más de lo que necesita el sitio.

### Dominio comprado en Wix

Opción recomendada: mover los DNS a Cloudflare.

1. En Cloudflare, **Add a site** → `buildingmaintenanceenterprise.com` → plan Free. Cloudflare te da 2 *nameservers*.
2. En Wix: **Dominios → (tu dominio) → Opciones avanzadas → Registros DNS / Nameservers → Usar nameservers personalizados**, y pega los 2 de Cloudflare.
3. **Antes de cambiarlos**, copia en Cloudflare los registros MX/TXT que tengas en Wix si usas correo con ese dominio.
4. Cuando el dominio quede activo (de minutos a 24 h), agrégalo en *Custom domains* del proyecto de Pages.

Opción sin mover los nameservers: en los DNS de Wix agrega un **CNAME** `www` → `bme-site.pages.dev`, y redirige el dominio sin www hacia `www`.

Después de publicar, **desconecta el dominio del sitio de Wix** para que no choque.

---

## 4. Seguridad incluida

- **API de reservas**: valida día, hora y formato en el servidor, solo acepta peticiones del mismo sitio, limita a 5 reservas por hora por IP, y el enlace para liberar horarios va firmado (HMAC), así que nadie puede liberar horarios ajenos.
- **Content-Security-Policy** estricta: solo se ejecutan scripts del propio sitio, sin scripts en línea, y solo se permite conectarse a EmailJS. También HSTS, `X-Frame-Options: DENY` (nadie puede meter el sitio en un iframe), `nosniff`, `Referrer-Policy` y `Permissions-Policy`.
- **Honeypot**: un campo oculto que solo llenan los bots, y su envío se descarta.
- **Tiempo mínimo** para llenar el formulario, porque los bots lo envían al instante.
- **Límite de envíos** por navegador: 1 por minuto y máximo 5 por hora. Además, EmailJS limita a 1 envío cada 10 s.
- **Validación** de todos los campos (requeridos, formato de correo y de teléfono de 10 dígitos, longitudes máximas) y limpieza del texto.
- El **destinatario no está en el código**, así que nadie puede usar los formularios para mandar correos a otras personas.
- No hay contraseñas ni llaves privadas en el sitio. La Public Key de EmailJS es pública por diseño.
- En EmailJS activa también: dominios permitidos (paso 4) y, si quieres, *CAPTCHA* en la plantilla.

## 5. Editar contenido

Los textos están directo en cada `.html`. Para cambiar el teléfono o la dirección, búscalos en todos los archivos y reemplázalos.

## 6. Imágenes

- `assets/img/hero/building-*.jpg`: foto del hero (Unsplash, licencia gratuita para uso comercial).
- `assets/img/hero/windows-clean.jpg` / `windows-dirty.jpg`: la versión "sucia" se creó a partir de la foto limpia para la barra antes/después. Si tienen fotos reales de un trabajo (antes y después, mismo encuadre), reemplaza esos dos archivos con los mismos nombres.
- `assets/img/badges/`: NAWBO Dallas/Ft. Worth y el logo adicional.
- Las fotos de servicios (`assets/img/services/*.png`) pesan 0.7–1.5 MB cada una; si las conviertes a .webp o .jpg (por ejemplo en squoosh.app) la página cargará más rápido en celular.
