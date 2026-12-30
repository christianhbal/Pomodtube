# Pomodtube

Pomodoro con video de YouTube, lluvia y estadísticas en una app con menú
lateral flotante. Monorepo TypeScript con frontend y backend separados.

```
.
├── apps/
│   ├── mobile/          # App Expo (iOS, Android, web) — frontend
│   │   ├── App.tsx      # Navegación por pestañas + timer compartido
│   │   ├── vercel.json   # Build web + headers de seguridad
│   │   └── src/
│   │       ├── components/
│   │       │   ├── AppBackdrop.tsx        # Fondo vivo (lluvia o fotos propias) y tema vidrio oscuro
│   │       │   ├── AppBackdropProvider.tsx # Fondo por usuario (default / hasta 3 fotos)
│   │       │   ├── AppBackgroundModal.tsx # Panel para elegir/subir fotos de fondo
│   │       │   ├── NavRail.tsx           # Menú lateral flotante (Home, Focus + YouTube, Stats, Perfil)
│   │       │   ├── BrandLogo.tsx         # Logo principal + nombre Pomodtube
│   │       │   ├── HomeScreen.tsx        # Home con logo, timer, racha y frase
│   │       │   ├── HomeTimerCard.tsx     # Pomodoro y Focus funcionales en Home
│   │       │   ├── DailyStreakCard.tsx   # Racha diaria de foco (abajo a la izquierda)
│   │       │   ├── DailyQuote.tsx        # Frase del día (arriba a la derecha)
│   │       │   ├── FocusScreen.tsx       # Panel completo (video, estadísticas, objetivos y timer)
│   │       │   ├── StatsScreen.tsx       # Pestaña de estadísticas
│   │       │   ├── ProfileScreen.tsx     # Editar cuenta y eliminar cuenta
│   │       │   ├── AuthPanel.tsx         # Login / registro
│   │       │   ├── AuthProvider.tsx      # Sesión + sincronización
│   │       │   ├── YouTubePane.tsx       # WebView nativo
│   │       │   ├── YouTubePane.web.tsx   # iframe para la build web
│   │       │   ├── YouTubePicker.tsx     # Pegar link o ID de YouTube
│   │       │   ├── SuggestionsRail.tsx   # Sugerencias del mismo canal
│   │       │   ├── StatsPane.tsx         # Contenedor de estadísticas
│   │       │   ├── WeeklyStats.tsx       # Barras + promedio diario destacado
│   │       │   ├── GoalsPanel.tsx        # Objetivos marcables
│   │       │   └── TimerPane.tsx
│   │       ├── hooks/
│   │       │   ├── usePomodoro.ts        # Motor del timer (timestamp)
│   │       │   ├── useFocusBackground.ts
│   │       │   ├── useDailyStreak.ts     # Racha desde el historial de sesiones
│   │       │   └── useWeeklyStats.ts
│   │       ├── lib/
│   │       │   ├── auth.ts               # Cliente de auth, perfil y tokens
│   │       │   ├── dailyQuote.ts         # Frases precargadas que rotan por fecha
│   │       │   ├── youtube.ts            # Parseo y validación de URLs
│   │       │   ├── youtubeSuggestions.ts # Backend + historial / lista curada
│   │       │   ├── appBackdropShared.ts   # Rotación cada 1 minuto + fotos por defecto
│   │       │   ├── appBackground.ts       # API del fondo de la app
│   │       │   ├── pickBackgroundImage.ts # Galería + compresión en nativo (.web.ts en web)
│   │       │   ├── focusBackground.ts    # Fondo del timer sincronizado por cuenta
│   │       │   └── sessionHistory.ts     # Historial local/caché + estadísticas
│   │       └── theme.ts
│   │   └── assets/rain/                  # 3 fotos de ambientes lluviosos (café y estudio) para toda la app
│   └── backend/         # Fastify + TypeScript — backend
│       ├── src/
│       │   ├── account.ts   # GET/PATCH/DELETE /v1/account
│       │   ├── app.ts       # Plugins, CORS, errores
│       │   ├── auth.ts      # Registro/login, JWT y middleware
│       │   ├── backgrounds.ts # Fondo de la app + fondo de foco por usuario
│       │   ├── config.ts    # GET /v1/config
│       │   ├── env.ts       # Validación de configuración (Zod)
│       │   ├── health.ts    # GET /health
│       │   ├── index.ts     # Arranque y shutdown
│       │   ├── load-env.ts  # Carga .env
│       │   ├── session.ts   # Esquema de sesión (Zod)
│       │   ├── sessions.ts  # GET/POST /v1/sessions
│       │   ├── goals.ts     # Objetivos + marcar hecho
│       │   ├── youtube.ts   # Sugerencias según video e historial
│       │   ├── youtubeHistory.ts # Historial de videos por usuario
│       │   ├── userMetadata.ts # Respaldo en metadatos si falta SQL
│       │   ├── validation.ts # Validación de texto e IDs (Zod)
│       │   └── supabase.ts  # Clientes auth/admin/user
│       └── .env.example
├── brand/               # Logo principal (SVG/PNG) e icono a sangre (SVG/PNG)
├── logo.jpg             # Logo principal completo sobre fondo claro
├── supabase-migration.sql # SQL para Supabase (perfiles, fondos, goals, caché YouTube)
├── package.json         # Workspaces npm
└── .gitignore
```

