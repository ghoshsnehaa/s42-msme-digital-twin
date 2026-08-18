// ─────────────────────────────────────────────────────────────
//  src/services/lender.service.js
//  Consent-Controlled Read-Only Lender View Service.
//
//  SECURITY & FINANCIAL INTEGRITY POLICY:
//  - Strictly READ-ONLY; zero database mutations.
//  - Access granted ONLY via valid, active, non-expired, non-revoked consent.
//  - Fine-grained scope[] authorization boundary enforced at response construction.
//  - Reuses businessService, cashFlowService, and riskService directly.
//  - Zero automated credit decisions ("Loan Approved/Rejected").
// ─────────────────────────────────────────────────────────────
const prisma = require('../config/database');
const logger = require('../utils/logger');
const consentService = require('./consent.service');
const cashFlowService = require('./cashflow.service');
const riskService = require('./risk.service');

const LENDER_DISCLAIMER =
  'READ-ONLY CONSENT-BASED LENDER VIEW. Financial risk indicators and stress scenarios are for human decision-support review only. Not an automated credit decision.';

/**
 * Check whether a requested module is permitted by consent scope.
 */
const isModulePermitted = (grantedScope = [], moduleName) => {
  if (!Array.isArray(grantedScope)) return false;
  return grantedScope.includes('all') || grantedScope.includes(moduleName);
};

/**
 * Fetch consent-controlled read-only lender view report.
 */
const getLenderView = async (consentId, options = {}) => {
  const { consumerIdentifier = null, purpose = null } = options;

  // 1. Fetch Consent & Business details
  const consent = await prisma.consent.findUnique({
    where: { id: consentId },
    include: {
      business: true,
    },
  });

  if (!consent) {
    const err = new Error('Invalid or ungranted consent authorization link');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  // 2. Consent State Machine Validation (ACTIVE, REVOKED, EXPIRED)
  const state = consentService.evaluateConsentState(consent);
  if (!state.isActive) {
    const err = new Error(`Consent authorization link is ${state.reason.toLowerCase()}`);
    err.statusCode = 403;
    err.isOperational = true;
    throw err;
  }

  // 3. Optional Consumer Identity Verification
  if (consumerIdentifier && consent.consumerIdentifier) {
    if (consumerIdentifier.trim().toLowerCase() !== consent.consumerIdentifier.trim().toLowerCase()) {
      const err = new Error('Consumer identity mismatch for this consent link');
      err.statusCode = 403;
      err.isOperational = true;
      throw err;
    }
  }

  // 4. Optional Purpose Verification
  if (purpose && consent.purpose !== purpose) {
    const err = new Error(`Purpose mismatch: Consent granted for ${consent.purpose}`);
    err.statusCode = 403;
    err.isOperational = true;
    throw err;
  }

  const ownerId = consent.grantedById;
  const businessId = consent.businessId;
  const scope = consent.scope || ['all'];

  // 5. Construct Read-Only Payload based strictly on Granted Scopes
  const responseData = {
    consent: {
      id: consent.id,
      status: state.status,
      grantedAt: consent.grantedAt,
      expiresAt: consent.expiresAt,
      purpose: consent.purpose,
      dataSource: consent.dataSource,
      scope: consent.scope,
      consumerIdentifier: consent.consumerIdentifier,
    },
    disclaimer: LENDER_DISCLAIMER,
    isReadOnly: true,
  };

  // Scope Module: business_profile
  if (isModulePermitted(scope, 'business_profile')) {
    responseData.business = {
      id: consent.business.id,
      name: consent.business.name,
      sector: consent.business.sector,
      gstin: consent.business.gstin,
      pan: consent.business.pan,
      city: consent.business.city,
      state: consent.business.state,
      addressLine1: consent.business.addressLine1,
      addressLine2: consent.business.addressLine2,
      pincode: consent.business.pincode,
      website: consent.business.website,
      description: consent.business.description,
    };
  }

  // Scope Module: cashflow
  if (isModulePermitted(scope, 'cashflow')) {
    const cf = await cashFlowService.calculateCashFlow(ownerId, { businessId });
    responseData.cashFlow = cf;
  }

  // Scope Module: risk
  if (isModulePermitted(scope, 'risk')) {
    const risk = await riskService.calculateInvoiceRisk(ownerId, { businessId });
    responseData.risk = risk;
  }

  // Scope Module: stress
  if (isModulePermitted(scope, 'stress')) {
    const stress = await riskService.runStressScenarios(ownerId, { businessId });
    responseData.stressScenarios = stress.scenarios;
  }

  logger.info(
    `[LenderService] Served read-only Lender View for consent ${consentId} (Business ${businessId}, Scopes: [${scope.join(', ')}])`,
  );

  return responseData;
};

module.exports = {
  getLenderView,
  isModulePermitted,
  LENDER_DISCLAIMER,
};
