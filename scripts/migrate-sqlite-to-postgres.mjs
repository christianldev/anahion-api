import 'dotenv/config';
import Database from 'better-sqlite3';
import { put } from '@vercel/blob';
import pg from 'pg';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { Pool } = pg;
const projectDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sqlitePath = path.resolve(projectDir, process.env.SQLITE_FILE ?? './data/anahion.sqlite');
const uploadsDir = path.resolve(projectDir, 'uploads');
const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

if (!connectionString) throw new Error('Define DATABASE_URL o POSTGRES_URL en anahion-api/.env.');
if (!existsSync(sqlitePath)) throw new Error(`No existe la base SQLite local: ${sqlitePath}`);
if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('Define BLOB_READ_WRITE_TOKEN para migrar las fotos subidas al almacenamiento persistente.');

const sqlite = new Database(sqlitePath, { readonly: true, fileMustExist: true });
const pool = new Pool({ connectionString, max: 2, connectionTimeoutMillis: 10_000 });

function jsonText(value, fallback) {
  if (typeof value === 'string') return value;
  return JSON.stringify(value ?? fallback);
}

async function migrateUploadedImages(value) {
  const images = JSON.parse(jsonText(value, []));
  return Promise.all(images.map(async (image) => {
    if (!image.startsWith('/uploads/')) return image;
    const fileName = path.basename(decodeURIComponent(new URL(image, 'http://local').pathname));
    const filePath = path.join(uploadsDir, fileName);
    if (!existsSync(filePath)) throw new Error(`No se encontró la imagen local ${filePath}`);
    const contentType = ({ '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' })[path.extname(fileName).toLowerCase()];
    if (!contentType) throw new Error(`Formato no soportado para la imagen ${fileName}`);
    const blob = await put(`products/${fileName}`, await readFile(filePath), { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType });
    return blob.url;
  }));
}

async function run() {
  const categoryRows = sqlite.prepare('SELECT * FROM categories ORDER BY sortOrder, name').all();
  const productRows = sqlite.prepare('SELECT * FROM products ORDER BY sortOrder, createdAt').all();
  const adminRows = sqlite.prepare('SELECT * FROM admins ORDER BY createdAt').all();
  const contentRows = sqlite.prepare('SELECT * FROM site_content ORDER BY key').all();
  const migratedProducts = await Promise.all(productRows.map(async (row) => ({ ...row, images: await migrateUploadedImages(row.images) })));
  const client = await pool.connect();
  const categoryIds = new Map();

  try {
    await client.query('BEGIN');
    const tables = await client.query(`SELECT to_regclass('public.categories') AS categories, to_regclass('public.products') AS products, to_regclass('public.admins') AS admins, to_regclass('public.site_content') AS content`);
    if (Object.values(tables.rows[0]).some((name) => !name)) throw new Error('La API aún no creó las tablas PostgreSQL. Iníciala primero con DATABASE_URL configurada.');

    for (const row of categoryRows) {
      const result = await client.query(`INSERT INTO categories (id, name, slug, description, "imageUrl", "sortOrder", "isActive")
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, "imageUrl" = EXCLUDED."imageUrl", "sortOrder" = EXCLUDED."sortOrder", "isActive" = EXCLUDED."isActive"
        RETURNING id`, [row.id, row.name, row.slug, row.description ?? '', row.imageUrl, row.sortOrder ?? 0, Boolean(row.isActive)]);
      categoryIds.set(row.id, result.rows[0].id);
    }

    for (const row of migratedProducts) {
      const categoryId = categoryIds.get(row.categoryId);
      if (!categoryId) throw new Error(`No existe la categoría local ${row.categoryId} para el producto ${row.slug}.`);
      await client.query(`INSERT INTO products (id, sku, slug, name, description, price, stock, images, customization, "isActive", "sortOrder", "categoryId", "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, COALESCE($13::timestamptz, now()), COALESCE($14::timestamptz, now()))
        ON CONFLICT (slug) DO UPDATE SET sku = EXCLUDED.sku, name = EXCLUDED.name, description = EXCLUDED.description, price = EXCLUDED.price, stock = EXCLUDED.stock, images = EXCLUDED.images, customization = EXCLUDED.customization, "isActive" = EXCLUDED."isActive", "sortOrder" = EXCLUDED."sortOrder", "categoryId" = EXCLUDED."categoryId", "updatedAt" = EXCLUDED."updatedAt"`, [row.id, row.sku, row.slug, row.name, row.description ?? '', row.price, row.stock, jsonText(row.images, []), jsonText(row.customization, {}), Boolean(row.isActive), row.sortOrder ?? 0, categoryId, row.createdAt, row.updatedAt]);
    }

    for (const row of adminRows) {
      await client.query(`INSERT INTO admins (id, email, "passwordHash", "isActive", "createdAt")
        VALUES ($1, $2, $3, $4, COALESCE($5::timestamptz, now()))
        ON CONFLICT (email) DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash", "isActive" = EXCLUDED."isActive"`, [row.id, row.email, row.passwordHash, Boolean(row.isActive), row.createdAt]);
    }

    for (const row of contentRows) {
      await client.query(`INSERT INTO site_content (id, key, value, "updatedAt")
        VALUES ($1, $2, $3, COALESCE($4::timestamptz, now()))
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = EXCLUDED."updatedAt"`, [row.id, row.key, jsonText(row.value, null), row.updatedAt]);
    }
    await client.query('COMMIT');
    console.log(`Migración terminada: ${categoryRows.length} categorías, ${productRows.length} productos, ${adminRows.length} cuentas y ${contentRows.length} textos.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
    sqlite.close();
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
  sqlite.close();
  void pool.end();
});
