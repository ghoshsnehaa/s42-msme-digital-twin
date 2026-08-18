// ─────────────────────────────────────────────────────────────
//  src/ai/README.md
//  Architecture note for the AI explanation layer
// ─────────────────────────────────────────────────────────────
//
//  The AI layer provides HUMAN-READABLE EXPLANATIONS of results
//  produced by the financial engines.  It is intentionally separate
//  so that:
//    1. Financial calculations remain fully deterministic and auditable
//    2. AI-generated text can be swapped / upgraded without affecting numbers
//    3. The AI layer can be disabled/mocked in tests
//
//  The AI layer:
//    • Receives structured data from services (engine outputs + DB data)
//    • Returns natural-language explanations (strings / structured text)
//    • Does NOT make lending decisions
//    • Does NOT modify financial calculations
//    • Is clearly labelled as AI-generated in the API response
//
//  Planned modules (to be implemented in future phases):
//    • explainer.js       — LLM wrapper (Google Gemini / OpenAI)
//    • prompts/           — Prompt templates per explanation type
//    • summariser.js      — Cash-flow narrative summariser
//    • riskNarrator.js    — Invoice risk plain-language explanations
//
