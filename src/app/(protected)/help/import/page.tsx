"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Download, FileText } from "lucide-react";

// ─── Sample CSVs ──────────────────────────────────────────────────

function generateVocabSampleCsv(): string {
  const header =
    "type,word,meaning,example_sentence,category,level,frequency_rank,fields";
  const rows = [
    ['noun', 'hello', 'سلام', '"Hello, how are you?"', 'people_relationships', 'elementary', '100', '{"plural":"hellos","gender":"masculine"}'],
    ['verb', 'go', 'رفتن', '"I go to school every day."', 'home_daily_life', 'elementary', '80', '{"is_regular":false,"present":{"i":"میروم","he_she_it":"میرود"},"past":{"i":"رفتم","he_she_it":"رفت"}}'],
    ['adjective', 'beautiful', 'زیبا', '"The sky is beautiful tonight."', 'descriptions', 'intermediate', '120', '{"comparative":"زیباتر","superlative":"زیباترین"}'],
    ['sentence', 'How are you?', 'حال شما چطور است؟', '""', 'people_relationships', 'elementary', '', '{"register":"formal","literal_translation":"How is your health?"}'],
    ['phrase', 'Thank you', 'متشکرم', '""', 'people_relationships', 'elementary', '', '{"register":"formal","usage_context":"polite expression of gratitude"}'],
  ];
  const escape = (v: string) =>
    v.includes(",") || v.includes('"') || v.includes("\n")
      ? `"${v.replace(/"/g, '""')}"`
      : v;
  const csvRows = rows.map((r) => r.map(escape).join(","));
  return [header, ...csvRows].join("\n");
}

function generateSentenceSampleCsv(): string {
  const header = "source_lang,target_lang,source_text,target_texts,instruction,level,category,grammar_targets";
  const rows = [
    ['fa', 'en', 'سلام. صبح بخیر.', 'Good morning.|Good morning, how are you?', 'Use a formal register', 'elementary', 'greetings', '[]'],
    ['en', 'fr', 'I went to the store.', 'Je suis allé au magasin.|Je suis allée au magasin.', 'Use passé composé', 'intermediate', 'shopping', '["fr-subject-verb-agreement"]'],
    ['fa', 'fr', 'اسم من علی است.', 'Je m\'appelle Ali.|Mon nom est Ali.', '', 'elementary', 'introductions', '[]'],
  ];
  const escape = (v: string) =>
    v.includes(",") || v.includes('"') || v.includes("\n")
      ? `"${v.replace(/"/g, '""')}"`
      : v;
  const csvRows = rows.map((r) => r.map(escape).join(","));
  return [header, ...csvRows].join("\n");
}

// ─── Download helpers ─────────────────────────────────────────────

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Field docs data ──────────────────────────────────────────────

