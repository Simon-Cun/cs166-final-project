import re
from datetime import date, timedelta

KRILLION_EPOCH_NUMBER = 0
KRILLION_EPOCH_DATE = date(2026, 7, 15)

WORDLE_EPOCH_NUMBER = 0
WORDLE_EPOCH_DATE = date(2021, 6, 19)

CONNECTIONS_EPOCH_NUMBER = 1
CONNECTIONS_EPOCH_DATE = date(2023, 6, 12)

CONNECTIONS_SQUARES = {"🟨", "🟩", "🟦", "🟪"}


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


def parse_wordle(text):
    lines = text.strip().splitlines()
    if not lines:
        raise ValueError("Couldn't read this share text.")

    first = re.match(r"^Wordle ([\d,]+) ([1-6X])/6\*?$", lines[0].strip())
    if not first:
        raise ValueError("Couldn't read this share text.")

    puzzle_number = int(first.group(1).replace(",", ""))
    guesses = first.group(2)
    completed = guesses != "X"
    return {
        "puzzle_number": puzzle_number,
        "puzzle_date": WORDLE_EPOCH_DATE + timedelta(days=puzzle_number - WORDLE_EPOCH_NUMBER),
        "score": int(guesses) if completed else None,
        "completed": completed,
    }


def parse_connections(text):
    lines = [line.strip() for line in text.strip().splitlines() if line.strip()]
    if len(lines) < 3 or lines[0] != "Connections":
        raise ValueError("Couldn't read this share text.")

    number = re.match(r"^Puzzle #([\d,]+)$", lines[1])
    if not number:
        raise ValueError("Couldn't read this share text.")

    rows = [list(line) for line in lines[2:]]
    if any(len(row) != 4 or not set(row) <= CONNECTIONS_SQUARES for row in rows):
        raise ValueError("Couldn't read this share text.")

    solved = sum(1 for row in rows if len(set(row)) == 1)
    mistakes = len(rows) - solved
    completed = solved == 4

    puzzle_number = int(number.group(1).replace(",", ""))
    return {
        "puzzle_number": puzzle_number,
        "puzzle_date": CONNECTIONS_EPOCH_DATE + timedelta(days=puzzle_number - CONNECTIONS_EPOCH_NUMBER),
        "score": mistakes if completed else None,
        "completed": completed,
    }


PARSERS = {
    "Krillion": parse_krillion,
    "Wordle": parse_wordle,
    "Connections": parse_connections,
}
