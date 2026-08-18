// ─────────────────────────────────────────────────────────────
//  src/routes/index.js
//  Top-level API v1 router.
//  Mounts all sub-routers and the health probe.
// ─────────────────────────────────────────────────────────────
const { Router } = require('express');

const healthRouter      = require('./health.routes');
const authRouter        = require('./auth.routes');
const businessRouter    = require('./business.routes');
const customerRouter    = require('./customer.routes');
const invoiceRouter     = require('./invoice.routes');
const paymentRouter     = require('./payment.routes');
const transactionRouter = require('./transaction.routes');
const cashFlowRouter    = require('./cashflow.routes');
const riskRouter        = require('./risk.routes');
const consentRouter     = require('./consent.routes');
const lenderRouter      = require('./lender.routes');
const diagnosticsRouter = require('./diagnostics.routes');
const aiInsightsRouter  = require('./aiInsights.routes');

const router = Router();

router.use('/health',       healthRouter);
router.use('/auth',         authRouter);
router.use('/businesses',   businessRouter);
router.use('/customers',    customerRouter);
router.use('/invoices',     invoiceRouter);
router.use('/payments',     paymentRouter);
router.use('/transactions', transactionRouter);
router.use('/cashflow',     cashFlowRouter);
router.use('/risk',         riskRouter);
router.use('/consents',     consentRouter);
router.use('/lender',       lenderRouter);
router.use('/diagnostics',  diagnosticsRouter);
router.use('/insights',     aiInsightsRouter);

module.exports = router;
