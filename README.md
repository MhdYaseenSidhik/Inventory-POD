# Inventory-POD

HZL AI inventory control proof of concept: stores and spares (material types ZSPR / ZSPN), plant HZL_DEMO_01 only.
Source: Neon (`neondb.public`) read through Context Flow. All figures are a working demo - **Simulated - not connected** for PR, mail, push and HZL environment items.

## Layout
- `public/data/` - published JSON files, `SCHEMA.md` (v5) and `manifest.json` (served)
- `scripts/` - `build_data.py` (raw extracts -> public/data), `validate.py` (checks)
- `docs/` - `REPORT.md`, `DATA_SQL.md` (SQL + sync ids, not served)
- `raw/`, `scoring/` - git-ignored: raw downloads and evaluation labels (never published)

## Commands
```
make build      # python3 scripts/build_data.py  (needs raw/ extracts)
make validate   # python3 scripts/validate.py
make test       # python3 -m pytest -q tests
docker compose up --build   # serves public/ on :8080
```
Config: see `.env.example`. Refresh: 06:00 IST daily (assumed*, HZL to confirm).
