"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const PAIRS = [
  { value: "fa-en", label: "Farsi → English" },
  { value: "en-fr", label: "English → French" },
  { value: "fa-fr", label: "Farsi → French" },
]

interface Props {
  value: string
  onChange: (value: string | null) => void
  level: string
  onLevelChange: (value: string | null) => void
}

export function TranslationPairPicker({ value, onChange, level, onLevelChange }: Props) {
  return (
    <div className="flex flex-wrap gap-4">
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Translation pair</label>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAIRS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Level</label>
        <Select value={level} onValueChange={onLevelChange}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any</SelectItem>
            <SelectItem value="elementary">Elementary</SelectItem>
            <SelectItem value="intermediate">Intermediate</SelectItem>
            <SelectItem value="advanced">Advanced</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