## Requisitos

- Node.js >= 22.13
- npm 10+

## Instalación

```bash
npm install
```

## Correr la app móvil

```bash
npm run mobile          # Expo dev server
npm run mobile:android  # Android
npm run mobile:ios      # iOS
npm run mobile:web      # Web (usa iframe)
```

### Probarlo en el celular

Esto **no es solo una web responsive**: `apps/mobile` es una app **Expo
(React Native)**, así que corre nativa en Android e iOS y también tiene build
web.

- **Con Expo Go** (para probar sin compilar): instalá Expo Go en el teléfono,
  arrancá `npm run mobile` en la PC y escaneá el QR (misma red Wi-Fi; si no
  conecta, `npm run mobile -- --tunnel`). Los módulos de galería
  (`expo-image-picker` / `expo-image-manipulator`) vienen incluidos en Expo Go.
- **API**: en `apps/mobile/.env` poné la URL pública del backend (Render/Fly/
  Railway) o la IP de tu PC en la red (`http://192.168.x.x:3001`, con el
  backend en `HOST=0.0.0.0`). `127.0.0.1` en el celular apunta al celular, no a
  la PC.
- **App instalable / tiendas**: compilá con EAS
  (`npx eas-cli@latest build --platform android --profile preview` genera un
  APK; `--platform ios` para iOS). `app.json` ya declara el permiso de fotos
  para la personalización del fondo.

## Conectar la app con el backend

En `apps/mobile/.env`:

```bash
EXPO_PUBLIC_API_URL=http://127.0.0.1:3001
```

En la web local funciona con `127.0.0.1`. Para el celular, usá la URL pública
del backend deployado (Render/Fly/Railway): `127.0.0.1` en el teléfono apunta
al teléfono, no a la PC.

## Login y pestañas

El timer funciona sin cuenta. **YouTube, las estadísticas y el perfil requieren
iniciar sesión**; si no hay sesión, esas pestañas muestran el panel de acceso.
El registro está abierto: cualquier persona puede crear una cuenta desde la app
con nombre, email y contraseña (el backend aplica un límite de 5 registros por
minuto por IP).

El menú izquierdo es una píldora oscura y translúcida, flotante y sin texto,
que se camufla con el fondo. Tiene seis pestañas con iconos:

- **Home** (casa): portada con logo grande, tres fotos de ambientes lluviosos
  (ventanas de café y estudio) que rotan cada **1 minuto** — o hasta 3 fotos
  propias, si las personalizaste —, **frase del día** arriba a la derecha,
  **racha diaria**
  abajo a la izquierda y un **Pomodoro / Focus funcional centrado** más grande
  que comparte el motor del timer con el Panel completo. Los iconos del selector
  de fondo y los puntos de rotación van **apilados arriba** del rótulo «Lluvia ·
  café y estudio» (no al costado): el selector alterna entre **lluvia por
  defecto** y **elegir fotos propias** (abre el panel para subir/cambiar fotos).
  Desde el botón **Abrir
  aplicación completa** se accede al Panel completo (si no hay sesión, pide
  iniciar sesión para acceder a YouTube) o a Estadísticas.
