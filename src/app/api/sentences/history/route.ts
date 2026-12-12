import { requireUser } from "@/lib/auth"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const auth = await requireUser()
  if ("error" in auth) return auth.error

  const { supabase, user } = auth

  const cursor = request.nextUrl.searchParams.get("cursor")
  const limit = Math.min(
    Math.max(parseInt(request.nextUrl.searchParams.get("limit") || "20"), 1),
    100,
  )

  let query = supabase
    .from("user_sentence_attempts")
    .select(`
      id,
      score,
      verdict,
      user_answer,
      completed_at,
      exercise:sentence_exercises!inner(
        id,
        source_lang,
        target_lang,
        source_text,
        instruction
      )
    `)
    .eq("user_id", user.id)
    .order("completed_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1)

  if (cursor) {
    const [completedAt, id] = cursor.split("_")
    if (completedAt && id) {
      query = query.lt("completed_at", completedAt)
        .or(`completed_at.eq.${completedAt},id.lt.${id}`, { foreignTable: undefined })
    }
  }

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: "Database error" }, { status: 500 })
  }

  const hasMore = data.length > limit
  const items = hasMore ? data.slice(0, limit) : data

  let nextCursor: string | null = null
  if (hasMore && items.length > 0) {
    const last = items[items.length - 1]
    nextCursor = `${last.completed_at}_${last.id}`
  }

  return NextResponse.json({
    items,
    nextCursor,
    hasMore,
  })
}
