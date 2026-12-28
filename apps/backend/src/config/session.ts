import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import pg from 'pg';
import { env } from './env';

const PgStore = connectPgSimple(session);

let pgPool: pg.Pool | null = null;

export function createSessionMiddleware() {
  const isProd = env.NODE_ENV === 'production';
  const isTest = env.NODE_ENV === 'test';
  const useSecureCookies = env.COOKIE_SECURE ?? isProd;

  let store: session.Store | undefined;
  if (!isTest) {
    const useSsl =
      isProd ||
      env.DATABASE_URL.includes('sslmode=require') ||
      env.DATABASE_URL.includes('neon.tech');

    pgPool = new pg.Pool({
      connectionString: env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    });
    pgPool.on('error', (err) => {
      console.error('Session PostgreSQL pool error:', err.message);
    });
    store = new PgStore({
      pool: pgPool,
      tableName: 'session',
      createTableIfMissing: false,
    });
  }

  return session({
    name: env.SESSION_COOKIE_NAME,
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    store,
    cookie: {
      httpOnly: true,
      secure: useSecureCookies,
      sameSite: 'lax',
      maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
    },
  });
}

export async function closeSessionPool(): Promise<void> {
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
}