- **Panel completo** (pantalla con play y reloj): el layout de
  trabajo completo con video, sugerencias, estadísticas, objetivos y timer. El
  timer sigue corriendo al cambiar de pestaña.
- **Estadísticas**: la vista completa de promedios y minutos de foco.
- **Plan de estudios (Experimental)**: subí el PDF de tu carrera y se arma el
  plan por **años y cuatrimestres**, enlazado a tu perfil. Tocá una materia
  una vez para que pase a **amarillo** (en curso) y dos veces para **verde**
  (finalizada); un tercer toque vuelve a pendiente. También permite agregar o
  quitar materias a mano y reemplazar el PDF.
- **Sonidos** (auricular): mezcla de ambiente.
- **Perfil**: datos de la cuenta y eliminación.

Todas las pestañas comparten el mismo fondo (`AppBackdrop.tsx`), que sigue
rotando cada minuto aunque cambies de pestaña, y el mismo estilo de paneles de
vidrio oscuro (`theme.ts` → `glass`). Las fuentes y licencias de las fotos por
defecto están en `apps/mobile/assets/rain/CREDITS.md`. Así pasar de Home al
Panel completo, Estadísticas o Perfil se siente como la misma app. En vertical,
el Panel completo se recorre como una página para que video, estadísticas,
objetivos y timer tengan altura usable en el celular.

La **frase del día** se elige de una lista precargada (`dailyQuote.ts`) según
la fecha local: no consulta Google ni usa API key, cuota o red. La **racha
diaria** cuenta días consecutivos con al menos una sesión de foco; si hoy
todavía no hubo sesión pero ayer sí, la racha sigue viva hasta terminar el día.

### Ambiente sonoro

La pestaña **Sonidos** permite armar una mezcla de lluvia, lluvia fuerte,
tormenta, viento, olas y fogata con sonidos de campo reales en loop y volumen
independiente. La mezcla se guarda localmente en el dispositivo.

Los sonidos elegidos se reproducen solos con una entrada gradual cuando empieza
una sesión de foco: la fase de 25 minutos del Pomodoro o el cronómetro de Focus
libre. Se pausan al pausar, reiniciar, saltar o terminar el foco, y no suenan
durante las pausas. Los botones de cada tarjeta permiten escuchar la mezcla
antes o silenciarla a mano sin borrar lo elegido. Los créditos de las
grabaciones están en `apps/mobile/assets/sounds/CREDITS.md`.

### Perfil y cuenta

En **Perfil** se pueden cambiar los valores editables de la cuenta:

- Nombre para mostrar (se guarda en `public.profiles.display_name` y se
  sincroniza con `user_metadata.displayName`; aplica tanto a cuentas nuevas como
  a usuarios ya registrados).
- Email de acceso (se actualiza confirmado; el próximo login usa el nuevo).
- Contraseña nueva (mínimo 8 caracteres).

También se puede **eliminar la cuenta** con confirmación en dos pasos. Se borra
el usuario de Supabase Auth y, por las relaciones `on delete cascade`, sus
sesiones, objetivos, fondo e historial de YouTube. No requiere SQL nuevo.

### Marca

El logo principal es el reloj con lluvia, sector verde y play:

- `logo.jpg` (raíz): logo completo sobre fondo claro, tal como se pidió.
- `brand/logo.svg`: fuente vectorial del logo completo.
- `brand/pomodtube-icon.svg` / `.png`: versión a sangre para iconos.
- `apps/mobile/assets/icon.png`, `favicon.png` y `splash-icon.png`: iconos de la
  app generados desde el logo nuevo.
