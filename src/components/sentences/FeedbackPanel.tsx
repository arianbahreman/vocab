"use client"

import type { SentenceFeedback } from "@/lib/sentence-checker/types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { WordDiffDisplay } from "./WordDiffDisplay"
import { GrammarIssuesList } from "./GrammarIssuesList"
import { AcceptedAnswers } from "./AcceptedAnswers"
import { CheckCircle2, RefreshCw, ArrowRight, HelpCircle } from "lucide-react"

const VERDICT_LABELS: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  accepted: { label: "Accepted", color: "text-green-600 border-green-200 bg-green-50", icon: CheckCircle2 },
  needs_revision: { label: "Needs Revision", color: "text-yellow-600 border-yellow-200 bg-yellow-50", icon: RefreshCw },
  review: { label: "Under Review", color: "text-blue-600 border-blue-200 bg-blue-50", icon: HelpCircle },
}

interface Props {
  feedback: SentenceFeedback
  onTryAgain?: () => void
  onNext?: () => void
}

export function FeedbackPanel({ feedback, onTryAgain, onNext }: Props) {
  const verdictInfo = VERDICT_LABELS[feedback.verdict] ?? VERDICT_LABELS.review
  const VerdictIcon = verdictInfo.icon

  return (
    <div className="space-y-6">
      <Card className={verdictInfo.color}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <VerdictIcon className="size-5" />
              <CardTitle className="text-base">{verdictInfo.label}</CardTitle>
            </div>
            <Badge variant="outline" className="text-base font-bold tabular-nums">
              {feedback.score}/100
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm">{feedback.summary}</p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(feedback.componentScores).map(([key, value]) => (
              <div key={key} className="rounded-lg bg-background/50 p-2 text-center">
                <div className="text-lg font-bold tabular-nums">{value}</div>
                <div className="text-[11px] capitalize text-muted-foreground">{key}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {feedback.differences.length > 0 && (
        <WordDiffDisplay differences={feedback.differences} />
      )}

      {feedback.grammarIssues.length > 0 && (
        <GrammarIssuesList issues={feedback.grammarIssues} />
      )}

      <AcceptedAnswers
        acceptedAnswer={feedback.acceptedAnswer}
        otherAcceptedAnswers={feedback.otherAcceptedAnswers}
      />

      <div className="flex gap-3">
        {onTryAgain && (
          <Button variant="outline" onClick={onTryAgain}>
            <RefreshCw className="size-4" />
            Try Again
          </Button>
        )}
        {onNext && (
          <Button onClick={onNext}>
            Next
            <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </div>
  )
}
