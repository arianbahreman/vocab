import { requireUser } from "@/lib/auth"
import { NextRequest, NextResponse } from "next/server"
import { checkSentence } from "@/lib/sentence-checker"
import type { Reference, CheckerConfig } from "@/lib/sentence-checker/types"

const CHECKER_VERSION = "1.0.0"

export async function POST(request: NextRequest) {
  const auth = await requireUser()
  if ("error" in auth) return auth.error

  const { supabase, user } = auth

  let body: { exerciseId?: string; userAnswer?: string; requestId?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const { exerciseId, userAnswer, requestId } = body

  if (!exerciseId || typeof exerciseId !== "string") {
    return NextResponse.json({ error: "exerciseId is required" }, { status: 400 })
  }

  if (!userAnswer || typeof userAnswer !== "string") {
    return NextResponse.json({ error: "userAnswer is required" }, { status: 400 })
  }

  const trimmed = userAnswer.trim()
  if (trimmed.length < 1 || trimmed.length > 500) {
    return NextResponse.json(
      { error: "userAnswer must be between 1 and 500 characters" },
      { status: 400 },
    )
  }

  try {
    if (exerciseId.length !== 36) throw new Error()
  } catch {
    return NextResponse.json({ error: "Invalid exerciseId" }, { status: 400 })
  }

  if (requestId) {
    const { data: existing } = await supabase
      .from("user_sentence_attempts")
      .select("id, feedback")
      .eq("request_id", requestId)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({
        attemptId: existing.id,
        feedback: existing.feedback,
      })
    }
  }

  const { data: exercise, error: exerciseError } = await supabase
    .from("sentence_exercises")
    .select("*")
    .eq("id", exerciseId)
    .eq("status", "published")
    .single()

  if (exerciseError || !exercise) {
    return NextResponse.json({ error: "Exercise not found" }, { status: 404 })
  }

  const { data: refs, error: refsError } = await supabase
    .from("sentence_references")
    .select("*")
    .eq("exercise_id", exerciseId)

  if (refsError || !refs || refs.length === 0) {
    return NextResponse.json({ error: "No references found" }, { status: 500 })
  }

  const references: Reference[] = refs.map((r: Record<string, unknown>) => ({
    id: r.id as string,
    targetText: r.target_text as string,
    normalizedText: r.normalized_text as string,
    isPrimary: r.is_primary as boolean,
  }))

  const checkerConfig = (exercise.checker_config ?? {}) as CheckerConfig

  const feedback = checkSentence({
    userAnswer: trimmed,
    references,
    targetLang: exercise.target_lang as "en" | "fr",
    grammarTargets: exercise.grammar_targets ?? [],
    config: checkerConfig,
  })

  const { data: attempt, error: attemptError } = await supabase
    .from("user_sentence_attempts")
    .insert({
      user_id: user.id,
      exercise_id: exerciseId,
      matched_reference_id: feedback.matchedReferenceId,
      user_answer: trimmed,
      score: feedback.score,
      verdict: feedback.verdict,
      feedback: feedback as unknown as Record<string, unknown>,
      checker_version: CHECKER_VERSION,
      request_id: requestId ?? null,
    })
    .select("id")
    .single()

  if (attemptError) {
    return NextResponse.json({ error: "Failed to save attempt" }, { status: 500 })
  }

  return NextResponse.json({
    attemptId: attempt.id,
    feedback,
  })
}
