import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

type RateLimitBucket = { count: number; expiresAt: number };
type RateLimit = { limit: number; ttlMs: number };
const RATE_LIMIT_KEY = 'anahion:rate-limit';

export const RateLimit = (limit: number, ttlMs: number) => SetMetadata(RATE_LIMIT_KEY, { limit, ttlMs } satisfies RateLimit);

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, RateLimitBucket>();
  private lastCleanup = 0;
  private readonly limit = 120;
  private readonly ttlMs = 60_000;

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const now = Date.now();
    const policy = this.reflector.getAllAndOverride<RateLimit>(RATE_LIMIT_KEY, [context.getHandler(), context.getClass()]);
    const limit = policy?.limit ?? this.limit;
    const ttlMs = policy?.ttlMs ?? this.ttlMs;

    if (now - this.lastCleanup >= ttlMs) {
      for (const [key, bucket] of this.buckets) {
        if (bucket.expiresAt <= now) this.buckets.delete(key);
      }
      this.lastCleanup = now;
    }

    const route = request.route?.path ?? request.path;
    const key = `${request.ip}:${request.method}:${route}`;
    const bucket = this.buckets.get(key);

    if (!bucket || bucket.expiresAt <= now) {
      this.buckets.set(key, { count: 1, expiresAt: now + ttlMs });
      return true;
    }

    bucket.count += 1;
    if (bucket.count > limit) throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    return true;
  }
}
