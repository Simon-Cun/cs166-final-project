# Daily Puzzle Tracker
#   make setup   install backend and frontend dependencies
#   make dev     run the API (port 8000) and the website (port 3000) together

# Use Python 3.12 if it's installed, otherwise python3. Override with: make setup PYTHON=/path/to/python
PYTHON ?= $(shell command -v python3.12 2>/dev/null || echo python3)
VENV := backend/.venv

.PHONY: setup backend-setup frontend-setup dev

setup: backend-setup frontend-setup
	@echo ""
	@echo "Setup done. If this is a new database, load it next (see README, step 1)."
	@echo "Then run: make dev"

backend-setup:
	@test -d $(VENV) || $(PYTHON) -m venv $(VENV)
	$(VENV)/bin/python -m pip install --upgrade pip
	$(VENV)/bin/python -m pip install -r backend/requirements.txt
	@if [ ! -f backend/.env ]; then \
		cp backend/.env.example backend/.env; \
		echo "Created backend/.env from .env.example. Fill in your database details."; \
	fi

frontend-setup:
	cd frontend && npm install

# Runs both servers. Ctrl+C stops both.
dev:
	@trap 'kill 0' INT TERM; \
	(cd backend && .venv/bin/python manage.py runserver 8000) & \
	(cd frontend && npm run dev) & \
	wait
