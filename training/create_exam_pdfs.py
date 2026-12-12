"""Create print-ready PDFs for a Farsi-to-English or Farsi-to-French exam."""

from pathlib import Path
import re

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parent.parent
EXAM_DIR = ROOT / "training" / "exams" / "english" / "1-a1-basics"
OUTPUT_DIR = ROOT / "output" / "pdf"
PERSIAN_FONT_PATH = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
PAGE_WIDTH, PAGE_HEIGHT = A4
MARGIN = 54


# Arabic Presentation Forms for Persian letters. Reversing the shaped result lets
# ReportLab draw the right-to-left string correctly without an external bidi package.
FORMS = {
    "ا": ("ﺍ", "ﺎ", None, None), "ب": ("ﺏ", "ﺐ", "ﺑ", "ﺒ"),
    "پ": ("ﭖ", "ﭗ", "ﭘ", "ﭙ"), "ت": ("ﺕ", "ﺖ", "ﺗ", "ﺘ"),
    "ث": ("ﺙ", "ﺚ", "ﺛ", "ﺜ"), "ج": ("ﺝ", "ﺞ", "ﺟ", "ﺠ"),
    "چ": ("ﭺ", "ﭻ", "ﭼ", "ﭽ"), "ح": ("ﺡ", "ﺢ", "ﺣ", "ﺤ"),
    "خ": ("ﺥ", "ﺦ", "ﺧ", "ﺨ"), "د": ("ﺩ", "ﺪ", None, None),
    "ذ": ("ﺫ", "ﺬ", None, None), "ر": ("ﺭ", "ﺮ", None, None),
    "ز": ("ﺯ", "ﺰ", None, None), "ژ": ("ﮊ", "ﮋ", None, None),
    "س": ("ﺱ", "ﺲ", "ﺳ", "ﺴ"), "ش": ("ﺵ", "ﺶ", "ﺷ", "ﺸ"),
    "ص": ("ﺹ", "ﺺ", "ﺻ", "ﺼ"), "ض": ("ﺽ", "ﺾ", "ﺿ", "ﻀ"),
    "ط": ("ﻁ", "ﻂ", "ﻃ", "ﻄ"), "ظ": ("ﻅ", "ﻆ", "ﻇ", "ﻈ"),
    "ع": ("ﻉ", "ﻊ", "ﻋ", "ﻌ"), "غ": ("ﻍ", "ﻎ", "ﻏ", "ﻐ"),
    "ف": ("ﻑ", "ﻒ", "ﻓ", "ﻔ"), "ق": ("ﻕ", "ﻖ", "ﻗ", "ﻘ"),
    "ک": ("ﮎ", "ﮏ", "ﮐ", "ﮑ"), "گ": ("ﮒ", "ﮓ", "ﮔ", "ﮕ"),
    "ل": ("ﻝ", "ﻞ", "ﻟ", "ﻠ"), "م": ("ﻡ", "ﻢ", "ﻣ", "ﻤ"),
    "ن": ("ﻥ", "ﻦ", "ﻧ", "ﻨ"), "و": ("ﻭ", "ﻮ", None, None),
    "ه": ("ﻩ", "ﻪ", "ﻫ", "ﻬ"), "ی": ("ﯼ", "ﯽ", "ﯾ", "ﯿ"),
}


def connects_to_next(char: str) -> bool:
    return char in FORMS and FORMS[char][2] is not None


def connects_from_previous(char: str) -> bool:
    return char in FORMS and FORMS[char][1] is not None


def farsi_for_pdf(text: str) -> str:
    """Return a presentation-form, visual-order Farsi string for ReportLab."""
    shaped = []
    for index, char in enumerate(text):
        if char not in FORMS:
            shaped.append(char)
            continue
        previous = text[index - 1] if index else ""
        following = text[index + 1] if index + 1 < len(text) else ""
        joins_previous = connects_to_next(previous) and connects_from_previous(char)
        joins_next = connects_to_next(char) and connects_from_previous(following)
        isolated, final, initial, medial = FORMS[char]
        if joins_previous and joins_next:
            shaped.append(medial)
        elif joins_previous:
            shaped.append(final)
        elif joins_next:
            shaped.append(initial)
        else:
            shaped.append(isolated)
    return "".join(shaped)[::-1]


