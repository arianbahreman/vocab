"""Render the current exam Markdown files as plain, right-to-left-aware PDFs."""

from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

from create_exam_pdfs import farsi_for_pdf, parse_exam


ROOT = Path(__file__).resolve().parent.parent
EXAM_DIR = ROOT / "training" / "exams" / "english" / "1-a1-basics"
PAGE_WIDTH, PAGE_HEIGHT = A4
MARGIN = 48


def new_page(pdf):
    pdf.showPage()
    return PAGE_HEIGHT - MARGIN - 48


def draw_farsi_line(pdf, number, sentence, y):
    pdf.setFont("Helvetica", 11)
    pdf.drawRightString(PAGE_WIDTH - MARGIN, y, f"Q{number}:")
    pdf.setFont("Persian", 12)
    pdf.drawRightString(PAGE_WIDTH - MARGIN - 34, y, farsi_for_pdf(sentence))


def create_plain_pdf(items, output_path, include_answers):
    pdf = canvas.Canvas(str(output_path), pagesize=A4, pageCompression=1)
    y = PAGE_HEIGHT - MARGIN - (48 if include_answers else 0)
    for item in items:
        required = 126 if include_answers else 62
        if y - required < MARGIN:
            y = new_page(pdf)
        draw_farsi_line(pdf, item["number"], item["question"], y)
        y -= 24
        pdf.setFont("Helvetica", 11)
        if include_answers:
            pdf.drawString(MARGIN, y, f"A{item['number']}: {item['answer']}")
            y -= 18
            pdf.setFont("Helvetica-Oblique", 9.5)
            words = f"T{item['number']}: {item['tip']}".split()
            lines, current = [], ""
            for word in words:
                candidate = f"{current} {word}".strip()
                if pdf.stringWidth(candidate, "Helvetica-Oblique", 9.5) > PAGE_WIDTH - 2 * MARGIN:
                    lines.append(current)
                    current = word
                else:
                    current = candidate
            if current:
                lines.append(current)
            for line in lines:
                pdf.drawString(MARGIN, y, line)
                y -= 13
            y -= 10
    pdf.save()


def main():
    pdfmetrics.registerFont(TTFont("Persian", "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"))
    questions = parse_exam(EXAM_DIR / "exam.md")
    answers = parse_exam(EXAM_DIR / "answers.md")
    if len(questions) != 20 or len(answers) != 20:
        raise ValueError("Expected exactly 20 items in both Markdown files.")
    create_plain_pdf(questions, EXAM_DIR / "exam.pdf", False)
    create_plain_pdf(answers, EXAM_DIR / "answers.pdf", True)


if __name__ == "__main__":
    main()
