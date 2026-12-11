import { Hono } from 'hono';
import type { AppEnv } from '../types/env';

export const healthRoutes = new Hono<AppEnv>().get('/health', c => c.json({ status: 'ok' as const, timestamp: new Date().toISOString() }));
