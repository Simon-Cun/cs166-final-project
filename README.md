# Daily Puzzle Tracker

Track your daily Wordle, Connections and Krillion results, keep streaks, and compare scores with friends and groups.

The project has three parts:

| Folder | What it is | Built with |
| --- | --- | --- |
| `backend/` | REST API and database | Django, Django REST Framework, PostgreSQL |
| `frontend/` | Website | Next.js, React, Tailwind CSS |
| `extension/` | Chrome extension that logs your result when you click Share | Chrome Manifest V3 |

## Requirements
- Python 3.12
- Node.js 20.9 or newer
- PostgreSQL 16 (local, or a hosted database such as Neon)
- Google Chrome (for the extension)
- `make` (already on macOS and Linux) for the shortcuts below

## Quick start

From the project root:

```bash
make setup
```
This creates `backend/.venv`, installs the Python packages, runs `npm install` in `frontend/`, and copies `backend/.env.example` to `backend/.env` if it doesn't exist yet. It uses `python3.12` if installed; to pick another Python, run `make setup PYTHON=/path/to/python3`.

Then fill in `backend/.env` and load the database (step 1 below), and start everything:

```bash
make dev
```
This runs the API on http://localhost:8000 and the website on http://localhost:3000 in one terminal. Press Ctrl+C to stop both.

The steps below explain each part, and how to do it by hand.

## 1. Database and backend

Run these from `backend/`.

**Python environment** (`make setup` does this for you)
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

**Create the database** (local PostgreSQL only; skip if you use a hosted database)
```bash
createdb puzzle_tracker
```
If your PostgreSQL user can't create databases yet:
```bash
sudo -u postgres psql -c "CREATE ROLE $USER LOGIN CREATEDB PASSWORD 'your-password';"
```

**Environment variables** (`make setup` copies the file for you)
```bash
cp .env.example .env
```
Fill in `.env`:

| Variable | Value |
| --- | --- |
| `SECRET_KEY` | Any long random string (command below) |
| `DEBUG` | `True` for local development |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` | Your database's connection details |
| `DB_PORT` | `5432` unless your database uses another port |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` (the website) |

Generate a secret key with:
```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

**Build and load the database.** Run these three steps in this order:

1. Create the app's tables:
   ```bash
   psql -d puzzle_tracker -v ON_ERROR_STOP=1 -f sql/schema.sql
   ```
2. Create Django's login tables. These link to the `player` table, so they must come after step 1:
   ```bash
   python manage.py migrate
   ```
3. Load the sample data. This also fills the login tables, so it must come after step 2:
   ```bash
   psql -d puzzle_tracker -v ON_ERROR_STOP=1 -f sql/data.sql
   ```

For a hosted database, replace `-d puzzle_tracker` with its connection string, or paste each `.sql` file into its SQL editor.

`data.sql` wipes all data and reseeds it, so you can rerun it at any time to reset. Every sample player (`simon`, `kim`, `park`, …) logs in with the password `password123`.

**Check it works**
```bash
python manage.py shell -c "from api.models import Player, Game; print(Player.objects.count(), Game.objects.count())"
```
After a fresh load this prints `11 5`.

**Run the API** (or `make dev` from the root, which also starts the website)
```bash
python manage.py runserver
```
The API runs at http://localhost:8000.

## 2. Website

Run these from `frontend/`, with the backend running. `make setup` and `make dev` do the same thing from the root.

```bash
npm install
npm run dev
```
Open http://localhost:3000, then sign up or log in as a sample player.

The website expects the API at `http://localhost:8000`. To use another address, create `frontend/.env.local` with:
```
NEXT_PUBLIC_API_URL=http://your-api-address
```

## 3. Chrome extension

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `extension/` folder.
4. Click the extension's icon and sign in with your Daily Puzzle Tracker account.
5. Play Wordle or Connections on nytimes.com, or Krillion on krillion.io, and click **Share**. The result is saved to your account and the icon shows an orange check.

**Open website** in the popup opens the site already logged in.

The extension uses `http://localhost:8000` for the API and `http://localhost:3000` for the website. To change them, edit `extension/config.js`, update `host_permissions` in `extension/manifest.json` to match, and reload the extension.

## SQL files

All in `backend/sql/`:

| File | What it does |
| --- | --- |
| `schema.sql` | Drops and creates every table, constraint and index |
| `data.sql` | Sample data covering the last 30 days, relative to today |
| `queries.sql` | The queries the app runs, with example values, ready to paste into a SQL editor |
