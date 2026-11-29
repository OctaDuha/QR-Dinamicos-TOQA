# TOQA · QR dinámicos

Panel propio para generar y administrar QR dinámicos con estadísticas de escaneo.

El QR impreso en la placa NFC **nunca cambia**: siempre apunta a
`https://tu-dominio/0001`. Lo único que se edita desde el panel es a dónde
redirige esa URL.

## Qué hace

- **`/[codigo]`** — ruta pública que apuntan las placas. Registra el escaneo y
  redirige al destino actual. Corre en Edge y resuelve todo en una sola consulta.
- **`/login`** — usuario y contraseña (Supabase Auth).
- **`/dashboard`** — listado de QRs con etiqueta, destino, total de escaneos,
  búsqueda y paginado. Alta de QR sueltos o por lote, importación de CSV y
  export ZIP/CSV.
- **`/dashboard/qr/[id]`** — detalle: editar destino, descargar el PNG y gráfico
  de escaneos por día / semana / mes.
- **`/dashboard/placa`** — varios diseños de placa; detecta solo dónde va el QR
  en cada uno y genera los lotes listos para imprenta.

## Stack

| Pieza | Qué resuelve |
|---|---|
| Next.js 15 (App Router) | Frontend y backend en un solo proyecto |
| Supabase | Postgres + login con usuario/contraseña |
| Vercel | Hosting con HTTPS y dominio propio |

---

## Puesta en marcha

### 1. Supabase

1. Creá un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor** → pegá y ejecutá `supabase/schema.sql` entero. Es idempotente:
   se puede volver a correr sin romper nada.
3. **Authentication → Users → Add user** → creá tu usuario con email y
   contraseña. No hay registro público: los usuarios se dan de alta acá.
4. **Project Settings → API** → copiá `Project URL` y la clave `anon public`.

### 2. Variables de entorno

Copiá `.env.example` a `.env.local` (local) o cargalas en Vercel
(*Settings → Environment Variables*):

| Variable | Para qué |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública `anon` |
| `NEXT_PUBLIC_SITE_URL` | **El dominio final.** Es lo que queda impreso en las placas |
| `QR_FALLBACK_URL` | Destino de respaldo cuando no se puede resolver un QR. Muy recomendada |
| `CRON_SECRET` | Opcional. Si está, sólo Vercel puede disparar el keepalive |
| `CANVA_CLIENT_ID` / `CANVA_CLIENT_SECRET` | Opcionales, sólo para la generación en Canva |
| `CANVA_BRAND_TEMPLATE_ID` | Opcional, plantilla por defecto |

> `NEXT_PUBLIC_SITE_URL` define la URL que codifica cada QR. Si la cambiás
> después de imprimir, las placas viejas dejan de funcionar. Definila **antes**
> de mandar el primer lote a imprenta.

### 3. Local

```bash
npm install
npm run dev
```

Guía completa sin línea de comandos (Supabase + Vercel desde el navegador),
checklist de prueba y errores típicos: **[PROBAR.md](PROBAR.md)**.

### 4. Deploy en Vercel

