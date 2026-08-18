// ─────────────────────────────────────────────────────────────
//  src/services/README.md
//  Architecture note for services layer
// ─────────────────────────────────────────────────────────────
//
//  Services contain business logic and all Prisma/database calls.
//
//  Rules:
//    • Services receive plain JS objects (not req/res)
//    • Services return plain JS objects or throw errors
//    • Services call engines for deterministic financial calculations
//    • Services call the ai/ layer for explanation generation
//    • Services NEVER import express or touch HTTP concerns
//
//  Naming convention:  <domain>.service.js
//  Example:            invoice.service.js, cashflow.service.js
//
