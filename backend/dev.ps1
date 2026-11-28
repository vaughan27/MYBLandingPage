# .\dev.ps1            start the API (creates tables and the first admin on startup)
# .\dev.ps1 -Defaults  one-time import of the original company systems into EMPTY tables
param([switch]$Defaults)

if ($Defaults) {
    uv run python -m app.seed --defaults
} else {
    uv run uvicorn app.main:app --reload --port 8004
}
