// ─────────────────────────────────────────────────────────────
//  src/services/consent.service.js
//  Consent state machine and management service.
// ─────────────────────────────────────────────────────────────
const prisma = require('../config/database');
const logger = require('../utils/logger');
const businessService = require('./business.service');

/**
 * Evaluate the live state of a Consent record.
 * Transition rules:
 * - REVOKED if status === 'REVOKED' or revokedAt != null
 * - EXPIRED if expiresAt != null && expiresAt <= now
 * - ACTIVE if status === 'ACTIVE' and unexpired and unrevoked
 */
const evaluateConsentState = (consent) => {
  if (!consent) return { isActive: false, reason: 'NOT_FOUND' };

  if (consent.status === 'REVOKED' || consent.revokedAt) {
    return { isActive: false, reason: 'REVOKED', status: 'REVOKED' };
  }

  if (consent.expiresAt && new Date(consent.expiresAt) <= new Date()) {
    return { isActive: false, reason: 'EXPIRED', status: 'EXPIRED' };
  }

  if (consent.status !== 'ACTIVE') {
    return { isActive: false, reason: consent.status, status: consent.status };
  }

  return { isActive: true, status: 'ACTIVE' };
};

/**
 * Resolve target business for authenticated user.
 */
const resolveBusiness = async (userId, businessId = null) => {
  if (businessId) {
    return businessService.getBusinessById(userId, businessId);
  }

  const business = await prisma.business.findFirst({
    where: { ownerId: userId },
    orderBy: { createdAt: 'asc' },
  });

  if (!business) {
    const err = new Error('No business profile found for this user');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  return business;
};

/**
 * Owner grants a new data-sharing consent.
 */
const grantConsent = async (userId, data) => {
  const business = await resolveBusiness(userId, data.businessId);

  const consent = await prisma.consent.create({
    data: {
      grantedById: userId,
      businessId: business.id,
      consumerIdentifier: data.consumerIdentifier?.trim() || null,
      purpose: data.purpose || 'THIRD_PARTY_REVIEW',
      dataSource: data.dataSource || 'INVOICE_DATA',
      scope: data.scope && data.scope.length > 0 ? data.scope : ['all'],
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      status: 'ACTIVE',
      grantedAt: new Date(),
    },
  });

  logger.info(
    `[ConsentService] Granted consent ${consent.id} for business ${business.id} to consumer '${consent.consumerIdentifier}'`,
  );

  return consent;
};

/**
 * List consents owned by authenticated MSME owner.
 */
const listConsents = async (userId, businessId = null) => {
  const business = await resolveBusiness(userId, businessId);

  const consents = await prisma.consent.findMany({
    where: { businessId: business.id },
    orderBy: { createdAt: 'desc' },
  });

  // Evaluate live state for each consent
  return consents.map((c) => {
    const state = evaluateConsentState(c);
    return {
      ...c,
      computedStatus: state.status,
      isActive: state.isActive,
    };
  });
};

/**
 * Get single consent record owned by authenticated user.
 */
const getConsentById = async (userId, consentId) => {
  const consent = await prisma.consent.findUnique({
    where: { id: consentId },
    include: { business: true },
  });

  if (!consent || consent.business.ownerId !== userId) {
    const err = new Error('Consent record not found');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  const state = evaluateConsentState(consent);
  return {
    ...consent,
    computedStatus: state.status,
    isActive: state.isActive,
  };
};

/**
 * Owner revokes consent.
 */
const revokeConsent = async (userId, consentId) => {
  const consent = await getConsentById(userId, consentId);

  if (consent.status === 'REVOKED') {
    return consent;
  }

  const updated = await prisma.consent.update({
    where: { id: consentId },
    data: {
      status: 'REVOKED',
      revokedAt: new Date(),
    },
  });

  logger.info(`[ConsentService] Owner ${userId} revoked consent ${consentId}`);

  return {
    ...updated,
    computedStatus: 'REVOKED',
    isActive: false,
  };
};

module.exports = {
  grantConsent,
  listConsents,
  getConsentById,
  revokeConsent,
  evaluateConsentState,
};
