"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { FileUpload } from "@/components/ui/file-upload"
import { toast } from "sonner"
import {
  Save,
  Upload,
  Download,
  FileText,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react"
import { VOCAB_TYPES, WORD_CATEGORIES, WORD_LEVELS } from "@/lib/vocab-types"
import { isAdmin } from "@/lib/roles"
import { createClient } from "@/lib/supabase/client"

interface UserSettings {
  show_public_vocabs: boolean
  default_language: string
  default_level: string
  flashcards_per_session: number
  review_order: string
}

const DEFAULT_SETTINGS: UserSettings = {
  show_public_vocabs: true,
  default_language: "",
  default_level: "intermediate",
  flashcards_per_session: 20,
  review_order: "due_first",
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const VOCAB_SAMPLE_CSV = `type,word,meaning,example_sentence,category,level,frequency_rank,fields
noun,hello,سلام,"Hello, how are you?",people_relationships,elementary,100,{"plural":"hellos"}
verb,go,رفتن,"I go to school.",home_daily_life,elementary,80,{"is_regular":false}
adjective,beautiful,زیبا,"The sky is beautiful.",descriptions,intermediate,120,{}`

const SENTENCE_SAMPLE_CSV = `source_lang,target_lang,source_text,target_texts,instruction,level,category,grammar_targets
fa,en,سلام. صبح بخیر,Good morning. Good morning!,Use a formal register,elementary,greetings,[]`
export default function SettingsPage() {
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [isUserAdmin, setIsUserAdmin] = useState(false)

  const [vocabLang, setVocabLang] = useState("english")
  const [vocabFile, setVocabFile] = useState<File | null>(null)
  const [vocabImporting, setVocabImporting] = useState(false)
  const [vocabImportResult, setVocabImportResult] = useState<string | null>(null)

  const [sentencesImportJson, setSentencesImportJson] = useState("")
  const [sentencesImporting, setSentencesImporting] = useState(false)
  const [sentencesImportResult, setSentencesImportResult] = useState<string | null>(null)
  const [sentencesImportErrors, setSentencesImportErrors] = useState<string[]>([])

  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setIsUserAdmin(isAdmin(data.user))
    })
  }, [])

  const update = (partial: Partial<UserSettings>) =>
    setSettings((prev) => ({ ...prev, ...partial }))

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/user/settings")
      if (!res.ok) throw new Error("Failed to load settings")
      const data = await res.json()
      setSettings({
        show_public_vocabs: data.show_public_vocabs ?? true,
        default_language: data.default_language ?? "",
        default_level: data.default_level ?? "intermediate",
        flashcards_per_session: data.flashcards_per_session ?? 20,
        review_order: data.review_order ?? "due_first",
      })
    } catch {
      toast.error("Failed to load settings")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  async function handleSave() {
    setSaving(true)
    try {
      const res = await fetch("/api/user/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      })
      if (!res.ok) throw new Error("Failed to save settings")
      toast.success("Settings saved!")
    } catch {
      toast.error("Failed to save settings")
    } finally {
      setSaving(false)
    }
  }

  async function handleVocabImport() {
    if (!vocabFile) return
    setVocabImporting(true)
    setVocabImportResult(null)

    try {
      const text = await vocabFile.text()
      const lines = text.trim().split("\n")
      if (lines.length < 2) { toast.error("CSV must have a header and at least one row"); return }

      const headers = lines[0].split(",").map(h => h.trim().toLowerCase())
      const items = lines.slice(1).map(line => {
        const vals = parseCSVLine(line)
        const row: Record<string, string> = {}
        headers.forEach((h, i) => { row[h] = vals[i] ?? "" })
        return row
      }).filter(r => r.word && r.type && r.meaning)

      const payload = items.map(item => ({
        type: item.type,
        word: item.word,
        meaning: item.meaning,
        example_sentence: item.example_sentence || item.example || "",
        category: item.category || "other",
        level: item.level || "intermediate",
        frequency_rank: item.frequency_rank ? parseInt(item.frequency_rank) : null,
        note: item.note || item.notes || "",
        fields: item.fields ? JSON.parse(item.fields) : undefined,
      }))

      const res = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: vocabLang, items: payload }),
      })

      const data = await res.json()
      if (!res.ok) { toast.error(data.error || "Import failed"); return }

      setVocabImportResult(`Imported ${data.imported} vocabulary items`)
      toast.success(`Imported ${data.imported} items`)
      setVocabFile(null)
    } catch (e) {
      toast.error("Failed to parse CSV")
    } finally {
      setVocabImporting(false)
    }
  }

  async function handleVocabExport() {
    try {
      const res = await fetch(`/api/vocabulary?language=${vocabLang}&all=true&export=true`)
      if (!res.ok) { toast.error("Failed to export"); return }
      const data = await res.json()

      const header = "type,word,meaning,example_sentence,category,level,frequency_rank,fields"
      const rows = (data.items || []).map((item: Record<string, unknown>) => {
        const fields = item.fields ? JSON.stringify(item.fields) : ""
        return [item.type, item.word, item.meaning, item.example_sentence, item.category, item.level, item.frequency_rank ?? "", fields]
          .map(v => {
            const s = String(v ?? "")
            return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s
          }).join(",")
      })

      downloadBlob([header, ...rows].join("\n"), `${vocabLang}-vocabulary.csv`, "text/csv;charset=utf-8;")
      toast.success("Vocabulary exported")
    } catch {
      toast.error("Failed to export vocabulary")
    }
  }

  async function handleSentencesImport() {
    setSentencesImporting(true)
    setSentencesImportResult(null)
    setSentencesImportErrors([])

    let rows: unknown[]
    try {
      rows = JSON.parse(sentencesImportJson)
    } catch {
      toast.error("Invalid JSON")
      setSentencesImporting(false)
      return
    }

    try {
      const res = await fetch("/api/sentences/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rows),
      })

      const data = await res.json()
      if (!res.ok) {
        if (data.errors) setSentencesImportErrors(data.errors.map((e: {message: string}) => e.message))
        toast.error(data.error || "Import failed")
        return
      }

      setSentencesImportResult(`Imported ${data.imported} exercises`)
      if (data.failed > 0) setSentencesImportErrors((data.results || []).filter((r: {success: boolean}) => !r.success).map((r: {error: string}) => r.error))
      toast.success(`Imported ${data.imported} exercises`)
    } catch {
      toast.error("Network error during import")
    } finally {
      setSentencesImporting(false)
    }
  }

  async function handleSentencesExport() {
    try {
      const res = await fetch("/api/sentences/next?source_lang=all&target_lang=all")
      toast.error("Sentences export not yet implemented — use the admin import endpoint")
    } catch {
      toast.error("Failed")
    }
  }

  if (loading) {
    return <p className="text-muted-foreground">Loading...</p>
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle>Vocabulary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-start gap-3 rounded-lg border p-3 cursor-pointer">
            <Switch
              checked={settings.show_public_vocabs}
              onCheckedChange={(v) => update({ show_public_vocabs: v })}
              className="mt-0.5"
            />
            <div className="space-y-0.5">
              <span className="text-sm font-medium leading-none">
                Show public vocabulary from admin
              </span>
              <p className="text-xs text-muted-foreground">
                When disabled, only your own vocabulary will appear in the list.
              </p>
            </div>
          </label>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="default-language">Default Language</Label>
              <Select
                value={settings.default_language}
                onValueChange={(v) => update({ default_language: v ?? "" })}
              >
                <SelectTrigger id="default-language">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  <SelectItem value="english">English</SelectItem>
                  <SelectItem value="french">French</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="default-level">Default Level</Label>
              <Select
                value={settings.default_level}
                onValueChange={(v) => update({ default_level: v ?? "intermediate" })}
              >
                <SelectTrigger id="default-level">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="elementary">Elementary</SelectItem>
                  <SelectItem value="intermediate">Intermediate</SelectItem>
                  <SelectItem value="advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Flashcards</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="cards-per-session">Cards per session</Label>
              <Input
                id="cards-per-session"
                type="number"
                min={5}
                max={100}
                value={settings.flashcards_per_session}
                onChange={(e) =>
                  update({
                    flashcards_per_session: Math.max(
                      5,
                      Math.min(100, parseInt(e.target.value) || 20),
                    ),
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="review-order">Review order</Label>
              <Select
                value={settings.review_order}
                onValueChange={(v) => update({ review_order: v ?? "due_first" })}
              >
                <SelectTrigger id="review-order">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="due_first">Due First</SelectItem>
                  <SelectItem value="random">Random</SelectItem>
                  <SelectItem value="newest_first">Newest First</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import Vocabulary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Upload a CSV file to bulk-import vocabulary. See the{" "}
            <a href="/help/import" className="underline underline-offset-2">import guide</a> for format details.
          </p>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <Label>Language</Label>
              <Select value={vocabLang} onValueChange={(v) => setVocabLang(v ?? "english")}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="english">English</SelectItem>
                  <SelectItem value="french">French</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>CSV File</Label>
              <FileUpload
                accept=".csv,.tsv"
                value={vocabFile}
                onChange={setVocabFile}
                placeholder="Choose CSV file..."
              />
            </div>
            <Button
              variant="outline"
              onClick={() => downloadBlob(VOCAB_SAMPLE_CSV, "vocabulary-sample.csv", "text/csv;charset=utf-8;")}
              className="border-blue-200 text-blue-600 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-950"
            >
              <FileText className="size-4" />
              Sample
            </Button>
            <Button
              onClick={handleVocabImport}
              disabled={!vocabFile || vocabImporting}
            >
              {vocabImporting ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              Import
            </Button>
          </div>
          {vocabImportResult && (
            <p className="flex items-center gap-1.5 text-sm text-green-600">
              <CheckCircle2 className="size-4" />
              {vocabImportResult}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Export Vocabulary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Download your vocabulary as a CSV file.
          </p>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <Label>Language</Label>
              <Select value={vocabLang} onValueChange={(v) => setVocabLang(v ?? "english")}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="english">English</SelectItem>
                  <SelectItem value="french">French</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" onClick={handleVocabExport}>
              <Download className="size-4" />
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {isUserAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Import Sentences (Admin)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Paste JSON array of sentence exercises. See the{" "}
              <a href="/help/import" className="underline underline-offset-2">import guide</a> for format details.
            </p>
            <div className="space-y-1">
              <Label>JSON</Label>
              <Textarea
                value={sentencesImportJson}
                onChange={(e) => setSentencesImportJson(e.target.value)}
                placeholder='[{"source_lang":"fa","target_lang":"en","source_text":"...","target_texts":["..."]}]'
                className="min-h-[120px] font-mono text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={() => downloadBlob(SENTENCE_SAMPLE_CSV, "sentences-sample.csv", "text/csv;charset=utf-8;")}
                className="border-blue-200 text-blue-600 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-950"
              >
                <FileText className="size-4" />
                Sample CSV
              </Button>
              <Button
                onClick={handleSentencesImport}
                disabled={!sentencesImportJson.trim() || sentencesImporting}
              >
                {sentencesImporting ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                Import
              </Button>
            </div>
            {sentencesImportResult && (
              <p className="flex items-center gap-1.5 text-sm text-green-600">
                <CheckCircle2 className="size-4" />
                {sentencesImportResult}
              </p>
            )}
            {sentencesImportErrors.length > 0 && (
              <div className="space-y-1">
                {sentencesImportErrors.map((err, i) => (
                  <p key={i} className="flex items-center gap-1.5 text-sm text-red-600">
                    <AlertCircle className="size-4" />
                    {err}
                  </p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          <Save className="size-4" />
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </div>
  )
}

function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ""
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        current += ch
      }
    } else {
      if (ch === '"') {
        inQuotes = true
      } else if (ch === ",") {
        result.push(current)
        current = ""
      } else {
        current += ch
      }
    }
  }
  result.push(current)
  return result
}
