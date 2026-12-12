"use client"

import type { GrammarIssue } from "@/lib/sentence-checker/types"
import { AlertTriangle, XCircle } from "lucide-react"

interface Props {
  issues: GrammarIssue[]
}

export function GrammarIssuesList({ issues }: Props) {
  if (issues.length === 0) return null

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium">Grammar</h4>
      <ul className="space-y-1.5">
        {issues.map((issue, i) => (
          <li key={i} className="flex items-start gap-2 text-sm">
            {issue.severity === "error" ? (
              <XCircle className="mt-0.5 size-4 shrink-0 text-red-500" />
            ) : (
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-yellow-500" />
            )}
            <span>
              {issue.suggestion ? (
                <>
                  Suggestion: <strong className="font-mono text-xs">{issue.suggestion}</strong>
                </>
              ) : (
                issue.messageKey
              )}
              <span className="ml-1.5 text-[11px] text-muted-foreground">
                ({issue.ruleId})
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
