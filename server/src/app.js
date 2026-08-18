// ─────────────────────────────────────────────────────────────
//  src/app.js
//  Express application factory.
//  All middleware registration and routing lives here.
//  The server entry point (index.js) calls app.listen().
// ─────────────────────────────────────────────────────────────
const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');
const morgan  = require('morgan');

const { env }        = require('./config/env');
const router         = require('./routes');
const notFound       = require('./middleware/notFound');
const errorHandler   = require('./middleware/errorHandler');
const logger         = require('./utils/logger');

const app = express();

// ── Security headers ──────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  }),
);

// ── Body parsing ──────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── HTTP request logging ──────────────────────────────────────
// Use a custom stream so Morgan feeds into Winston
const morganStream = {
  write: (message) => logger.http(message.trim()),
};
app.use(morgan('dev', { stream: morganStream }));

// ── API Routes ────────────────────────────────────────────────
app.use('/api/v1', router);

// ── 404 + Error handlers (must be last) ──────────────────────
app.use(notFound);
app.use(errorHandler);

module.exports = app;
