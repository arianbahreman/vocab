import { requireUser } from "@/lib/auth"
import { NextRequest, NextResponse } from "next/server"

const SUPPORTED_PAIRS = ["fa-en", "en-fr", "fa-fr"]

export async function GET(request: NextRequest) {
  const auth = await requireUser()
  if ("error" in auth) return auth.error

  const { supabase } = auth

  const sourceLang = request.nextUrl.searchParams.get("source_lang")
  const targetLang = request.nextUrl.searchParams.get("target_lang")
  const level = request.nextUrl.searchParams.get("level")
  const category = request.nextUrl.searchParams.get("category")
  const excludeParam = request.nextUrl.searchParams.get("exclude")

  if (!sourceLang || !targetLang) {
    return NextResponse.json(
      { error: "source_lang and target_lang are required" },
      { status: 400 },
    )
  }

  const pair = `${sourceLang}-${targetLang}`
  if (!SUPPORTED_PAIRS.includes(pair)) {
    return NextResponse.json(
      { error: "Unsupported language pair" },
      { status: 400 },
    )
  }

  const excludeIds = excludeParam
    ? excludeParam.split(",").filter(Boolean).slice(0, 50)
    : []

  let query = supabase
    .from("sentence_exercises")
    .select("id, source_lang, target_lang, source_text, instruction, level")
    .eq("source_lang", sourceLang)
    .eq("target_lang", targetLang)
    .eq("status", "published")

  if (level) query = query.eq("level", level)
  if (category) query = query.eq("category", category)
  if (excludeIds.length > 0) {
    query = query.not("id", "in", `(${excludeIds.join(",")})`)
  }

  query = query.order("created_at", { ascending: false }).limit(1)

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: "Database error" }, { status: 500 })
  }

  if (!data || data.length === 0) {
    return NextResponse.json({ empty: true })
  }

  const exercise = data[0]

  return NextResponse.json({
    id: exercise.id,
    sourceLang: exercise.source_lang,
    targetLang: exercise.target_lang,
    sourceText: exercise.source_text,
    instruction: exercise.instruction,
    level: exercise.level,
  })
}