- `apps/mobile/assets/flame.png`: llama (tintable) del widget de racha diaria.
- `BrandLogo.tsx`: muestra el icono principal junto al nombre `Pomodtube`; en Home
  se usa grande (68 px en escritorio, 52 px en pantallas angostas) para que se
  vean los detalles.
- `NavRail.tsx`: menú flotante solo con iconos (casa, video con play + reloj,
  barras y perfil) para no tapar el fondo.

## Sugerencias de YouTube (sin buscador)

La app no tiene buscador: se pega una URL/ID y al costado (o abajo en
pantallas angostas) aparece una lista de sugerencias. Al tocar una cambia el
video.

Las sugerencias salen del **video actual y del historial de la cuenta**:

- Se guardan los últimos 30 videos reproducidos por usuario (`youtube_history`,
  con respaldo en metadatos si todavía no corriste el SQL).
- El pool son las subidas del canal del video actual **y** de los canales de
  los videos que ya reprodujiste (hasta 5 canales).
- Se ordenan por parecido de título con el video actual y se excluyen los ya
  vistos.
- `videos.list` cuesta 1 unidad por pedido; `channels.list` +
  `playlistItems.list` cuestan 2 unidades por canal nuevo. Las subidas de cada
  canal se cachean 7 días en Supabase y en memoria. No usa `search.list` (100
  unidades por llamada).
- Sin key o si el backend falla, la app muestra una lista curada local.

1. Creá una API key en https://console.cloud.google.com/apis/credentials
2. Habilitá **YouTube Data API v3**.
3. En `apps/backend/.env` agregá:

   ```bash
   YOUTUBE_API_KEY=tu_key
   ```

4. En el hosting del backend (Render/Fly/Railway) cargá la misma variable.
5. Sacá `EXPO_PUBLIC_YOUTUBE_API_KEY` de `apps/mobile/.env` y de Vercel: la key
   **no** va en el cliente.
6. Corré `supabase-migration.sql` en el SQL Editor de Supabase (crea el
   historial `youtube_history`, la caché de canales `youtube_related_cache` y lo
   necesario para fondos y objetivos).

## Fondo de la app

El fondo de **toda la app** rota cada **1 minuto**:

- **Por defecto**: las 3 fotos de lluvia incluidas (`assets/rain/`).
- **Personalizado**: hasta **3 fotos propias** que subís desde el botón
  **Personalizar fondo** de Home (galería en celular, selector de archivos en
  web). Se muestran **enteras, sin zoom ni recorte**, sobre un relleno
  desenfocado de la misma foto para que no queden bordes negros. Podés cambiar
  o quitar cada foto y volver a "Por defecto" cuando quieras, conservando tus
  fotos guardadas.

Las fotos se achican y comprimen en el cliente antes de subir. Con sesión se
guardan en Supabase por usuario (`app_backgrounds`) y se cachean en el
dispositivo para que aparezcan al instante y sigan visibles sin conexión; sin
sesión quedan solo en el dispositivo, y al iniciar sesión por primera vez se
reclaman a la cuenta. Requiere correr `supabase-migration.sql` una vez.

## Plan de estudios (experimental)

La solapa **Plan de estudios** (ícono de gorra con punto ámbar, entre
Estadísticas y Sonidos) analiza un PDF del plan de estudios y organiza las
materias por **años y cuatrimestres**. Todo queda enlazado a tu cuenta
(`study_plans` en Supabase, con caché local por usuario).

- **1 toque** sobre una materia → amarillo (*en curso*).
- **2 toques** → verde (*finalizada*).
- **3 toques** → vuelve a pendiente.
- Podés agregar/quitar materias y subir otro PDF; los estados se conservan
  cuando el nombre de la materia coincide.

El backend extrae el texto del PDF **con coordenadas** (FlateDecode +
operadores `Tj`/`TJ`, sin dependencias nativas) y lo analiza:

- **Tablas con columna «MATERIAS»** (como el plan de la UCA): toma únicamente
  esa columna por posición X e ignora código, horas (HS), tipos (T/P) y
  correlatividades. Las líneas de la grilla y las etiquetas de año /
  cuatrimestre (incluso rotadas en la columna izquierda) definen los bloques.
