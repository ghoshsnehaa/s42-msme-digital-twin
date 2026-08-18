// ─────────────────────────────────────────────────────────────
//  src/components/AiInsightsCard.jsx
//  Optional AI Financial Explanation Card with Localized Loading.
//
//  UX & SAFETY INTEGRITY:
//  - Clear separation between Verified Analysis and Optional AI Explanation.
//  - Localized loading spinner (does NOT block page rendering).
//  - Explicit "Generate AI Explanation" action button.
//  - Handles source === "AI" vs source === "DETERMINISTIC_FALLBACK" gracefully.
//  - Never exposes API keys or raw stack traces to the user.
// ─────────────────────────────────────────────────────────────
import { useState } from 'react'
import {
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  ShieldCheck,
  Bot,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getAiInsightsApi } from '../services/aiInsights.service'

export function AiInsightsCard({ businessId, asOfDate }) {
  const [aiData, setAiData] = useState(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState(null)

  const handleGenerateAi = async () => {
    setIsGenerating(true)
    setError(null)
    try {
      const res = await getAiInsightsApi(businessId, asOfDate)
      setAiData(res)
    } catch (err) {
      setError(err.message || 'Unable to load AI explanation.')
    } finally {
      setIsGenerating(false)
    }
  }

  const isAiSource = aiData?.source === 'AI' && !aiData?.fallbackToDeterministic
  const isFallback = aiData?.fallbackToDeterministic || aiData?.source === 'DETERMINISTIC_FALLBACK'
  const reasoning = aiData?.data?.reasoning

  return (
    <div className="rounded-xl border border-border p-6 bg-card space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-500 shrink-0" />
            <h2 className="text-lg font-semibold text-foreground">
              AI Explanation <span className="text-xs font-normal text-muted-foreground ml-1">(Optional Layer)</span>
            </h2>
            {isAiSource && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 border border-purple-500/20">
                Gemini 3.6 Flash
              </span>
            )}
            {isFallback && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/20">
                Deterministic Fallback Active
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Synthesizes verified S42 financial signals into natural language explanations.
          </p>
        </div>

        <Button
          size="sm"
          onClick={handleGenerateAi}
          disabled={isGenerating}
          className="bg-purple-600 hover:bg-purple-700 text-white shrink-0"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              Generating Explanation...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 mr-1.5" />
              {aiData ? 'Regenerate AI Explanation' : 'Generate AI Explanation'}
            </>
          )}
        </Button>
      </div>

      {/* Initial Prompt State */}
      {!aiData && !isGenerating && !error && (
        <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-4 flex items-start gap-3 text-xs text-foreground">
          <Bot className="h-5 w-5 text-purple-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-purple-700 dark:text-purple-400">
              Verified financial analysis is loaded and active above.
            </p>
            <p className="text-muted-foreground">
              Click <strong>&quot;Generate AI Explanation&quot;</strong> to request an optional AI explanation of your cash flow signals. Gemini explains verified signals; it does not calculate financial values or determine credit risks.
            </p>
          </div>
        </div>
      )}

      {/* Localized Loading State */}
      {isGenerating && (
        <div className="rounded-lg border border-purple-500/30 bg-purple-500/5 p-6 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
          <div className="space-y-1">
            <p className="text-xs font-semibold text-foreground">
              Synthesizing AI Explanation from Verified Financial Context...
            </p>
            <p className="text-[11px] text-muted-foreground">
              Evaluating canonical cash flow, risk, and stress signals through Gemini 3.6 Flash.
            </p>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && !isGenerating && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 flex items-center gap-2 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Successful AI Generated Response */}
      {isAiSource && !isGenerating && reasoning && (
        <div className="space-y-4">
          {/* Executive Summary */}
          <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-4 space-y-1.5">
            <span className="text-[11px] font-bold text-purple-600 uppercase tracking-wider block">
              Executive Summary
            </span>
            <p className="text-xs leading-relaxed text-foreground font-medium">
              {reasoning.executiveSummary}
            </p>
          </div>

          {/* 3 Columns: Observations, Actions, Mitigations */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Key Observations */}
            <div className="rounded-lg border border-border p-3.5 bg-muted/20 space-y-2">
              <span className="text-[11px] font-bold text-foreground block">
                Key Financial Observations
              </span>
              <ul className="space-y-1.5">
                {(reasoning.keyFinancialObservations || []).map((item, idx) => (
                  <li key={idx} className="text-xs text-muted-foreground flex items-start gap-1.5">
                    <span className="text-purple-500 font-bold">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Action Plan */}
            <div className="rounded-lg border border-border p-3.5 bg-muted/20 space-y-2">
              <span className="text-[11px] font-bold text-foreground block">
                Prioritized Action Plan
              </span>
              <ul className="space-y-1.5">
                {(reasoning.prioritizedActionPlan || []).map((item, idx) => (
                  <li key={idx} className="text-xs text-muted-foreground flex items-start gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Risk Mitigation */}
            <div className="rounded-lg border border-border p-3.5 bg-muted/20 space-y-2">
              <span className="text-[11px] font-bold text-foreground block">
                Risk Mitigation Notes
              </span>
              <ul className="space-y-1.5">
                {(reasoning.riskMitigationNotes || []).map((item, idx) => (
                  <li key={idx} className="text-xs text-muted-foreground flex items-start gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-blue-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* AI Disclaimer */}
          <div className="text-[10px] text-muted-foreground flex items-center gap-1.5 pt-2 border-t border-border">
            <HelpCircle className="h-3 w-3 text-muted-foreground shrink-0" />
            <span>{reasoning.disclaimer || 'AI-synthesized reasoning for decision-support review only.'}</span>
          </div>
        </div>
      )}

      {/* Fallback Response */}
      {isFallback && !isGenerating && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>AI Reasoning Layer Currently Unavailable</span>
          </div>
          <p className="text-xs text-muted-foreground">
            The AI explanation layer timed out or is temporarily unconfigured. Your verified S42 financial analysis above remains 100% accurate and active.
          </p>
          {Array.isArray(aiData?.data?.deterministicInsights) && aiData.data.deterministicInsights.length > 0 && (
            <div className="space-y-1.5 border-t border-amber-500/20 pt-2">
              <span className="text-[10px] font-bold text-muted-foreground uppercase">
                Grounded Deterministic Insights:
              </span>
              <ul className="space-y-1 text-xs text-foreground">
                {aiData.data.deterministicInsights.map((ins, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-amber-500">•</span>
                    <span><strong>{ins.title}:</strong> {ins.explanation}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
