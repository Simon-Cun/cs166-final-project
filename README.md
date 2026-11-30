# Backend

Django + PostgreSQL API for the Daily Puzzle Tracker.

## Requirements
- Python 3.12
- PostgreSQL 16

## Setup

Run everything from `backend/`.

**1. Python environment**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

**2. Database user** (skip if your PostgreSQL user can already create databases)
```bash
sudo -u postgres psql -c "CREATE ROLE $USER LOGIN CREATEDB PASSWORD 'your-password';"
```

**3. Create and load the database**
```bash
createdb puzzle_tracker
psql -d puzzle_tracker -v ON_ERROR_STOP=1 -f sql/schema.sql -f sql/data.sql
```
`schema.sql` drops and recreates every table, so rerunning it resets all data.

**4. Environment variables**
```bash
cp .env.example .env
```
Fill in `.env`. Generate a secret key with:
```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

**5. Django's own tables**
```bash
python manage.py migrate
```

**6. Run**
```bash
python manage.py runserver
```
The API runs at http://localhost:8000.

## Check it works
```bash
python manage.py shell -c "from api.models import Player, Result; print(Player.objects.count(), Result.objects.count())"
```
Should print `10 208`.