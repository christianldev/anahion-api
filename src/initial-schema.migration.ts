import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema20261218000000 implements MigrationInterface {
  name = 'InitialSchema20261218000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "categories" ("id" varchar PRIMARY KEY NOT NULL, "name" varchar(100) NOT NULL, "slug" varchar(120) NOT NULL, "description" text NOT NULL DEFAULT '', "imageUrl" text, "sortOrder" integer NOT NULL DEFAULT 0, "isActive" boolean NOT NULL DEFAULT 1)`);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_categories_slug" ON "categories" ("slug")`);
    await queryRunner.query(`CREATE TABLE "products" ("id" varchar PRIMARY KEY NOT NULL, "sku" varchar(80), "slug" varchar(160) NOT NULL, "name" varchar(160) NOT NULL, "description" text NOT NULL DEFAULT '', "price" real, "stock" integer, "images" text NOT NULL DEFAULT '[]', "customization" text NOT NULL DEFAULT '{}', "isActive" boolean NOT NULL DEFAULT 1, "sortOrder" integer NOT NULL DEFAULT 0, "categoryId" varchar NOT NULL, "createdAt" datetime NOT NULL DEFAULT (datetime('now')), "updatedAt" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "FK_products_category" FOREIGN KEY ("categoryId") REFERENCES "categories" ("id") ON DELETE RESTRICT)`);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_products_slug" ON "products" ("slug")`);
    await queryRunner.query(`CREATE TABLE "admins" ("id" varchar PRIMARY KEY NOT NULL, "email" varchar(200) NOT NULL, "passwordHash" varchar(255) NOT NULL, "isActive" boolean NOT NULL DEFAULT 1, "createdAt" datetime NOT NULL DEFAULT (datetime('now')))`);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_admins_email" ON "admins" ("email")`);
    await queryRunner.query(`CREATE TABLE "site_content" ("id" varchar PRIMARY KEY NOT NULL, "key" varchar(100) NOT NULL, "value" text NOT NULL, "updatedAt" datetime NOT NULL DEFAULT (datetime('now')))`);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_site_content_key" ON "site_content" ("key")`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "site_content"');
    await queryRunner.query('DROP TABLE "admins"');
    await queryRunner.query('DROP TABLE "products"');
    await queryRunner.query('DROP TABLE "categories"');
  }
}
