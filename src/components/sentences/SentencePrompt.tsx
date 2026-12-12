"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowRight } from "lucide-react"

interface Props {
  sourceText: string
  sourceLang: string
  targetLang: string
  instruction: string | null
}

const LANG_NAMES: Record<string, string> = {
  fa: "Farsi",
  en: "English",
  fr: "French",
}

export function SentencePrompt({ sourceText, sourceLang, targetLang, instruction }: Props) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle className="text-base font-medium">Translate</CardTitle>
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Badge variant="outline">{LANG_NAMES[sourceLang] ?? sourceLang}</Badge>
            <ArrowRight className="size-3.5" />
            <Badge variant="outline">{LANG_NAMES[targetLang] ?? targetLang}</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <p
          className="text-xl leading-relaxed"
          dir={sourceLang === "fa" ? "rtl" : "ltr"}
        >
          {sourceText}
        </p>
        {instruction && (
          <p className="mt-3 text-sm italic text-muted-foreground">
            {instruction}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
