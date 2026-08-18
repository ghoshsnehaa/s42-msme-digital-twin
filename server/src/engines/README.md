// ─────────────────────────────────────────────────────────────
//  src/engines/README.md
//  Architecture note for the financial engines layer
// ─────────────────────────────────────────────────────────────
//
//  Engines contain PURE, DETERMINISTIC financial calculations.
//
//  Rules:
//    • Engine functions are pure: same inputs → same outputs, always
//    • No database calls. No side effects. No randomness.
//    • All monetary values use integer arithmetic (paise/cents),
//      never floating-point, to avoid precision drift.
//    • Every engine function must have unit tests.
//    • Engines are completely decoupled from the AI explanation layer.
//
//  Planned engines (to be implemented in future phases):
//    • cashFlowEngine.js   — cash-flow projection & working capital metrics
//    • invoiceRiskEngine.js — invoice ageing, concentration risk, DSO
//    • scenarioEngine.js   — stress-test scenarios (what-if simulations)
//    • collateralEngine.js — eligible collateral value calculations
//
//  Naming convention:  <domain>Engine.js
//
