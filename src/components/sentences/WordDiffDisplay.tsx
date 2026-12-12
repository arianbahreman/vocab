"use client"

import type { WordDiff } from "@/lib/sentence-checker/types"
import { cn } from "@/lib/utils"

const STYLES: Record<string, string> = {
  correct: "text-green-600",
  capitalization: "text-yellow-600 bg-yellow-50 rounded px-0.5",
  accent: "text-orange-600 bg-orange-50 rounded px-0.5",
  spelling: "text-red-600 bg-red-50 rounded px-0.5 line-through",
  substitution: "text-red-600 bg-red-50 rounded px-0.5",
  missing: "text-red-600 bg-red-50 rounded px-0.5",
  extra: "text-red-600 bg-red-50 rounded px-0.5 line-through",
  transposition: "text-orange-600 bg-orange-50 rounded px-0.5",
}

interface Props {
  differences: WordDiff[]
}

export function WordDiffDisplay({ differences }: Props) {
  if (differences.length === 0) return null

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium">Differences</h4>
      <ul className="space-y-1">
        {differences.map((diff, i) => (
          <li key={i} className="flex items-center gap-2 text-sm">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-xs",
                STYLES[diff.kind] ?? "",
              )}
            >
              {diff.kind === "missing" ? (
                <span className="text-muted-foreground">
                  &ldquo;<strong>{diff.expected}</strong>&rdquo; is missing
                </span>
              ) : diff.kind === "extra" ? (
                <span className="text-muted-foreground">
                  &ldquo;<strong>{diff.actual}</strong>&rdquo; is extra
                </span>
              ) : (
                <span>
                  &ldquo;{diff.actual}&rdquo; → &ldquo;{diff.expected}&rdquo;
                </span>
              )}
            </span>
            <span className="text-[11px] uppercase text-muted-foreground">
              {diff.kind}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
