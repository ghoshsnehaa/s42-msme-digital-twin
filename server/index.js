// ─────────────────────────────────────────────────────────────
//  S42 Server — Entry Point
//  Bootstraps the Express app and starts listening.
// ─────────────────────────────────────────────────────────────

// Load and validate environment variables FIRST — fail fast if
// any required variable is missing before touching anything else.
const { env } = require('./src/config/env');

const app = require('./src/app');
const logger = require('./src/utils/logger');

const PORT = env.PORT;

const server = app.listen(PORT, () => {
  logger.info(`🚀  S42 API Server started`);
  logger.info(`   Environment : ${env.NODE_ENV}`);
  logger.info(`   Port        : ${PORT}`);
  logger.info(`   API prefix  : /api/v1`);
});

// ── Graceful shutdown ─────────────────────────────────────────
const shutdown = (signal) => {
  logger.info(`${signal} received — shutting down gracefully`);
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// ── Unhandled rejections / exceptions ─────────────────────────
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Rejection:', reason);
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  process.exit(1);
});
