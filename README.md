# ANAHION API

API NestJS para el panel privado y el catálogo público. En local usa SQLite si no existe una URL PostgreSQL; en Vercel exige `DATABASE_URL` o `POSTGRES_URL` y aplica migraciones PostgreSQL con `synchronize: false`.

## Local

1. Copia `.env.example` a `.env`.
2. Define `JWT_SECRET` (32 caracteres aleatorios o más), `ADMIN_EMAIL` y `ADMIN_PASSWORD` (12 caracteres o más).
3. Ejecuta `npm install` y `npm run start:dev`.

El primer inicio crea las tablas, las categorías y el contenido inicial, e importa el catálogo de `../anahion-web/public`. Las fotos nuevas se guardan localmente en `uploads/` mientras no esté configurado `BLOB_READ_WRITE_TOKEN`.

## Vercel

- Añade PostgreSQL desde Marketplace (Neon) al proyecto API. Vercel provee `DATABASE_URL` o `POSTGRES_URL`.
- Crea un store público Vercel Blob y conecta `BLOB_READ_WRITE_TOKEN`.
- Configura `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS` y despliega. Visita `/api/v1/public/health` para iniciar la función y aplicar la migración inicial.
- Para transferir el SQLite local, vincula este directorio con el proyecto Vercel, trae las variables con `vercel env pull .env` y ejecuta `npm run migrate:sqlite-to-postgres`. Detén antes el proceso local para copiar una instantánea consistente.

La documentación API es `/docs`; la API usa el prefijo `/api/v1`. Las rutas públicas son `/public/store` y `/public/products/:slug`; las rutas administrativas están protegidas por JWT.
