import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { closeSessionPool } from './config/session';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`[${env.APP_NAME}] Backend listening on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}. Closing server...`);
  server.close(async () => {
    await closeSessionPool();
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
