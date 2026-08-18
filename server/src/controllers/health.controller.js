// ─────────────────────────────────────────────────────────────
//  src/controllers/health.controller.js
//  Responds to the liveness probe with system metadata.
// ─────────────────────────────────────────────────────────────

const getHealth = (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'S42 API',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
      uptime: `${Math.floor(process.uptime())}s`,
    },
  });
};

module.exports = { getHealth };
