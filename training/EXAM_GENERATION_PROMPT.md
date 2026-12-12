# Language Exam Generator

Use this prompt whenever you need a new practice exam.

---

Create a new **[English or French]** practice exam in `training/exams/[english-or-french]/[number]-[exam-name]/`.

Exam details:

- Language: [English or French]
- Exam number: [next number for this language]
- Exam name: [short, filesystem-safe name]
- Level: [beginner, intermediate, advanced, or CEFR level]
- Topic or grammar focus: [topic]
- Number of questions: 20
- Exercise type: translation only

Create exactly these two PDF files:

1. `exam.pdf` — exactly 20 Farsi sentences to translate; include questions only, with no answer fields, answer lines, headers, or decorative layout.
2. `answers.pdf` — the same 20 Farsi sentences, followed by the correct English or French translation and a concise learning tip for each one.

Save both PDFs in the same exam directory. Do not create Markdown files.

Use the following formats exactly.

`exam.pdf` content

```md
Q1: سوال یا جملهٔ فارسی

Q2: سوال یا جملهٔ فارسی
```

`answers.pdf` content

```md
Q1: سوال یا جملهٔ فارسی

A1: correct English or French translation

T1: tips and notes about the grammar or important structure


Q2: سوال یا جملهٔ فارسی

A2: correct English or French translation

T2: tips and notes about the grammar or important structure
```

Requirements:

- Include exactly 20 items, numbered `Q1` through `Q20`, in both PDFs.
- Keep question numbering identical in both PDFs.
- Write every `Q` as a natural, complete Farsi sentence to translate; do not write questions, instructions, isolated words, or phrases.
- Write every `A` in the requested target language only: English for an English exam, or French for a French exam.
- Use translation exercises only; do not include fill-in-the-blank, multiple-choice, sentence-building, conjugation, or comprehension exercises.
- Do not include answer fields, answers, hints, explanations, lines, headers, or decorative elements in `exam.pdf`.
- Give one direct, natural answer in `answers.pdf`; include acceptable alternatives only when useful.
- Keep each `T` note short, practical, and focused on the grammar, vocabulary, or structure being tested.
- Separate exams by language: use `training/exams/english/` for English exams and `training/exams/french/` for French exams.
- Name each exam directory `[number]-[exam-name]`, using a sequential number within that language, such as `1-a1-basics`, `2-past-tense`, or `3-articles`.
