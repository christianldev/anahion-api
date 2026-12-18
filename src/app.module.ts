import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';
import { Category, Product, AdminUser, SiteContent } from './entities.js';
import { InitialSchema20261218000000 } from './initial-schema.migration.js';
import { InitialSchemaPostgres20261218000000 } from './postgres-initial-schema.migration.js';
import { AdminController, PublicController, AuthController } from './store.controller.js';
import { StoreService, AuthService, AdminJwtProvider, AdminSeeder } from './store.service.js';
import { RateLimitGuard } from './rate-limit.guard.js';
import { createObserveModule } from '@nestjs/observe';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY,
      appSecret: process.env.OBSERVE_APP_SECRET,
      serviceId: 'anahion-api',
    }),
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../.env'] }),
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
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('DATABASE_URL') ?? config.get<string>('POSTGRES_URL');
        const entities = [Category, Product, AdminUser, SiteContent];
        if (url) return {
          type: 'postgres' as const,
          url,
          entities,
          migrations: [InitialSchemaPostgres20261218000000],
          migrationsRun: true,
          synchronize: false,
          uuidExtension: 'uuid-ossp',
          poolSize: 5,
          extra: { max: 5, connectionTimeoutMillis: 10_000 },
        };
        if (config.get<string>('NODE_ENV') === 'production' || config.get<string>('VERCEL') === '1') {
          throw new Error('Configura DATABASE_URL desde la integración PostgreSQL de Vercel.');
        }
        return {
          type: 'better-sqlite3' as const,
          database: config.get<string>('DATABASE_FILE', './data/anahion.sqlite'),
          entities,
          migrations: [InitialSchema20261218000000],
          migrationsRun: true,
          synchronize: false,
          enableWAL: true,
          prepareDatabase: (db: { pragma: (sql: string) => void }) => db.pragma('foreign_keys = ON'),
        };
      },
    }),
    TypeOrmModule.forFeature([Category, Product, AdminUser, SiteContent]),
  ],
  controllers: [AuthController, AdminController, PublicController],
  providers: [StoreService, AuthService, AdminJwtProvider, AdminSeeder, { provide: APP_GUARD, useClass: RateLimitGuard }],
})
export class AppModule {}
