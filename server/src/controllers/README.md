// ─────────────────────────────────────────────────────────────
//  src/controllers/README.md
//  Architecture note for controllers layer
// ─────────────────────────────────────────────────────────────
//
//  Controllers are intentionally THIN.
//  Their only job is to:
//    1. Extract validated data from req (req.body / req.params / req.query)
//    2. Call the corresponding service method
//    3. Return the HTTP response
//
//  No business logic lives here.
//  No database calls happen here.
//  No financial calculations happen here.
//
//  Naming convention:  <domain>.controller.js
//  Example:            invoice.controller.js
//
