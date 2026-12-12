"use client"

import { useState, useCallback, Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { TranslationPairPicker } from "@/components/sentences/TranslationPairPicker"
import { SentencePrompt } from "@/components/sentences/SentencePrompt"
import { AnswerInput } from "@/components/sentences/AnswerInput"
import { FeedbackPanel } from "@/components/sentences/FeedbackPanel"
import { RefreshCw, PenLine, BookOpen } from "lucide-react"
import type { NextExerciseResponse, SentenceFeedback } from "@/lib/sentence-checker/types"

type PageState = "setup" | "loading" | "active" | "submitting" | "feedback" | "empty" | "error"

export default function SentencesPage() {
  return (
    <Suspense fallback={<p className="text-center text-muted-foreground">Loading...</p>}>
      <SentencesContent />
    </Suspense>
  )
}

function SentencesContent() {
  const [state, setState] = useState<PageState>("setup")
  const [pair, setPair] = useState("fa-en")
  const [level, setLevel] = useState("any")
  const [exercise, setExercise] = useState<NextExerciseResponse | null>(null)
  const [feedback, setFeedback] = useState<SentenceFeedback | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [excludeIds, setExcludeIds] = useState<string[]>([])

  const [sourceLang, targetLang] = pair.split("-") as [string, string]

  const fetchExercise = useCallback(async () => {
    setState("loading")
    setFeedback(null)
    setError(null)

    const params = new URLSearchParams()
    params.set("source_lang", sourceLang)
    params.set("target_lang", targetLang)
    if (level !== "any") params.set("level", level)
    if (excludeIds.length > 0) params.set("exclude", excludeIds.join(","))

    try {
      const res = await fetch(`/api/sentences/next?${params.toString()}`)
      if (!res.ok) {
        const body = await res.json()
        setError(body.error ?? "Failed to load exercise")
        setState("error")
        return
      }

      const data = await res.json()

      if (data.empty) {
        setState("empty")
        return
      }

      setExercise(data)
      setState("active")
    } catch {
      setError("Network error")
      setState("error")
    }
  }, [sourceLang, targetLang, level, excludeIds])

  const handleSubmit = useCallback(
    async (answer: string) => {
      if (!exercise) return
      setState("submitting")

      const requestId = `${exercise.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

      try {
        const res = await fetch("/api/sentences/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            exerciseId: exercise.id,
            userAnswer: answer,
            requestId,
          }),
        })

        if (!res.ok) {
          const body = await res.json()
          setError(body.error ?? "Failed to check answer")
          setState("error")
          return
        }

        const data = await res.json()
        setFeedback(data.feedback)
        setExcludeIds((prev) => [...prev, exercise.id])
        setState("feedback")
      } catch {
        setError("Network error")
        setState("error")
      }
    },
    [exercise],
  )

  const handleNext = useCallback(() => {
    fetchExercise()
  }, [fetchExercise])

  const handleTryAgain = useCallback(() => {
    setState("active")
    setFeedback(null)
  }, [])

  const handleResetSetup = useCallback(() => {
    setState("setup")
    setExercise(null)
    setFeedback(null)
    setError(null)
  }, [])

  if (state === "setup") {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        <div className="flex items-center gap-2">
          <PenLine className="size-8 text-muted-foreground" />
          <h1 className="text-3xl font-bold">Sentences</h1>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Start practicing</CardTitle>
            <CardDescription>
              Choose a translation pair and level to begin.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <TranslationPairPicker
              value={pair}
              onChange={(v) => v && setPair(v)}
              level={level}
              onLevelChange={(v) => v && setLevel(v)}
            />
            <Button size="lg" className="w-full" onClick={fetchExercise}>
              Start
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (state === "loading") {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        <div className="flex items-center justify-center py-20">
          <p className="text-center text-muted-foreground">Loading exercise...</p>
        </div>
      </div>
    )
  }

  if (state === "empty") {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        <div className="flex items-center gap-2">
          <PenLine className="size-8 text-muted-foreground" />
          <h1 className="text-3xl font-bold">Sentences</h1>
        </div>
        <div className="flex flex-col items-center justify-center gap-4 py-20">
          <BookOpen className="size-16 text-muted-foreground" />
          <h2 className="text-2xl font-bold">No exercises available</h2>
          <p className="text-center text-muted-foreground">
            There are no exercises for this combination yet. Check back later.
          </p>
          <Button variant="outline" onClick={handleResetSetup}>
            Change settings
          </Button>
        </div>
      </div>
    )
  }

  if (state === "error") {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        <div className="flex flex-col items-center justify-center gap-4 py-20">
          <p className="text-lg text-muted-foreground">{error ?? "Something went wrong"}</p>
          <div className="flex gap-3">
            <Button onClick={handleResetSetup} variant="outline">
              Back to setup
            </Button>
            <Button onClick={fetchExercise}>
              <RefreshCw className="size-4" />
              Try Again
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (state === "feedback" && feedback) {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        <div className="flex items-center gap-2">
          <PenLine className="size-8 text-muted-foreground" />
          <h1 className="text-3xl font-bold">Sentences</h1>
        </div>
        <FeedbackPanel
          feedback={feedback}
          onTryAgain={handleTryAgain}
          onNext={handleNext}
        />
      </div>
    )
  }

  if (!exercise) return null

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="flex items-center gap-2">
        <PenLine className="size-8 text-muted-foreground" />
        <h1 className="text-3xl font-bold">Sentences</h1>
      </div>

      <SentencePrompt
        sourceText={exercise.sourceText}
        sourceLang={exercise.sourceLang}
        targetLang={exercise.targetLang}
        instruction={exercise.instruction}
      />

      <AnswerInput
        targetLang={exercise.targetLang}
        onSubmit={handleSubmit}
        disabled={state === "submitting"}
      />

      {state === "submitting" && (
        <p className="text-center text-sm text-muted-foreground">Checking your answer...</p>
      )}
    </div>
  )
}
