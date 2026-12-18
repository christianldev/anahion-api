import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { Category, Product, AdminUser, SiteContent } from './entities.js';
import { InitialSchema20261218000000 } from './initial-schema.migration.js';
import { AdminController, PublicController, AuthController } from './store.controller.js';
import { StoreService, AuthService, AdminJwtProvider, AdminSeeder } from './store.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../.env'] }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    AuthenticationModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        accessToken: { key: config.getOrThrow<string>('JWT_SECRET'), issuer: 'anahion-api', audience: 'anahion-admin', ttl: '15m' },
        refreshToken: false,
      }),
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'better-sqlite3' as const,
        database: config.get<string>('DATABASE_FILE', './data/anahion.sqlite'),
        entities: [Category, Product, AdminUser, SiteContent],
        migrations: [InitialSchema20261218000000],
        migrationsRun: true,
        synchronize: false,
        enableWAL: true,
        prepareDatabase: (db: { pragma: (sql: string) => void }) => db.pragma('foreign_keys = ON'),
      }),
    }),
    TypeOrmModule.forFeature([Category, Product, AdminUser, SiteContent]),
  ],
  controllers: [AuthController, AdminController, PublicController],
  providers: [StoreService, AuthService, AdminJwtProvider, AdminSeeder, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
