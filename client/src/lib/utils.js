// ─────────────────────────────────────────────────────────────
//  src/lib/utils.js
//  shadcn/ui utility: merges Tailwind class names safely.
// ─────────────────────────────────────────────────────────────
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Merge Tailwind class names, resolving conflicts intelligently.
 * @param {...(string|undefined|null|false)} inputs
 * @returns {string}
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
