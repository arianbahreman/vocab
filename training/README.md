# Training exams

Store every generated language exam in `exams/`.

Each exam has its own directory and contains these two files:

```text
training/
├── EXAM_GENERATION_PROMPT.md
└── exams/
    ├── english/
    │   └── <number>-<exam-name>/
    │       ├── exam.pdf
    │       └── answers.pdf
    └── french/
        └── <number>-<exam-name>/
            ├── exam.pdf
            └── answers.pdf
```

Use [EXAM_GENERATION_PROMPT.md](EXAM_GENERATION_PROMPT.md) to create a new English or French exam. Keep languages in their own folders, name every exam `<number>-<exam-name>`, such as `1-a1-basics`, and create only the two PDFs.
