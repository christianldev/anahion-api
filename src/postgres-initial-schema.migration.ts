import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchemaPostgres20261218000000 implements MigrationInterface {
  name = 'InitialSchemaPostgres20261218000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query(`CREATE TABLE "categories" (
      "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      "name" varchar(100) NOT NULL,
      "slug" varchar(120) NOT NULL,
      "description" text NOT NULL DEFAULT '',
      "imageUrl" text,
      "sortOrder" integer NOT NULL DEFAULT 0,
      "isActive" boolean NOT NULL DEFAULT true
    )`);
    await queryRunner.query('CREATE UNIQUE INDEX "IDX_categories_slug" ON "categories" ("slug")');
    await queryRunner.query(`CREATE TABLE "products" (
      "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      "sku" varchar(80),
      "slug" varchar(160) NOT NULL,
      "name" varchar(160) NOT NULL,
      "description" text NOT NULL DEFAULT '',
      "price" real,
      "stock" integer,
      "images" text NOT NULL DEFAULT '[]',
      "customization" text NOT NULL DEFAULT '{}',
      "isActive" boolean NOT NULL DEFAULT true,
      "sortOrder" integer NOT NULL DEFAULT 0,
      "categoryId" uuid NOT NULL REFERENCES "categories"("id") ON DELETE RESTRICT,
      "createdAt" timestamptz NOT NULL DEFAULT now(),
      "updatedAt" timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query('CREATE UNIQUE INDEX "IDX_products_slug" ON "products" ("slug")');
    await queryRunner.query(`CREATE TABLE "admins" (
      "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      "email" varchar(200) NOT NULL,
      "passwordHash" varchar(255) NOT NULL,
      "isActive" boolean NOT NULL DEFAULT true,
      "createdAt" timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query('CREATE UNIQUE INDEX "IDX_admins_email" ON "admins" ("email")');
    await queryRunner.query(`CREATE TABLE "site_content" (
      "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      "key" varchar(100) NOT NULL,
      "value" text NOT NULL,
      "updatedAt" timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query('CREATE UNIQUE INDEX "IDX_site_content_key" ON "site_content" ("key")');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "site_content"');
    await queryRunner.query('DROP TABLE "admins"');
    await queryRunner.query('DROP TABLE "products"');
    await queryRunner.query('DROP TABLE "categories"');
  }
}
