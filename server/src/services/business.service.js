// ─────────────────────────────────────────────────────────────
//  src/services/business.service.js
//  Business profile business logic.
//
//  SECURITY RULE:
//  All business queries and mutations are strictly scoped by ownerId.
//  No user can read, update, or list another user's business.
//  Non-existent or cross-tenant business requests return a clean 404.
// ─────────────────────────────────────────────────────────────
const prisma = require('../config/database');
const logger = require('../utils/logger');

/**
 * Create a new business for the authenticated user.
 */
const createBusiness = async (ownerId, data) => {
  try {
    const business = await prisma.business.create({
      data: {
        ...data,
        ownerId, // Force ownerId from req.user.id
      },
    });

    logger.info(`[Business] Created business ${business.id} for owner ${ownerId}`);
    return business;
  } catch (err) {
    if (err.code === 'P2002') {
      const target = err.meta?.target ? err.meta.target.join(', ') : 'GSTIN/PAN';
      const conflictErr = new Error(`A business with this ${target} already exists`);
      conflictErr.statusCode = 409;
      conflictErr.isOperational = true;
      throw conflictErr;
    }
    throw err;
  }
};

/**
 * List all businesses belonging to the authenticated user.
 */
const listBusinesses = async (ownerId) => {
  return prisma.business.findMany({
    where: { ownerId },
    orderBy: { createdAt: 'desc' },
  });
};

/**
 * Get a single business by ID, scoped to the authenticated owner.
 * Throws 404 if the business does not exist or belongs to another user.
 */
const getBusinessById = async (ownerId, businessId) => {
  const business = await prisma.business.findFirst({
    where: {
      id: businessId,
      ownerId, // Tenant isolation check
    },
  });

  if (!business) {
    const err = new Error('Business not found');
    err.statusCode = 404;
    err.isOperational = true;
    throw err;
  }

  return business;
};

/**
 * Update an existing business, scoped to the authenticated owner.
 * Throws 404 if the business does not exist or belongs to another user.
 */
const updateBusiness = async (ownerId, businessId, data) => {
  // Ensure business exists and belongs to this owner
  await getBusinessById(ownerId, businessId);

  try {
    const updated = await prisma.business.update({
      where: { id: businessId },
      data,
    });

    logger.info(`[Business] Updated business ${businessId} for owner ${ownerId}`);
    return updated;
  } catch (err) {
    if (err.code === 'P2002') {
      const target = err.meta?.target ? err.meta.target.join(', ') : 'GSTIN/PAN';
      const conflictErr = new Error(`A business with this ${target} already exists`);
      conflictErr.statusCode = 409;
      conflictErr.isOperational = true;
      throw conflictErr;
    }
    throw err;
  }
};

module.exports = {
  createBusiness,
  listBusinesses,
  getBusinessById,
  updateBusiness,
};
