# ANAHION API

API REST en NestJS para el panel privado y el catálogo público.

## Inicio local

1. Copia `.env.example` como `.env`.
2. Configura `JWT_SECRET` con al menos 32 caracteres aleatorios, `ADMIN_EMAIL` y `ADMIN_PASSWORD` con mínimo 12 caracteres.
3. Ejecuta `npm install` y `npm run start:dev`.

Al iniciar se crean las migraciones SQLite, las cuatro categorías, el contenido de muestra y los productos a partir de las imágenes de `../anahion-web/public`. Las fotos que se suban desde el admin quedan en `uploads/` y la base se guarda en `data/`.

La documentación interactiva está en `http://localhost:4000/docs`. El panel usa `http://localhost:4000/api/v1` por defecto. Ajusta `CORS_ORIGINS` y `ANAHION_API_URL` al desplegar en otros dominios, y conserva `data/` y `uploads/` en almacenamiento persistente.

## Rutas principales

- Públicas: `GET /api/v1/public/store` y `GET /api/v1/public/products/:slug`.
- Autenticación: `POST /api/v1/auth/login` (JWT de acceso de 15 minutos).
- Administración autenticada: `/api/v1/admin/products`, `/categories`, `/content` y `/uploads`.

La aplicación usa migraciones y `synchronize: false`; los cambios de esquema deben agregarse como migraciones TypeORM.
