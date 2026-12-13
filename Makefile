PY ?= python3
.PHONY: build validate test
build:
	$(PY) scripts/build_data.py
validate:
	$(PY) scripts/validate.py
test:
	$(PY) -m pytest -q tests
