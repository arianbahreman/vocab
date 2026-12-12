import { requireAdmin } from "@/lib/auth"
import { NextRequest, NextResponse } from "next/server"
import { normalize } from "@/lib/sentence-checker/normalize"

const SUPPORTED_PAIRS = new Set(["fa-en", "en-fr", "fa-fr"])
const VALID_LEVELS = new Set(["elementary", "intermediate", "advanced"])
const MAX_PAYLOAD_SIZE = 512 * 1024
const MAX_ROWS = 200

interface ImportRow {
  source_lang: string
  target_lang: string
  source_text: string
  target_texts: string[]
  instruction?: string
  level?: string
  category?: string
  tags?: string[]
  grammar_targets?: string[]
}

interface RowError {
  row: number
  message: string
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin()
  if ("error" in auth) return auth.error

  const { supabase } = auth

  const contentType = request.headers.get("content-type") || ""
  const isDryRun = request.nextUrl.searchParams.get("dryRun") === "true"

  const text = await request.text()
  if (text.length > MAX_PAYLOAD_SIZE) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 })
  }

  let rows: ImportRow[]
  try {
    if (contentType.includes("json")) {
      rows = JSON.parse(text)
    } else {
      rows = parseCSV(text)
    }
  } catch {
    return NextResponse.json({ error: "Invalid format" }, { status: 400 })
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json({ error: "Empty or invalid data" }, { status: 400 })
  }

  if (rows.length > MAX_ROWS) {
    return NextResponse.json(
      { error: `Too many rows (max ${MAX_ROWS})` },
      { status: 400 },
    )
  }

  const rowErrors: RowError[] = []
  const validRows: ImportRow[] = []

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const errs: string[] = []

    if (!row.source_lang || !row.target_lang) {
      errs.push("source_lang and target_lang required")
    } else {
      const pair = `${row.source_lang}-${row.target_lang}`
      if (!SUPPORTED_PAIRS.has(pair)) {
        errs.push(`Unsupported pair: ${pair}`)
      }
    }

    if (!row.source_text || row.source_text.trim().length === 0) {
      errs.push("source_text required")
    }

    if (!row.target_texts || row.target_texts.length === 0) {
      errs.push("at least one target_text required")
    }

    if (row.level && !VALID_LEVELS.has(row.level)) {
      errs.push(`Invalid level: ${row.level}`)
    }

    if (errs.length > 0) {
      rowErrors.push({ row: i + 1, message: errs.join("; ") })
    } else {
      validRows.push(row)
    }
  }

  if (rowErrors.length > 0 && validRows.length === 0) {
    return NextResponse.json({ errors: rowErrors }, { status: 400 })
  }

  if (isDryRun) {
    return NextResponse.json({
      dryRun: true,
      validCount: validRows.length,
      errorCount: rowErrors.length,
      errors: rowErrors.length > 0 ? rowErrors : undefined,
    })
  }

  const results: { row: number; success: boolean; id?: string; error?: string }[] = []

  for (let i = 0; i < validRows.length; i++) {
    const row = validRows[i]
    const rowIndex = rowErrors.length + i + 1

    const normalizedTexts = new Set<string>()
    const references = row.target_texts.map(t => {
      const normalized = normalize(t).toLowerCase()
      return { text: t, normalized }
    })

    for (const ref of references) {
      if (normalizedTexts.has(ref.normalized)) {
        results.push({ row: rowIndex, success: false, error: "Duplicate normalized reference" })
        continue
      }
      normalizedTexts.add(ref.normalized)
    }

    const { data: exercise, error: insertError } = await supabase
      .from("sentence_exercises")
      .insert({
        source_lang: row.source_lang,
        target_lang: row.target_lang,
        source_text: row.source_text.trim(),
        instruction: row.instruction?.trim() || null,
        level: row.level || "intermediate",
        category: row.category || "other",
        tags: row.tags || [],
        grammar_targets: row.grammar_targets || [],
        status: "draft",
      })
      .select("id")
      .single()

    if (insertError || !exercise) {
      results.push({ row: rowIndex, success: false, error: insertError?.message || "Insert failed" })
      continue
    }

    const { error: refError } = await supabase.from("sentence_references").insert(
      references.map((ref, idx) => ({
        exercise_id: exercise.id,
        target_text: ref.text.trim(),
        normalized_text: ref.normalized,
        is_primary: idx === 0,
      })),
    )

    if (refError) {
      await supabase.from("sentence_exercises").delete().eq("id", exercise.id)
      results.push({ row: rowIndex, success: false, error: refError.message })
      continue
    }

    results.push({ row: rowIndex, success: true, id: exercise.id })
  }

  const successCount = results.filter(r => r.success).length
  const failureCount = results.filter(r => !r.success).length

  return NextResponse.json({
    imported: successCount,
    failed: failureCount,
    errors: rowErrors,
    results,
  })
}

function parseCSV(text: string): ImportRow[] {
  const lines = text.trim().split("\n")
  if (lines.length < 2) return []

  const headers = lines[0].split(",").map(h => h.trim())
  const rows: ImportRow[] = []

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",").map(v => v.trim().replace(/^"|"$/g, ""))
    if (values.length === 0 || values.every(v => !v)) continue

    const row: Record<string, unknown> = {}
    headers.forEach((h, idx) => {
      row[h] = values[idx] || ""
    })

    rows.push({
      source_lang: row.source_lang as string,
      target_lang: row.target_lang as string,
      source_text: row.source_text as string,
      target_texts: (row.target_texts as string || "").split("|").filter(Boolean),
      instruction: row.instruction as string,
      level: row.level as string,
      category: row.category as string,
      tags: (row.tags as string || "").split("|").filter(Boolean),
      grammar_targets: (row.grammar_targets as string || "").split("|").filter(Boolean),
    })
  }

  return rows
}
