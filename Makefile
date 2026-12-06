.PHONY: install api web build-api build-web build test-api test-web test

install:
	python -m pip install -r backend/requirements.txt
	npm --prefix frontend ci

api:
	python -m uvicorn app.main:app --reload --app-dir backend

web:
	npm --prefix frontend start

build-api:
	python -m compileall -q backend/app

build-web:
	npm --prefix frontend run build

build: build-api build-web

test-api:
	python -m pytest -q backend

test-web:
	npm --prefix frontend test -- --watch=false

test: test-api test-web