- Si no hay tabla, con `AI_API_KEY`, `AI_BASE_URL` y `AI_MODEL` en
  `apps/backend/.env` usa un modelo compatible con la API de OpenAI (también
  instruido a tomar solo la columna de materias); sin clave, usa el analizador
  estructural local.
- Los PDFs escaneados (solo imágenes) no tienen texto extraíble: en ese caso
  el plan queda vacío para completarlo a mano.

Requiere correr `supabase-migration.sql` para crear `study_plans`.

## Fondo de foco

La foto se elige desde el panel del timer (web) y se guarda en Supabase por
usuario (`focus_backgrounds`), con caché local en cada dispositivo. Por eso
aparece también al iniciar sesión en otra máquina. Requiere correr
`supabase-migration.sql` una vez.

La imagen se muestra **dentro del recuadro del timer** (no ocupa toda la
página).

## Estadísticas semanales

Cada fase completada se guarda en el dispositivo y, si hay sesión, se sube a
Supabase. Al iniciar sesión se baja el historial remoto y se une con el local.
La tarjeta **Esta semana** muestra los minutos de foco de lunes a domingo. En
Semana y Mes se ve grande el **promedio diario** y chiquito el total del
período. El promedio divide por los días corridos desde el lunes (en semana) o
desde el día 1 (en mes) hasta hoy.

## Correr el backend

El backend usa **Supabase Auth** para login/registro y **Supabase Postgres**
para las sesiones. La app nunca ve la `service_role`: solo el backend la usa
para crear usuarios.

