// ─────────────────────────────────────────────────────────────
//  src/config/database.js
//  Prisma Client singleton — reuse a single instance across the
//  application to avoid exhausting the connection pool.
// ─────────────────────────────────────────────────────────────
const { PrismaClient } = require('@prisma/client');
const logger = require('../utils/logger');

const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'error' },
    { emit: 'event', level: 'warn' },
  ],
});

// Forward Prisma internal events to our structured logger
prisma.$on('error', (e) => logger.error(`[Prisma] ${e.message}`, { target: e.target }));
prisma.$on('warn',  (e) => logger.warn(`[Prisma] ${e.message}`,  { target: e.target }));

if (process.env.NODE_ENV === 'development') {
  prisma.$on('query', (e) => {
    logger.debug(`[Prisma Query] ${e.query}`, { duration: `${e.duration}ms` });
  });
}

module.exports = prisma;