def parse_exam(path: Path):
    items = []
    current = None
    for line in path.read_text(encoding="utf-8").splitlines():
        match = re.match(r"^(Q|A|T)(\d+):\s*(.*)$", line)
        if not match:
            continue
        kind, number, value = match.groups()
        number = int(number)
        if kind == "Q":
            current = {"number": number, "question": value, "answer": "", "tip": ""}
            items.append(current)
        elif current and current["number"] == number:
            current[{"A": "answer", "T": "tip"}[kind]] = value
    return items


def header(pdf: canvas.Canvas, title: str, subtitle: str, page: int):
    pdf.setFillColor(HexColor("#12324A"))
    pdf.setFont("Helvetica-Bold", 19)
    pdf.drawString(MARGIN, PAGE_HEIGHT - 56, title)
    pdf.setFillColor(HexColor("#557080"))
    pdf.setFont("Helvetica", 10)
    pdf.drawString(MARGIN, PAGE_HEIGHT - 74, subtitle)
    pdf.setStrokeColor(HexColor("#D9E3E8"))
    pdf.line(MARGIN, PAGE_HEIGHT - 86, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 86)
    pdf.setFillColor(HexColor("#557080"))
    pdf.setFont("Helvetica", 9)
    pdf.drawRightString(PAGE_WIDTH - MARGIN, 34, f"Page {page}")


def draw_question(pdf: canvas.Canvas, item: dict, y: float, with_answers: bool) -> float:
    pdf.setFillColor(HexColor("#12324A"))
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawRightString(PAGE_WIDTH - MARGIN, y, f"Q{item['number']}")
    pdf.setFont("Persian", 12)
    pdf.drawRightString(PAGE_WIDTH - MARGIN - 34, y, farsi_for_pdf(item["question"]))
    y -= 23
    if with_answers:
        pdf.setFillColor(HexColor("#173F5F"))
        pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(MARGIN, y, f"A{item['number']}:")
        pdf.setFillColor(HexColor("#111827"))
        pdf.setFont("Helvetica", 10.5)
        pdf.drawString(MARGIN + 22, y, item["answer"])
        y -= 17
        pdf.setFillColor(HexColor("#557080"))
        pdf.setFont("Helvetica-Oblique", 9.3)
        tip = item["tip"]
        words = tip.split()
        lines, current_line = [], ""
        for word in words:
            candidate = f"{current_line} {word}".strip()
            if pdf.stringWidth(candidate, "Helvetica-Oblique", 9.3) > PAGE_WIDTH - 2 * MARGIN - 22:
                lines.append(current_line)
                current_line = word
            else:
                current_line = candidate
        if current_line:
            lines.append(current_line)
        for line in lines:
            pdf.drawString(MARGIN + 22, y, line)
            y -= 12
    else:
        pdf.setStrokeColor(HexColor("#B8C8D1"))
        pdf.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
        y -= 15
    pdf.setStrokeColor(HexColor("#E2E8F0"))
    pdf.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
    return y - 16


def create_pdf(items: list, output_path: Path, with_answers: bool):
    pdf = canvas.Canvas(str(output_path), pagesize=A4, pageCompression=1)
    page = 1
    title = "English A1 Basics"
    subtitle = "Answer key and grammar notes" if with_answers else "Farsi to English translation practice"
    header(pdf, title, subtitle, page)
    y = PAGE_HEIGHT - 116
    minimum = 130 if with_answers else 98
    for item in items:
        needed = 90 if with_answers else 68
        if y - needed < minimum:
            pdf.showPage()
            page += 1
            header(pdf, title, subtitle, page)
            y = PAGE_HEIGHT - 116
        y = draw_question(pdf, item, y, with_answers)
    pdf.save()


def main():
    pdfmetrics.registerFont(TTFont("Persian", PERSIAN_FONT_PATH))
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    questions = parse_exam(EXAM_DIR / "exam.md")
    answers = parse_exam(EXAM_DIR / "answers.md")
    if len(questions) != 20 or len(answers) != 20:
        raise ValueError("Expected exactly 20 questions in both source files.")
    for question, answer in zip(questions, answers):
        if question["number"] != answer["number"] or question["question"] != answer["question"]:
            raise ValueError("Question and answer files do not match.")
    create_pdf(questions, OUTPUT_DIR / "english-a1-basics-questions.pdf", with_answers=False)
    create_pdf(answers, OUTPUT_DIR / "english-a1-basics-answers.pdf", with_answers=True)


if __name__ == "__main__":
    main()