const fieldDocs: {
  type: string;
  label: string;
  fields: { field: string; type: string; description: string }[];
}[] = [
  {
    type: "noun",
    label: "Noun",
    fields: [
      { field: "plural", type: "string", description: "Plural form" },
      { field: "gender", type: "string", description: "masculine, feminine, neuter, or none" },
      { field: "article", type: "string", description: "Article (e.g. der, die, das, le, la)" },
      { field: "countable", type: "boolean", description: "Countable noun" },
    ],
  },
  {
    type: "verb",
    label: "Verb",
    fields: [
      { field: "is_regular", type: "boolean", description: "Regular verb" },
      { field: "present", type: "object", description: "Present tense conjugations. Keys: i, you_sg, he_she_it, we, you_pl, they" },
      { field: "past", type: "object", description: "Past tense conjugations. Same keys as present." },
      { field: "future", type: "object", description: "Future tense conjugations. Same keys as present." },
      { field: "past_participle", type: "string", description: "Past participle form" },
      { field: "present_participle", type: "string", description: "Present participle form" },
      { field: "prepositions", type: "array", description: "Associated prepositions (e.g. [count_on, rely_on])" },
      { field: "auxiliary_verb", type: "string", description: "Auxiliary verb (e.g. avoir, essere)" },
      { field: "reflexive_pronoun", type: "string", description: "Reflexive pronoun (e.g. se, sich)" },
    ],
  },
  {
    type: "adjective",
    label: "Adjective",
    fields: [
      { field: "comparative", type: "string", description: "Comparative form" },
      { field: "superlative", type: "string", description: "Superlative form" },
      { field: "masculine_form", type: "string", description: "Masculine form" },
      { field: "feminine_form", type: "string", description: "Feminine form" },
      { field: "neuter_form", type: "string", description: "Neuter form" },
      { field: "plural_form", type: "string", description: "Plural form" },
    ],
  },
  {
    type: "adverb",
    label: "Adverb",
    fields: [
      { field: "adverb_type", type: "string", description: "manner, time, place, frequency, degree, interrogative, relative, or other" },
      { field: "comparative", type: "string", description: "Comparative form (e.g. faster, more quickly)" },
      { field: "superlative", type: "string", description: "Superlative form (e.g. fastest, most quickly)" },
      { field: "synonyms", type: "array", description: "List of synonyms" },
    ],
  },
  {
    type: "pronoun",
    label: "Pronoun",
    fields: [
      { field: "pronoun_type", type: "string", description: "personal, possessive, reflexive, demonstrative, interrogative, relative, indefinite, or other" },
      { field: "person", type: "string", description: "first, second, or third" },
      { field: "number", type: "string", description: "singular or plural" },
      { field: "gender", type: "string", description: "masculine, feminine, neuter, or none" },
      { field: "case", type: "string", description: "nominative, accusative, dative, genitive, or none" },
      { field: "formal", type: "boolean", description: "Whether the pronoun is formal (e.g. Sie vs du)" },
    ],
  },
  {
    type: "preposition",
    label: "Preposition",
    fields: [
      { field: "case_governed", type: "string", description: "accusative, dative, genitive, or none" },
      { field: "preposition_type", type: "string", description: "location, time, direction, manner, cause, or other" },
      { field: "contractions", type: "object", description: 'Map of contracted forms (e.g. {"zum":"zu + dem","zur":"zu + der"})' },
    ],
  },
  {
    type: "sentence",
    label: "Sentence",
    fields: [
      { field: "context", type: "string", description: "Context or situation" },
      { field: "register", type: "string", description: "formal, informal, or neutral" },
      { field: "literal_translation", type: "string", description: "Word-for-word translation" },
      { field: "word_by_word", type: "array", description: "Array of {word, translation} objects for each word" },
    ],
  },
  {
    type: "phrase",
    label: "Phrase",
    fields: [
      { field: "usage_context", type: "string", description: "When/how to use this phrase" },
      { field: "register", type: "string", description: "formal, informal, neutral, or slang" },
      { field: "literal_translation", type: "string", description: "Word-for-word translation" },
    ],
  },
];

const CATEGORIES = [
  { value: "home_daily_life", label: "Home & Daily Life" },
  { value: "food_dining", label: "Food & Dining" },
  { value: "people_relationships", label: "People & Relationships" },
  { value: "body_health", label: "Body & Health" },
  { value: "work_money", label: "Work & Money" },
  { value: "education_learning", label: "Education & Learning" },
  { value: "travel_transport", label: "Travel & Transport" },
  { value: "places_environment", label: "Places & Environment" },
  { value: "nature_weather", label: "Nature & Weather" },
  { value: "technology_communication", label: "Technology & Communication" },
  { value: "government_law_society", label: "Government, Law & Society" },
  { value: "culture_arts_leisure", label: "Culture, Arts & Leisure" },
  { value: "sports_fitness", label: "Sports & Fitness" },
  { value: "emotions_personality", label: "Emotions & Personality" },
  { value: "thinking_communication", label: "Thinking & Communication" },
  { value: "time_numbers_measurement", label: "Time, Numbers & Measurement" },
  { value: "abstract_concepts_logic", label: "Abstract Concepts & Logic" },
  { value: "common_verbs_phrasal_verbs", label: "Common Verbs & Phrasal Verbs" },
  { value: "idioms_collocations", label: "Idioms & Collocations" },
  { value: "connectors_function_words", label: "Connectors & Function Words" },
  { value: "other", label: "Other" },
];