1. Creá un proyecto en [database.new](https://database.new).
2. En **Project Settings → API** copiá:
   - `Project URL` → `SUPABASE_URL`
   - `Publishable/anon key` → `SUPABASE_ANON_KEY`
   - `Service role key` → `SUPABASE_SERVICE_ROLE_KEY` (solo backend)
3. Copiá el `.env` y completalo:

   ```bash
   cp apps/backend/.env.example apps/backend/.env
   ```

4. En el **SQL Editor** de Supabase, corré:

   ```sql
   create table public.sessions (
     id text primary key,
     user_id uuid not null default auth.uid()
       references auth.users(id) on delete cascade,
     phase text not null check (phase in ('focus', 'short', 'long')),
     started_at timestamptz not null,
     ended_at timestamptz not null,
     duration_seconds integer not null check (duration_seconds > 0),
     completed boolean not null default true,
     created_at timestamptz not null default now()
   );

   alter table public.sessions enable row level security;

   create policy "sessions_select_own"
     on public.sessions for select
     using (auth.uid() = user_id);

   create policy "sessions_insert_own"
     on public.sessions for insert
     with check (auth.uid() = user_id);

   create policy "sessions_update_own"
     on public.sessions for update
     using (auth.uid() = user_id)
     with check (auth.uid() = user_id);

   create policy "sessions_delete_own"
     on public.sessions for delete
     using (auth.uid() = user_id);

   create index sessions_user_ended_idx
     on public.sessions (user_id, ended_at desc);

   grant select, insert, update, delete on public.sessions to authenticated;
   ```

   Después corré también `supabase-migration.sql` (raíz del repo): crea/ajusta
   `profiles`, `focus_backgrounds`, `app_backgrounds`, agrega `done` a `goals` y
   crea las cachés de YouTube.

5. En **Authentication → Providers → Email**, desactivá
   **"Allow new users to sign up"**. El registro de la app crea usuarios
   únicamente desde el backend con la `service_role` y `email_confirm: true`;
   nadie puede registrarse directo contra Supabase. El endpoint de registro es
   abierto y tiene rate limit de 5 pedidos por minuto.

6. Arrancá:

   ```bash
   npm run backend         # tsx watch en http://127.0.0.1:3001
   ```

En Render/Fly/Railway usá `HOST=0.0.0.0` y agregá la URL de la web a
`CORS_ORIGINS`.

### Endpoints

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/health` | No | Estado del servicio |
| `GET` | `/v1/config` | No | Duraciones por defecto |
| `POST` | `/v1/auth/register` | No (rate limit 5/min) | Crea usuario con nombre, email y contraseña; devuelve JWT |
| `POST` | `/v1/auth/login` | No | Devuelve JWT + refresh token |
| `POST` | `/v1/auth/refresh` | No | Renueva el JWT |
| `GET` | `/v1/auth/me` | JWT | Usuario actual |
| `GET` | `/v1/account` | JWT | Datos de la cuenta (`email`, `displayName`) |
| `PATCH` | `/v1/account` | JWT | Cambia nombre, email o contraseña |
| `DELETE` | `/v1/account` | JWT | Elimina la cuenta y sus datos en cascada |
| `GET` | `/v1/sessions` | JWT | Últimas sesiones del usuario |
| `POST` | `/v1/sessions` | JWT | Registra una sesión |
| `GET` | `/v1/goals` | JWT | Objetivos y parciales del usuario |
| `POST` | `/v1/goals` | JWT | Crea un objetivo o parcial |
| `PATCH` | `/v1/goals/:id` | JWT | Marca/desmarca como hecho (`done`) |
| `DELETE` | `/v1/goals/:id` | JWT | Borra un objetivo o parcial |
| `GET` | `/v1/focus-background` | JWT | Fondo de foco guardado |
| `POST` | `/v1/focus-background` | JWT | Guarda el fondo de foco |
| `DELETE` | `/v1/focus-background` | JWT | Quita el fondo de foco |
| `GET` | `/v1/app-background` | JWT | Fondo de la app (`mode` + hasta 3 `images`) |
| `POST` | `/v1/app-background` | JWT | Guarda el fondo de la app (default o custom) |
| `GET` | `/v1/study-plan` | JWT | Plan de estudios guardado en el perfil |
| `POST` | `/v1/study-plan/parse` | JWT | Analiza un PDF y guarda el plan estructurado |
| `PUT` | `/v1/study-plan` | JWT | Guarda cambios de estado/materias del plan |
| `DELETE` | `/v1/study-plan` | JWT | Borra el plan del perfil |
| `GET` | `/v1/youtube/related/:videoId` | JWT | Sugerencias del canal (cacheadas) |

```bash
# Login: copiá accessToken de la respuesta
curl -X POST http://127.0.0.1:3001/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"vos@ejemplo.com","password":"tu-password"}'

# Sesión
curl -X POST http://127.0.0.1:3001/v1/sessions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"phase":"focus","startedAt":"2026-11-09T10:00:00Z","endedAt":"2026-11-09T10:25:00Z","durationSeconds":1500}'
```

El `user_id` lo pone el JWT y RLS verifica que coincida. No se puede leer ni
escribir una sesión de otro usuario.

## Checks

```bash
npm run typecheck     # mobile + backend
npm run lint          # mobile
npm run backend:build # compila el backend a dist/
```

## Publicar la web en Vercel

Vercel te da un dominio gratis `https://tu-app.vercel.app`; no hace falta
comprar uno. La web es pública: se abre directamente, sin usuario ni
contraseña.

### 1. Probar el build local

```bash
npm run build:web -w @foco/mobile
# genera apps/mobile/dist/
```

### 2. Crear el proyecto en Vercel

1. Subí el repo a GitHub.
2. En Vercel: **Add New → Project** e importá el repo.
3. Configurá:
   - **Root Directory**: `apps/mobile`
   - **Framework Preset**: Other
   - **Build Command**: `npm run build:web`
   - **Output Directory**: `dist`
4. En **Environment Variables** agregá:
   - `EXPO_PUBLIC_API_URL` → la URL pública del backend
5. Deploy. En el backend, agregá la URL de Vercel a `CORS_ORIGINS` y cargá
   `YOUTUBE_API_KEY` (junto con las variables de Supabase, si no estaban).

La app se abre directamente y el registro está abierto desde la propia pantalla
de acceso.

### 3. Compartir

Pasale a tus amigos la URL:

- URL: `https://tu-app.vercel.app`

No necesitan credenciales extra para entrar; crean su cuenta desde la app.

### Notas

- Las estadísticas se guardan en Supabase por usuario (RLS). La app se conecta
  al backend en el próximo paso.
- La key de YouTube ya no viaja en el bundle web: vive solo en el backend.

---

## Modelo de seguridad

### Qué está protegido

| Riesgo | Mitigación |
|---|---|
| Fuga de secretos | `.env` ignorado por git; `.env.example` sin valores reales |
| Abuso de la API key de YouTube | Key solo en el backend, endpoint con auth + rate limit, caché 7 días y costo de 3 unidades por video |
| API expuesta a la red | Bind por defecto a `127.0.0.1`, no `0.0.0.0` |
| CORS abierto | Allowlist explícita; sin `*` y sin credenciales |
| Fuerza bruta / abuso | Rate limit global (100/min) y auth (5-20/min) |
| Inputs malformados | Validación Zod de todo lo que entra, con largos máximos y sin caracteres de control |
| Inyección SQL | Sin SQL concatenado: Supabase/PostgREST parametriza filtros y valores; entradas, IDs, emails y data URLs de imagen se validan con Zod antes de consultar |
| Inyección / XSS en el WebView | La URL se construye solo con un ID de 11 caracteres (`[A-Za-z0-9_-]`) |
| Navegación del WebView a sitios ajenos | `onShouldStartLoadWithRequest` permite solo YouTube/Google |
| Acceso a archivos locales desde el WebView | `allowFileAccess={false}` |
| Contenido mixto HTTP | `mixedContentMode="never"` |
| Fuga de tokens en logs | `redact` de `authorization` y `cookie` |
| Filtración de errores internos | Handler devuelve códigos genéricos; stack solo en logs |
| Abuso del registro abierto | Rate limit de 5 registros por minuto por IP + límites de tamaño de body |
| Acceso a datos de otro usuario | RLS en Postgres + JWT validado en el backend |
| Escalada con `service_role` | Solo backend; nunca en la app |
| Eliminación de cuenta | Requiere JWT propio + confirmación explícita en la UI; borra en cascada |
| Payloads gigantes | `bodyLimit` base de 16 KB; las rutas de fondos tienen límite propio (1,5 MB / 3,2 MB) y validan data URLs de imagen |
| Conexiones colgadas | `connectionTimeout` y `requestTimeout` |

### Qué NO está resuelto todavía

- **TLS**: en local es HTTP. En producción va detrás de un proxy con HTTPS
  (Fly.io, Railway, Caddy, Cloudflare).
- **Rate limit distribuido**: el actual es en memoria, por instancia.
- **Revocación al logout**: la app borra los tokens; el access token expira en
  1 hora.
- **Confirmación de email**: el registro usa `email_confirm: true`. Si querés
  verificar emails, hay que configurar SMTP.
- **Rotación de secretos**: pendiente.
- **Tests**: no hay suite todavía.

### Reglas para el frontend

- **Nunca** poner secretos en la app: todo lo que va al bundle es público
  (`EXPO_PUBLIC_*` incluido). La key de YouTube vive solo en el backend
  (`apps/backend/.env`).
- Tokens de usuario: `expo-secure-store` en nativo; en web, `localStorage`.
  Nunca en `AsyncStorage`.
- `AsyncStorage` solo guarda preferencias no sensibles (el ID del video, los
  fondos cacheados) y el historial de estudio local/caché.

### Nota legal

La app usa el **reproductor oficial embebido** de YouTube. No descarga, no
extrae streams y no reproduce en segundo plano. El video debe permanecer
visible (mitad superior), que es la condición de uso del IFrame Player.

---

## Decisiones de arquitectura

- **Sin paquete `shared` todavía**: la app consume la API con tipos locales.
  Si crece, extraemos `packages/shared` (o generamos tipos desde OpenAPI).
- **Supabase Postgres + Auth**: RLS por usuario, sin JSON en disco. El backend
  valida el JWT y no genera tokens propios.
- **`endAt` en vez de contador**: el timer es correcto aunque la app se
  suspenda o se recargue.