1. Importá el repo desde GitHub en [vercel.com](https://vercel.com).
2. Cargá las variables de entorno.
3. Conectá el dominio en *Settings → Domains*, poné ese dominio en
   `NEXT_PUBLIC_SITE_URL` y **redesplegá**: las variables `NEXT_PUBLIC_*` se
   incrustan durante el build, así que cambiarlas sin volver a desplegar no
   tiene efecto.

---

## Por qué las placas dicen `/0001` y no `/r/0001`

El QR no crece de a un caracter: salta por escalones. Con corrección de
errores M, `https://toqaqr.com.ar/r/0001` (28 caracteres) cae en 29x29
módulos, y `https://toqaqr.com.ar/0001` (26) baja a 25x25. En un QR impreso
de 26 mm eso es un cuadradito de 1,04 mm en vez de 0,90 mm: **16% más
grande**, que se escanea mejor de lejos y aguanta mejor una placa rayada o
sobre una superficie curva.

El salto sólo se consigue con dominio propio *y* sin `/r/`. Medido:

| dominio | `/r/0001` | `/0001` |
|---|---|---|
| `qr-dinamicos-toqa.vercel.app` | 29x29 | 29x29 |
| `toqa.vercel.app` | 29x29 | 29x29 |
| `qr.toqa.com.ar` | 29x29 | **25x25** |
| `toqaqr.com.ar` | 29x29 | **25x25** |

`/r/[id]` sigue funcionando y no se saca nunca: puede haber placas impresas
con esa forma, y una placa impresa no se corrige. Las dos rutas comparten el
mismo código (`src/lib/redirect-qr.ts`).

Las rutas estáticas (`/login`, `/dashboard`, `/api/...`) tienen prioridad
sobre el segmento dinámico de primer nivel, así que no se pisan. Lo que no
es un número de placa devuelve un 404 de verdad, no el destino de respaldo:
la red de seguridad es para placas impresas, no para errores de tipeo.

---

## Roles: dueño y equipo

En el panel el rol se llama **Equipo**; en la base sigue siendo `empleado`
(cambiar el valor guardado obligaría a tocar todas las políticas).

| | Dueño | Equipo |
|---|:---:|:---:|
| Ver QRs y estadísticas | ✅ | ✅ |
| Crear QRs y lotes | ✅ | ✅ |
| Editar destino y etiqueta | ✅ | ✅ |
| Subir y editar diseños | ✅ | ✅ |
| Generar placas y exportar | ✅ | ✅ |
| **Borrar QRs y diseños** | ✅ | ❌ |
| **Asignar roles** | ✅ | ❌ |

El borrado es lo único irreversible del sistema, así que queda en una sola
mano. Todo lo demás se puede deshacer.

**Quien manda es la base, no la pantalla.** Las políticas de Postgres sólo
permiten `delete` cuando `public.es_dueno()` da verdadero, así que aunque
alguien saltee el panel y llame a la API directamente, el borrado no ocurre.
Esconder los botones es sólo para no ofrecer lo que no va a funcionar.

La pantalla *Usuarios* es del dueño en cuatro capas: no aparece en el menú,
entrar por la URL muestra un aviso, la API de cambio de rol responde 403, y
la política de lectura de `perfiles` deja que cada uno vea sólo el suyo. Un
empleado no puede ni listar los mails de los demás.

Las cuentas se siguen creando en Supabase · Authentication · Users; el rol se
asigna desde *Usuarios* en el panel.

Para habilitarlo hay que correr `supabase/migraciones/2026-09-roles.sql`.
Mientras no se corra, todos quedan como empleados: el panel sigue funcionando
y sólo desaparecen los botones de borrar.

### Cuentas nuevas: sin acceso hasta aprobarlas

Con `supabase/migraciones/2026-10-acceso-aprobado.sql`, toda cuenta nueva
nace **Sin acceso** (`pendiente` en la base): puede iniciar sesión, pero no ve
ni toca nada hasta que el dueño la pasa a Empleado desde *Usuarios*. La única
excepción es la primera cuenta de una base nueva, que queda de dueño.

Es la segunda cerradura. La primera es tener apagado *Allow new users to sign
up* en Supabase (Authentication → Sign In / Providers): con eso nadie puede
crearse una cuenta solo. Esta sigue cerrando aunque aquel interruptor quedara
encendido por error. El control vive en tres lugares: las políticas de la
base, las funciones del gráfico, y las rutas del panel que leen cosas que no
están en la base (el respaldo, los mails, Canva), que responden 403.

> Si alguna vez se vuelve a correr `schema.sql` entero en un proyecto que ya
> está andando, hay que volver a correr también esta migración. `schema.sql`
> no reabre los permisos de los QR, pero sí recrea las funciones del gráfico
> sin el control.

### Entrar con Google

El login ofrece **Continuar con Google** además de mail y contraseña. Google
sólo confirma de quién es el Gmail; quién entra lo sigue decidiendo la lista
de usuarios de Supabase. Con el registro apagado, un Gmail que no está en la
lista vuelve al login con un aviso; uno que está pero no fue aprobado ve la
pantalla de "sin acceso".

Las cuentas que ya existen pueden entrar con Google si el mail coincide:
Supabase vincula las dos formas de entrar a la misma cuenta.

### Lista de invitados

Con `supabase/migraciones/2026-10-invitaciones.sql`, sumar a alguien se hace
en un solo lugar: el dueño escribe su mail de Google en *Usuarios* → *Invitar*,
y esa persona entra con "Continuar con Google" y ya tiene el rol elegido. La
invitación se gasta al usarse.

La que decide quién se puede registrar pasa a ser la base: un trigger sobre
`auth.users` rechaza, antes de crearla, cualquier cuenta cuyo mail no esté
invitado, y toda cuenta nueva con contraseña (alguien podría registrar con
contraseña el mail de un invitado antes que él; con Google, el mail lo
confirma Google). La excepción es la primera cuenta de una base vacía, que
queda de dueño. Las cuentas que ya existen siguen entrando como siempre.

Por eso, **después** de correr esa migración se enciende en Supabase *Allow
new users to sign up*: con el interruptor apagado, ni los invitados podrían
registrarse. El orden importa: encenderlo antes de correrla dejaría que
cualquiera se registre (aunque quedaría "Sin acceso").

La política de privacidad que pide Google para publicar la app está en
`/privacidad`.

El botón aparece solo cuando Google está activado en Supabase: el login le
pregunta a Supabase qué proveedores tiene activos cada vez que se abre. Lo que
hay que configurar está en Google Cloud (un cliente OAuth) y en Supabase
(Authentication → Sign In / Providers → Google, y en URL Configuration la
dirección `https://toqaqr.com.ar/auth/callback` entre las permitidas).

### Historial

Con `supabase/migraciones/2026-10-historial.sql`, la base anota sola quién
creó, editó (destino, etiqueta o diseño, con el antes y el después) o borró
cada placa, y el panel anota quién la generó para imprenta. Lo escribe un
trigger sobre `qr_codes`, así que queda registrado se haga desde donde se haga;
lo que se cambia directo en Supabase figura como "Sistema".

Lo ve solo el dueño: en *Editar* de cada placa ("Historial de esta placa") y en
*Historial*, la lista general, que junta en un renglón lo que se hizo de una
vez (un lote, un borrado de varias) y se puede filtrar por placa o por persona.
Nadie lo puede borrar ni cambiar desde el panel, ni siquiera el dueño, y se
conserva aunque la placa se borre.

### Papelera

Con `supabase/migraciones/2026-10-papelera.sql`, borrar una placa ya no es
para siempre: justo antes de borrarla, un trigger guarda una copia de la placa
y de sus escaneos en `papelera` / `papelera_escaneos`. La placa sí queda
borrada (no redirige, no está en la lista ni en las copias), pero durante 30
días el dueño la puede recuperar desde *Historial* → *Papelera*, o con el
botón del renglón "Borró…": vuelve con el mismo número, destino, etiqueta,
diseño, fecha de creación y estadísticas.

Lo vencido se elimina en `vaciar_papelera()`, que corre al borrar, al abrir
Historial y una vez por día en el cron de keepalive. Si otra placa ya usa ese
número (por ejemplo, entró con Importar CSV), no se recupera: no se pisa
nada. Y la numeración nunca vuelve a dar un número que ya se usó, aunque esté
en la papelera o ya eliminado: puede haber una placa impresa con él.

### Clientes

Con `supabase/migraciones/2026-10-clientes.sql`, cada placa puede ser de un
cliente (`qr_codes.cliente_id`). Cada cliente tiene nombre del negocio,
contacto, notas y uno o más teléfonos de WhatsApp (`cliente_telefonos`),
guardados solo con números y código de país (`5491112345678`), que es como
los informa WhatsApp: es la base para que un bot reconozca a cada cliente.
El panel acepta los teléfonos como los escribe la gente (`11 15 1234-5678`,
`0351 612-3456`, `+54 9 …`) y los normaliza.

Se ven y se editan en *Clientes* (dueño y equipo; borrar un cliente, solo el
dueño, y sus placas quedan sin cliente). Lo más cómodo es cargarlo al
configurar la placa: en *Editar*, junto al destino y la etiqueta, va el
negocio, el contacto y el WhatsApp; si el negocio ya existe se completan sus
datos, y si no, se crea al guardar. También se asignan placas por número
desde la ficha del cliente (`41, 43-45`), y desde ahí mismo se edita la
etiqueta y el destino de cada una.

Las estadísticas también se ven ahí mismo ("Estadísticas" en cada placa,
con fechas a elección). Lo que se le manda al cliente es el **reporte en
imagen** (`/api/estadisticas/imagen`, PNG de 1080 px de ancho, fondo claro):
totales, porcentaje QR/NFC, el gráfico y, si es un cliente, cuánto escaneó
cada placa. Imagen y no PDF porque WhatsApp la muestra en el chat; en el
celular, "Compartir" abre el menú del teléfono con la imagen adjunta. Se
pide de una placa (`?qr=`) o de todas las de un cliente (`?cliente=`), con
`?desde=&hasta=`. La planilla CSV día por día (`/api/estadisticas/descargar`)
queda como opción secundaria. Las letras del reporte (Noto Sans, licencia
OFL) están en `src/assets/fuentes/`.
El historial anota los cambios de cliente, la papelera los conserva, y la
planilla CSV y las copias de seguridad llevan la columna `cliente` (por
nombre; al importar, se busca entre los clientes que existen).

### Bot de WhatsApp

Con `supabase/migraciones/2026-10-bot-whatsapp.sql`, el WhatsApp del negocio
tiene un asistente que comparte el número con la persona que atiende:

- Al empezar una conversación (esa persona no escribía hace 12 horas), diga
  lo que diga, le muestra un menú: 🛒 Quiero un producto, 📊 Estadísticas,
  ❓ ¿Cómo funciona TOQA?, 🔧 Tengo un problema y 💬 Hablar con nosotros.
  Estadísticas y problema solo los ve un cliente cargado (lo reconoce por el
  número, que tiene que estar en su ficha).
- Estadísticas pide un período (7 o 30 días, este mes, mes pasado u otras
  fechas) y manda el mismo reporte en imagen del panel.
- Después de producto, problema o hablar con nosotros se calla con ese
  número 12 horas (`bot_silencios`): sigue una persona. Con el número en
  coexistencia, también se calla si la persona responde desde la app (llegan
  como `smb_message_echoes`).
- **Nombres de usuario de WhatsApp.** Alguien puede escribir con su usuario
  sin mostrar el número. Entonces Meta manda su identificador de negocio
  (BSUID, como `AR.1349…`) en `from`, `from_user_id` o `contacts[].user_id`,
  y se le contesta poniéndolo en `recipient` en vez de `to`. La base anota
  cada conversación con cifras (hasta 20), así que `claveBot()` lo convierte
  en "00" + 18 cifras de su huella: la misma siempre para la misma persona, y
  distinta de cualquier teléfono. No hizo falta migración. Como no hay
  número, en principio no se lo reconoce como cliente: ve el menú sin
  Estadísticas, y en el panel figura como "Número oculto". Los ecos por
  identificador también lo callan.
- **Clientes que después ocultan el número** (migración
  `2026-11-bot-usuarios.sql`). Cuando un mensaje trae el número y el
  identificador juntos, el bot anota el par en `bot_usuarios` (solo con su
  llave, sin políticas para nadie más). Si después esa persona escribe con el
  número oculto, `bot_telefono_de_usuario` devuelve el número y el bot la
  atiende como siempre: mismo cliente, mismas estadísticas, mismos
  silencios. Se le sigue contestando por su identificador. Solo sirve con
  quien escribió alguna vez con el número a la vista; si nunca lo mostró, no
  hay cómo saber quién es. Sin la migración, el bot sigue como antes.
- Después de producto o problema, el primer mensaje en que el cliente cuenta
  qué quiere (texto, foto o audio, dentro de 15 minutos) recibe una sola vez
  el aviso "¡Perfecto! En breve te responderá una persona del equipo 🙌"
  (texto `recibido`, editable). Se guarda como espera `aviso` en
  `bot_esperas`; si la persona ya respondió desde la app, se borra y no sale.
- En medio de una charla no se mete. Lo explícito se contesta siempre:
  sus opciones, "menú" y "estadísticas".
- "🛒 Quiero un producto" sale con un botón "Ver la tienda" (mensaje
  interactivo `cta_url`) si el dueño cargó el link de su tienda en el panel.
  Se guarda en `bot_textos` con la clave `tienda`, para no pedir otra
  migración. Si WhatsApp rechaza el botón, va el texto con el link escrito.
- Los textos se editan en *WhatsApp* → Textos del bot (`bot_textos`); los
  no editados usan los de `src/lib/bot-textos.ts`. Los títulos del menú son
  fijos porque WhatsApp no acepta más de 24 caracteres.
- Lo que pide atención (producto, problema, hablar con nosotros, números que
  no son clientes) queda en *WhatsApp* → Últimas consultas al bot.

- Meta manda cada mensaje a `/api/whatsapp`, firmado con la clave secreta de
  la app (`WHATSAPP_APP_SECRET`): sin firma válida no se procesa. Se responde
  enseguida y se atiende después (`after()`), y los repetidos se descartan.
- El bot no usa la clave secreta de Supabase. Tiene su propia llave
  (`BOT_LLAVE`), que genera el dueño en *WhatsApp* y de la que la base
  guarda solo la huella. Con ella puede únicamente anotar mensajes, recordar
  que espera unas fechas y leer las estadísticas de los clientes de ese
  teléfono (`bot_estadisticas`).
- La palabra de verificación del webhook sale de la llave, así que no hay
  que inventar otra: el panel la muestra junto con la URL para pegar en Meta.
- Variables: `WHATSAPP_TOKEN` y `WHATSAPP_APP_SECRET` (Secret),
  `WHATSAPP_PHONE_ID` y `WHATSAPP_NUMERO` (el del link `wa.me`), y
  `BOT_LLAVE` (Secret).
- El bot solo atiende los avisos del número de `WHATSAPP_PHONE_ID`: los de
  otro número de la misma app se ignoran.

#### Conectar el número de la app WhatsApp Business (coexistencia)

En *WhatsApp → Conectar tu WhatsApp Business* hay un botón que abre el
registro insertado de Meta (`featureType: whatsapp_business_app_onboarding`)
para sumar al bot el número que ya se usa en la app del celular, sin dejar
de usarla. Requiere que la app de Meta sea proveedor de tecnología.

- App y configuración (no son secretos): `NEXT_PUBLIC_META_APP_ID` y
  `NEXT_PUBLIC_META_CONFIG_ID`, con los de TOQA como valor por defecto.
- Al terminar, el servidor canjea el código (con `WHATSAPP_APP_SECRET`),
  suscribe la app a la cuenta de WhatsApp (`subscribed_apps`) y lee el
  número. **No registra el número**: ya está registrado en la app, y
  registrarlo lo sacaría de ella. No se guarda nada: el panel muestra los
  datos para cargar en Vercel y los pasos que faltan (asignar la cuenta al
  usuario del sistema, suscribir `smb_message_echoes`, Redeploy).

---

## QR y chip NFC: dos puertas, una placa

La placa lleva el QR impreso y un chip NFC. Los dos apuntan al mismo número,
así que cambiar el destino desde el panel afecta a los dos por igual y el
cliente no configura nada: la placa llega funcionando.

| | Qué lleva |
|---|---|
| QR impreso | `https://toqaqr.com.ar/qr/0042` |
| Chip NFC | `https://toqaqr.com.ar/nfc/0042` |

El camino es lo único que los distingue, y es lo que permite contarlos por
separado: la ficha de cada QR muestra el total y el reparto entre los dos.
Va en el camino y no como parámetro porque un parámetro lo puede borrar un
navegador o una app que limpie las direcciones.

Las formas anteriores siguen funcionando para siempre: `/0042` y `/r/0042`
cuentan como QR, y `/0042?n` como NFC.

La dirección para grabar en el chip está en la ficha de cada QR, con botón de
copiar, y en la columna `url_nfc` del CSV exportado.

**Nunca grabar en el chip la dirección del cliente.** Quedaría congelada: el
QR obedecería los cambios de destino y el chip no, con la misma placa
llevando a dos lugares distintos. Y conviene bloquear el chip después de
grabarlo, o cualquiera con un celular puede reescribirlo.

Para habilitarlo hay que correr `supabase/migraciones/2026-09-nfc.sql` en el
SQL Editor de Supabase. Mientras no se corra, el sitio sigue funcionando: si
la función de tres argumentos no existe, se usa la de siempre y el escaneo se
cuenta como QR en vez de perderse.

---

## Copia de respaldo

El plan gratuito de Supabase no incluye copias automáticas. Si la base se
pierde —borrado accidental, cuenta perdida— **todas las placas impresas quedan
muertas aunque el dominio siga andando**: el número de la placa ya no tiene a
dónde redirigir.

El CSV que baja **Solo CSV** (o el que viene dentro del ZIP) es la copia:
lleva número, etiqueta, destino y diseño, y se vuelve a importar desde
*Importar CSV* reconstruyendo todo con los mismos números. Verificado el ciclo
entero: exportar 17 QR, borrar la base, importar el CSV y recuperar los 17 con
su etiqueta, su destino y su diseño.

Lo único que no vuelve son las estadísticas de escaneos, que no hacen falta
para que una placa funcione.

Bajalo cada vez que crees un lote o cambies destinos, y guardalo fuera de la
computadora (mail, Drive, lo que sea).

### Copia automática

Con `BLOB_READ_WRITE_TOKEN` configurada, el mismo CSV se guarda solo en el
almacén de archivos de Vercel **cada vez que la lista cambia**: crear QR o un
lote, editar un destino, importar, borrar, o atar un QR a un diseño. Corre
después de contestarle a la persona (`after()` de Next), así que no demora
ninguna operación, y si falla no rompe la operación que la disparó.

El panel muestra cuándo fue la última copia, con un botón para forzar una.
Eso es lo que evita el peor defecto de un respaldo automático: fallar en
silencio durante meses mientras creés que estás cubierto. Si la copia tiene
más de 7 días, la fecha aparece en rojo.

Ojo con lo que significa ese rojo: como la copia se guarda cuando la lista
cambia, "vieja" puede ser simplemente que no tocaste nada en una semana. Lo
preocupante es que esté vieja **y** hayas cambiado algo después.

Sin la variable todo esto queda inerte y el panel dice que el respaldo
automático no está configurado.

**Lo que cubre y lo que no:** vive en la cuenta de Vercel, así que te protege
del escenario probable —perder la base de Supabase— pero no de perder la
cuenta de Vercel. Para eso sigue haciendo falta bajar el CSV a mano cada
tanto y guardarlo en otro lado.

---

## Que ninguna placa impresa quede muerta

Una placa impresa no se puede corregir. Todo lo que sigue existe para que,
pase lo que pase del lado del servicio, quien escanea nunca vea un error.

### Destino de respaldo

`QR_FALLBACK_URL` es la red de seguridad. Si está definida, la ruta pública redirige
ahí en vez de mostrar una página de error cuando:

- Supabase no contesta (caída, pausa por inactividad, corte de red).
- El número escaneado no existe en la base.

Poné algo siempre útil: el Instagram de TOQA, o una página propia que explique
que la placa está en mantenimiento. Sin esta variable el comportamiento es el
de antes: una página en castellano con un 404, que es prolija pero es un
callejón sin salida para el que escaneó.

### Reintento y tiempo de espera

La ruta pública corta la consulta a Supabase a los 2,5 s. Si falla por error o por
corte de red reintenta una vez; si fue por timeout **no** reintenta, porque una
base colgada se vuelve a colgar y del otro lado hay alguien esperando. Peor
caso medido: 2,5 s hasta el respaldo.

### Keepalive diario

El plan gratuito de Supabase pausa los proyectos que pasan varios días sin
consultas, y una base pausada deja muertas todas las placas impresas hasta que
alguien la despierta a mano.

`vercel.json` programa `/api/cron/keepalive` una vez por día. Llama a
`resolve_qr` con el id `0`, que no existe: la consulta corre de verdad contra
Postgres (Supabase la cuenta como actividad) pero devuelve `null` y **no
registra ningún escaneo**, así que no ensucia las estadísticas.

Si definís `CRON_SECRET` en Vercel, la ruta exige
`Authorization: Bearer <CRON_SECRET>`, que es lo que manda Vercel solo.

### Chequeo de salud

`GET /api/health` recorre el mismo camino que un escaneo real y devuelve `200`
si la base responde o `503` si no. No expone claves, destinos ni números de QR.
Apuntá ahí un monitor gratuito (UptimeRobot y similares) para enterarte por
mail antes de que se queje un cliente.

### Lo que sigue dependiendo de vos

Ninguna de estas defensas cubre cambiar el nombre del proyecto en Vercel,
borrarlo, o perder la cuenta: eso cambia la dirección impresa y no tiene
arreglo. Ver la advertencia de `NEXT_PUBLIC_SITE_URL` más arriba.

---

## Migración desde la herramienta vieja

Esto es lo único crítico de todo el proceso: **las placas ya impresas apuntan a
URLs con números concretos, así que los IDs se tienen que conservar.**

1. Exportá desde la herramienta vieja un CSV con todos los códigos y sus
   destinos actuales.
2. Dejalo con estas columnas (mirá `supabase/ejemplo-import.csv`):

   ```csv
   numero,destino_actual,label
   0001,https://www.instagram.com/toqa.nfc/,Mesa 1
   ```

   También se aceptan `id` / `qr_code` para el número y
   `destino` / `destination_url` para el destino. `label` es opcional.
3. En el panel: **Importar CSV**. Los números se respetan tal cual y, si un
   número ya existía, se pisa su destino.
4. La importación reposiciona sola la secuencia de IDs, así que el próximo QR
   nuevo arranca después del último importado y nunca reusa un número.

Después de importar, verificá una placa real antes de dar de baja lo viejo.

---

## Export para imprenta

Desde el dashboard:

- **Exportar ZIP** — un PNG por QR (1024 px, listo para Canva) más `qrs.csv`.
- **Solo CSV** — el mismo CSV sin las imágenes.

Columnas del CSV:

| Columna | Contenido |
|---|---|
| `numero` | `0001` |
| `qr_code` | Link directo al PNG, para descargarlo |
| `destino_actual` | A dónde redirige hoy |
| `url_qr` | La URL fija impresa en la placa |

> El CSV sirve como inventario, **no para la Creación masiva de Canva**. Canva
> ignora las URLs de imagen —las toma como texto plano— y sólo acepta imágenes
> embebidas como *valor de celda* en un `.xlsx`, cosa que hay que hacer a mano.
> Para las placas terminadas usá `/dashboard/placa`.

Para lotes grandes: `/api/export/zip?from=1&to=1000` baja por tandas (el ZIP
admite hasta 1000 PNG por vez).

---

## Placas para imprenta

`/dashboard/placa` genera los diseños finales sin depender del plan de Canva.
Cada modelo de placa —Google Reseñas, Instagram, WhatsApp— es un **diseño**:
su PDF va de fondo vectorial y el QR se **dibuja encima como vectores**, así que
imprime nítido a cualquier tamaño y un lote de 1000 placas pesa poco más de un
megabyte.

### Plantillas de la imprenta (desde noviembre 2026)

Desde el 4/11/2026 los diseños son las **plantillas que arma la imprenta** en
Illustrator, y Canva ya no se usa. Son PDF en **CMYK**, todo vector, sin
tipografías, con sangrado de color, marcas de corte y la pieza terminada
marcada como caja de corte (`TrimBox`):

| Plantilla | Pieza | Qué trae |
|---|---|---|
| Vinilos redondos (Google, WhatsApp, Instagram) | 10 × 10 cm | El círculo de corte de 10 cm en magenta |
| Placas (Google, Instagram) | 10 × 20 cm | La placa de 10 × 15 y 5 cm en blanco abajo |

La página las reconoce solas por esa caja de corte (`src/lib/plantilla-imprenta.ts`)
y las trata distinto que a un PDF de Canva:

- **Salen tal cual.** Misma hoja, mismo sangrado, mismas marcas y su propia
  línea de corte. No se achican, no se recortan, no se les agrega margen ni
  `CutContour`. La hoja de salida lleva las mismas cajas de corte, sangrado y
  arte que la plantilla.
- **No se aplanan.** Aplanarlas las pasaría a una imagen RGB y perderían el
  vector y el CMYK. Al elegir el archivo, la casilla de aplanar desaparece.
- **El QR y el número van en CMYK.** Negro K 100 % (no negro de cuatro tintas,
  que sale con borde de colores) y los recuadros blancos al 0 %. Esto vale para
  todos los diseños, también los viejos.
- **El número sale igual que el de ejemplo.** La detección dibuja el número de
  ejemplo bien grande, compara su primer "0" con las tipografías disponibles y
  elige la que coincide, calcula el cuerpo exacto y copia el espacio entre
  cifras. El número real queda encima del de ejemplo con menos de 0,05 mm de
  diferencia. Tipografías (`src/lib/fuentes-numero.ts`, todas SIL OFL):
  - **Calibri Bold** en los vinilos redondos. Calibri es de Microsoft y no se
    puede distribuir, así que se usa **Carlito**, su copia libre con las mismas
    formas y medidas.
  - **Lato Semibold** en las placas.
  - **Noto Sans Bold** para los diseños de Canva que queden.
- **Vista previa.** Muestra la pieza cortada (el círculo o el rectángulo de la
  caja de corte) o, con "Ver la hoja completa", el PDF entero como va a la
  imprenta.
- **Reemplazar.** "Reemplazar el PDF del diseño" con una plantilla la guarda con
  su medida, sin ajustarla, y enseguida vuelve a ubicar el QR, el número y la
  tipografía. Los números ya atados al diseño siguen atados.

Si la plantilla de ejemplo de un diseño nuevo usa otra tipografía para el
número, hay que sumarla a `fuentes-numero.ts` (con licencia libre) o elegir la
más parecida en "Letra del número".

### Detección automática

Al subir un diseño, el sistema **busca el QR de ejemplo adentro del PDF** y fija
solo su posición y su tamaño. No hay que medir nada: se exporta el diseño de
Canva *con el QR puesto*, y el QR dinámico se estampa exactamente ahí encima
(el recuadro blanco tapa el viejo).

Lo mismo con el **número de placa** (0001, 0002…), que sirve para identificarla
si después hay que cambiarle el destino. Si el diseño ya trae un número de
ejemplo, el real va exactamente ahí. Si no, se busca la primera franja blanca
debajo del QR, porque el espacio inmediatamente pegado suele estar ocupado por
un texto del diseño.

Funciona rasterizando la página con pdf.js y localizando el código con jsQR, en
el navegador. Como jsQR sólo acepta un QR real, no se confunde con logos ni con
otras imágenes cuadradas del diseño. Ambas librerías se cargan bajo demanda: no
pesan en ninguna otra pantalla.

La posición se guarda como el **área de módulos**: la parte negra visible, lo
que se mide con una regla sobre la placa impresa. A propósito no incluye el
margen blanco, que se dibuja por fuera. Es lo que hace que el QR nuevo ocupe
exactamente el mismo espacio que el del diseño aunque tenga distinta cantidad de
módulos —el QR de Canva es versión 4 y el nuestro versión 3—, cosa que sí
importaría si se guardara el recuadro completo.

Si el diseño no trae QR, o si querés correrlo, los campos en milímetros están al
lado con el preview del PDF real.

### Cómo se usa

1. **Agregar el diseño.** Nombre + el PDF exportado de Canva. Queda guardado en
   la base: rediseñar no implica tocar código ni redesplegar.
2. **Revisar.** El preview muestra el PDF real, no una aproximación.
3. **Generar.** Escribís la cantidad, elegís el diseño, y en una sola operación
   se crean esos QR —numerados a continuación de los existentes, cada uno
   distinto— y se descarga el PDF listo para imprenta. PDF único multipágina o
   ZIP con un PDF por placa.

La pestaña *Reimprimir QR que ya tengo* hace lo mismo sobre números que ya
existen, sin crear ninguno: sirve para rehacer un archivo perdido o una
impresión arruinada. Ahí se puede forzar un diseño o dejar que cada QR use el
suyo. Debajo se listan los números de cada diseño en tramos seguidos
(`src/lib/numeros-por-diseno.ts`, que lee de a 1000): tocar un tramo carga
Desde y Hasta, y con un diseño elegido se reimprimen todos sus números de una
por POST con la lista exacta, así no entran los números de otro diseño que
queden en el medio.

Si un fondo tiene varias páginas (frente y dorso), cada placa las emite todas y
el QR va sólo en la que indique *Página del fondo*.

> Si exportás con marcas de recorte, la página del PDF es más grande que la
> placa terminada. La detección automática lo maneja igual, porque mide sobre el
> archivo real.

### Dos trampas de los PDF de Canva, ya contempladas

**Página definida en píxeles.** Un diseño de 10 cm pensado a 300 dpi se exporta
como una página de 416,7 mm y, mandado así a imprenta, saldría cuatro veces más
grande. Al subirlo se detecta y se ofrece normalizarlo al tamaño real.

**Origen de página desplazado.** Algunos export traen el `MediaBox` con un
offset (por ejemplo `y = 8,67 pt`). Si se incrusta sin declarar el bounding box,
el fondo queda corrido esos milímetros respecto del QR y del número. Por eso las
páginas se incrustan con su caja explícita.

### Para la imprenta: sin tipografías, con demasía (diseños de Canva)

Pedidos de la imprenta (octubre 2026), para los diseños de Canva. Las plantillas
de la imprenta ya vienen resueltas y no pasan por esto:

- **Sin tipografías.** El número de cada placa se dibuja con los contornos
  de su tipografía (`@pdf-lib/fontkit`), no como texto. Los fondos de Canva
  se **aplanan** en el navegador al subirlos (casilla "Aplanar para
  imprenta", tildada de entrada, `src/lib/aplanar-pdf.ts`): cada página pasa
  a ser un JPEG de 400 dpi con la medida exacta. Aplanar no mejora un logo
  borroso: el diseño tiene que salir de Canva como **"PDF para imprimir"**.
- **Reemplazar el fondo.** Cada diseño tiene "Reemplazar el PDF del diseño"
  (`POST /api/placa/designs/[id]/file`). El diseño sigue siendo el mismo, así
  que los números ya atados a él se pueden volver a generar. Si el PDF nuevo
  mide distinto, se ajusta a la medida del diseño.
- **Demasía en las placas.** Las rectangulares (10×15) conservan su medida.
  La hoja suma 3 mm en blanco por lado (106 × 156 mm) y la línea de corte
  `CutContour` va en el borde del diseño.
- El número va encima del recuadro blanco del QR. Si va antes, el margen
  blanco le tapa la parte de arriba cuando el diseño lo pone pegado.

### Vinilos circulares (diseños cuadrados de Canva)

Un diseño cuadrado de Canva (los vinilos de 10×10) se imprime redondo; los
rectangulares, como las placas de 10×15, no cambian. Las plantillas de la
imprenta ya traen su círculo de corte y no pasan por esto.

Todos salen **iguales**, sin importar cómo esté dibujado cada uno en Canva:
corte de 10 cm (el lado del diseño) y una franja blanca de 1 mm entre el aro de
color y el corte.

- **Medición.** Al cargar el diseño se mide el círculo de color: el primer tramo
  ancho de color mirando desde el borde por las diagonales (donde el aro no
  tiene cortes). Los fondos de color en las esquinas o los contornos finos no
  cuentan. Se guarda como *Círculo de color del diseño* y se puede corregir a
  mano.
- **PDF.** El diseño se agranda o achica desde el centro (hasta ±15 %) para que
  ese círculo termine a 1 mm del corte, y se recorta ahí: lo de afuera no se
  imprime. El QR y el número se mueven y escalan con el diseño. La hoja mide el
  corte más 2 mm por lado. La línea de corte va en el color especial
  `CutContour` (separación, 100 % magenta, sobreimpresión), que el plotter corta
  y no imprime.
- **Preview.** Muestra solo el círculo, como queda cortado, y avisa si el QR o
  el número quedan a menos de 3 mm del corte.
- Un PDF por vinilo: los botones de **ZIP**.

## Canva (dado de baja)

Hubo una pestaña `/dashboard/canva` que generaba placas con la Canva Connect
API, pero nunca se usó: el autofill de plantillas solo existe en Canva
Enterprise. Se sacó el 4/11/2026, junto con sus rutas (`/api/canva/*`) y
`src/lib/canva.ts`, cuando los diseños pasaron a ser las plantillas de la
imprenta. Las tablas `canva_connections`, `canva_batches` y `canva_batch_items`
siguen en `supabase/schema.sql` sin uso; no molestan y no hace falta borrarlas.

## Instalar el panel en el celular (PWA)

`src/app/manifest.ts` (servido en `/manifest.webmanifest`), los íconos de
`public/iconos/` y `src/app/icon.png` / `apple-icon.png` hacen que el sitio se
pueda instalar como app desde Chrome ("Instalar app") o Safari ("Agregar a
inicio"), sin Play Store. Abre `/dashboard` a pantalla completa; si no hay
sesión, el panel manda al login como siempre.

**No hay service worker, a propósito.** Chrome ya no lo exige para instalar, y
un service worker que cachee respuestas podría servir un destino viejo en las
rutas de los QR o una versión vieja del panel. Sin él, la app siempre muestra
el sitio en vivo. El ícono maskable (`toqa-maskable-512.png`) deja el logo dentro
de la zona segura para que Android lo recorte en círculo sin comerse letras.

## Seguridad

- Todas las tablas tienen RLS activo. El rol `anon` no puede leer ni escribir
  ninguna tabla.
- El visitante del QR entra por una única función `resolve_qr()` que registra el
  escaneo y devuelve el destino, sin exponer el listado de QRs ni las estadísticas.
- El PNG del QR (`/api/qr/[id]/png`) es público a propósito: sólo codifica la URL
  la ruta pública del QR, y así Canva puede descargarlo.
- Los exports y todo `/dashboard` requieren sesión.

## Estructura

```
src/
  app/
    r/[id]/route.ts            redirect público + registro del escaneo
    login/                     login con Supabase Auth
    dashboard/                 listado, detalle, gráfico, placas, Canva
    api/
      qr/[id]/png/             PNG del QR (público)
      export/{csv,zip}/        export para imprenta
      placa/                   diseños, posición del QR, preview y lotes PDF
      canva/                   OAuth, lotes, procesamiento, PDFs
  lib/                         QR, CSV, Supabase, Canva, placas, detección
supabase/
  schema.sql                   tablas, vistas, funciones, RLS y permisos
  ejemplo-import.csv           formato del CSV de migración
```

## Comandos

```bash
npm run dev        # desarrollo
npm run build      # build de producción
npm run typecheck  # chequeo de tipos
```
