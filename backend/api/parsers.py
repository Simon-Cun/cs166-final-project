import re
from datetime import date, timedelta

# Krillion puzzle #0 = July 15, 2026 (launch day). One puzzle per day.
KRILLION_EPOCH_NUMBER = 0
KRILLION_EPOCH_DATE = date(2026, 7, 15)

def parse_krillion(text):
    lines = text.strip().splitlines()
    if len(lines) < 2:
        raise ValueError("Couldn't read this share text.")

    first = re.match(r"^Krillion #(\d+)\b", lines[0].strip())
    score = re.match(r"^(\d+)$", lines[1].strip())

    if not first or not score:
        raise ValueError("Couldn't read this share text.")

    puzzle_number = int(first.group(1))
    return {
        "puzzle_number": puzzle_number,
        "puzzle_date": KRILLION_EPOCH_DATE + timedelta(days=puzzle_number - KRILLION_EPOCH_NUMBER),
        "score": int(score.group(1)),
        "completed": True,
    }

PARSERS = {
    "Krillion": parse_krillion,
}