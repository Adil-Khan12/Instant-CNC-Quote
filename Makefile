.PHONY: install api web test-api test-web test

install:
	python -m pip install -r backend/requirements.txt
	npm --prefix frontend install

api:
	python -m uvicorn app.main:app --reload --app-dir backend

web:
	npm --prefix frontend start

test-api:
	python -m pytest -q backend

test-web:
	npm --prefix frontend test -- --watch=false

test: test-api test-web