const LEVELS = [
  { value: "elementary", label: "Elementary" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const SENTENCE_LEVELS = [
  { value: "elementary", label: "Elementary" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const LANGUAGE_PAIRS = [
  { value: "fa-en", label: "Farsi → English" },
  { value: "en-fr", label: "English → French" },
  { value: "fa-fr", label: "Farsi → French" },
];

// ─── Component ────────────────────────────────────────────────────

export default function ImportHelpPage() {
  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/settings">
          <Button variant="ghost" size="icon-sm">
            <ArrowLeft className="size-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Import & Export Guide</h1>
          <p className="text-sm text-muted-foreground">
            How to import and export vocabulary and sentence exercises
          </p>
        </div>
      </div>

      <Tabs defaultValue="vocabulary">
        <TabsList>
          <TabsTrigger value="vocabulary">Vocabulary</TabsTrigger>
          <TabsTrigger value="sentences">Sentences (Admin)</TabsTrigger>
        </TabsList>

        {/* ─── VOCABULARY TAB ───────────────────────────── */}
        <TabsContent value="vocabulary" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>How It Works</CardTitle>
              <CardDescription>
                Import vocabulary in bulk using a CSV file
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <ol className="list-decimal list-inside space-y-1.5">
                <li>
                  <span className="font-medium">Prepare</span> a CSV file with your
                  vocabulary data (use the sample template below)
                </li>
                <li>
                  <span className="font-medium">Go to</span>{" "}
                  <Link href="/settings" className="underline underline-offset-2">Settings → Import Vocabulary</Link>
                </li>
                <li>
                  <span className="font-medium">Select</span> the target language
                  from the dropdown
                </li>
                <li>
                  <span className="font-medium">Upload</span> your CSV file and click Import
                </li>
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Templates & Docs</CardTitle>
              <CardDescription>
                Download sample data or documentation
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={() =>
                  downloadBlob(
                    generateVocabSampleCsv(),
                    "vocabulary-sample.csv",
                    "text/csv;charset=utf-8;",
                  )
                }
              >
                <Download className="size-4" />
                Sample CSV
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>CSV Format</CardTitle>
              <CardDescription>
                Columns in the CSV file and their meaning
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium mb-2">Required</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Column</TableHead>
                        <TableHead>Description</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-mono text-xs">type</TableCell>
                        <TableCell>One of: noun, verb, adjective, adverb, pronoun, preposition, sentence, phrase</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-mono text-xs">word</TableCell>
                        <TableCell>The word/phrase in the target language</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-mono text-xs">meaning</TableCell>
                        <TableCell>Translation in your language</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
                <div>
                  <h3 className="text-sm font-medium mb-2">Optional</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Column</TableHead>
                        <TableHead>Description</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-mono text-xs">example_sentence</TableCell>
                        <TableCell>Example usage sentence</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-mono text-xs">category</TableCell>
                        <TableCell>Topic category (see below)</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-mono text-xs">level</TableCell>
                        <TableCell>elementary, intermediate, or advanced</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-mono text-xs">frequency_rank</TableCell>
                        <TableCell>Numeric rank (lower = more common)</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-mono text-xs">note / notes</TableCell>
                        <TableCell>Additional notes</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-mono text-xs">fields</TableCell>
                        <TableCell>JSON string of type-specific fields (see below)</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>

          {fieldDocs.map((group) => (
            <Card key={group.type}>
              <CardHeader>
                <CardTitle>
                  <Badge variant="secondary" className="font-mono text-xs mr-2">
                    {group.type}
                  </Badge>
                  {group.label} Fields
                </CardTitle>
                <CardDescription>
                  Fields available in the <code className="text-xs">fields</code>{" "}
                  JSON column for {group.label.toLowerCase()} type
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Field</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {group.fields.map((f) => (
                      <TableRow key={f.field}>
                        <TableCell className="font-mono text-xs">{f.field}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-[10px]">{f.type}</Badge>
                        </TableCell>
                        <TableCell className="text-xs">{f.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ))}

          <Card>
            <CardHeader>
              <CardTitle>Categories</CardTitle>
              <CardDescription>Available values for the <code className="text-xs">category</code> column</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {CATEGORIES.map((c) => (
                  <div key={c.value} className="flex items-center gap-2 text-xs py-0.5">
                    <code className="text-[10px] bg-muted px-1 rounded">{c.value}</code>
                    <span className="text-muted-foreground">{c.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Levels</CardTitle>
              <CardDescription>Available values for the <code className="text-xs">level</code> column</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {LEVELS.map((l) => (
                <div key={l.value} className="flex items-center gap-2 text-sm">
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{l.value}</code>
                  <span className="text-muted-foreground">{l.label}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── SENTENCES TAB ────────────────────────────── */}
        <TabsContent value="sentences" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">Admin</Badge>
                <CardTitle>How It Works</CardTitle>
              </div>
              <CardDescription>
                Import sentence exercises in bulk via CSV or JSON (admin only)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <ol className="list-decimal list-inside space-y-1.5">
                <li>
                  <span className="font-medium">Prepare</span> a CSV or JSON file
                  with your exercises (use the sample below)
                </li>
                <li>
                  <span className="font-medium">Go to</span>{" "}
                  <Link href="/settings" className="underline underline-offset-2">Settings → Import Sentences</Link>
                </li>
                <li>
                  <span className="font-medium">Paste</span> the JSON or upload CSV
                </li>
                <li>
                  <span className="font-medium">Click</span> Import — exercises are
                  saved as <Badge variant="outline" className="text-[11px]">draft</Badge> status
                </li>
                <li>
                  <span className="font-medium">Publish</span> each exercise from
                  the admin panel to make it available to learners
                </li>
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Templates & Docs</CardTitle>
              <CardDescription>Download sample data</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={() =>
                  downloadBlob(
                    generateSentenceSampleCsv(),
                    "sentences-sample.csv",
                    "text/csv;charset=utf-8;",
                  )
                }
              >
                <Download className="size-4" />
                Sample CSV
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  downloadBlob(
                    JSON.stringify(
                      [
                        {
                          source_lang: "fa",
                          target_lang: "en",
                          source_text: "سلام. صبح بخیر.",
                          target_texts: ["Good morning.", "Good morning, how are you?"],
                          instruction: "Use a formal register",
                          level: "elementary",
                          category: "greetings",
                          grammar_targets: [],
                        },
                        {
                          source_lang: "en",
                          target_lang: "fr",
                          source_text: "I went to the store.",
                          target_texts: ["Je suis allé au magasin.", "Je suis allée au magasin."],
                          instruction: "Use passé composé",
                          level: "intermediate",
                          category: "shopping",
                          grammar_targets: ["fr-subject-verb-agreement"],
                        },
                      ],
                      null,
                      2,
                    ),
                    "sentences-sample.json",
                    "application/json;charset=utf-8;",
                  )
                }
              >
                <Download className="size-4" />
                Sample JSON
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>CSV/JSON Format</CardTitle>
              <CardDescription>Columns and fields for sentence exercise imports</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="text-sm font-medium mb-2">Required</h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Field</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-mono text-xs">source_lang</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px]">string</Badge></TableCell>
                      <TableCell><code>fa</code> or <code>en</code></TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-mono text-xs">target_lang</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px]">string</Badge></TableCell>
                      <TableCell><code>en</code> or <code>fr</code></TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-mono text-xs">source_text</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px]">string</Badge></TableCell>
                      <TableCell>The prompt sentence in the source language</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-mono text-xs">target_texts</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px]">array</Badge></TableCell>
                      <TableCell>One or more accepted translations. In CSV, separate with <code>|</code></TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
              <div>
                <h3 className="text-sm font-medium mb-2">Optional</h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Field</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-mono text-xs">instruction</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px]">string</Badge></TableCell>
                      <TableCell>Constraint like &ldquo;use passé composé&rdquo;</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-mono text-xs">level</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px]">string</Badge></TableCell>
                      <TableCell>elementary, intermediate, or advanced</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-mono text-xs">category</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px]">string</Badge></TableCell>
                      <TableCell>Topic category (same as vocabulary categories)</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-mono text-xs">tags</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px]">array</Badge></TableCell>
                      <TableCell>Tags for filtering. In CSV, separate with <code>|</code></TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-mono text-xs">grammar_targets</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px]">array</Badge></TableCell>
                      <TableCell>Grammar rule IDs to check. In CSV, separate with <code>|</code></TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Supported Language Pairs</CardTitle>
              <CardDescription>Only these combinations are accepted</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {LANGUAGE_PAIRS.map((p) => (
                <code key={p.value} className="bg-muted px-3 py-1.5 rounded-lg text-sm">{p.label}</code>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Levels</CardTitle>
              <CardDescription>Available values for the <code className="text-xs">level</code> field</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {SENTENCE_LEVELS.map((l) => (
                <div key={l.value} className="flex items-center gap-2 text-sm">
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{l.value}</code>
                  <span className="text-muted-foreground">{l.label}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
