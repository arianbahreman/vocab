"use client"

import { useState, useRef, useCallback, KeyboardEvent } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Send } from "lucide-react"

interface Props {
  targetLang: string
  onSubmit: (answer: string) => void
  disabled: boolean
}

export function AnswerInput({ targetLang, onSubmit, disabled }: Props) {
  const [value, setValue] = useState("")
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim()
    if (!trimmed || disabled) return
    onSubmit(trimmed)
  }, [value, disabled, onSubmit])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        handleSubmit()
      }
    },
    [handleSubmit],
  )

  return (
    <div className="space-y-3">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Type your translation..."
        className="min-h-[100px] resize-y text-base"
        dir={targetLang === "fa" ? "rtl" : "ltr"}
        disabled={disabled}
      />
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Press {navigator.platform.includes("Mac") ? "Cmd" : "Ctrl"}+Enter to submit
        </p>
        <Button onClick={handleSubmit} disabled={disabled || !value.trim()}>
          <Send className="size-4" />
          Submit
        </Button>
      </div>
    </div>
  )
}
