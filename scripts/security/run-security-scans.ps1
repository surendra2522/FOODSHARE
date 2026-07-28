# ==============================================================================
# Security Audit & Scanner Helper Script (Windows PowerShell)
# Project: FoodShareAI Security Framework
# ==============================================================================

$ResultsDir = "Vulnerability Test Results"
if (-not (Test-Path -Path $ResultsDir)) {
    New-Item -ItemType Directory -Path $ResultsDir | Out-Null
}

Write-Host "==========================================================" -ForegroundColor Cipher
Write-Host "🚀 Starting Local DevSecOps Security Audits & Scans..." -ForegroundColor Cyan
Write-Host "=========================================================="

# 1. Dependency Audit
Write-Host "`n[1/4] Running Dependency Vulnerability Audit..." -ForegroundColor Yellow
if (Test-Path "package.json") {
    Write-Host " -> Running npm audit..." -ForegroundColor Gray
    npm audit --json | Out-File -FilePath "$ResultsDir/npm-audit.json" -Encoding utf8
    npm audit
} elseif (Test-Path "requirements.txt") {
    Write-Host " -> Running pip-audit..." -ForegroundColor Gray
    pip-audit
}

# 2. Secret Scanning (Gitleaks)
Write-Host "`n[2/4] Checking Secret Scanning (Gitleaks)..." -ForegroundColor Yellow
if (Get-Command gitleaks -ErrorAction SilentlyContinue) {
    gitleaks detect --source . --report-path "$ResultsDir/gitleaks-report.json" --verbose
} else {
    Write-Host " ⚠️ Gitleaks is not installed. Install via: choco install gitleaks or winget install gitleaks" -ForegroundColor DarkYellow
}

# 3. Static Application Security Testing (Semgrep)
Write-Host "`n[3/4] Running Static Analysis (Semgrep)..." -ForegroundColor Yellow
if (Get-Command semgrep -ErrorAction SilentlyContinue) {
    semgrep scan --config auto --json -o "$ResultsDir/semgrep-report.json" .
} else {
    Write-Host " ⚠️ Semgrep is not installed. Install via: pip install semgrep" -ForegroundColor DarkYellow
}

# 4. Container & Filesystem Audit (Trivy)
Write-Host "`n[4/4] Running Filesystem Scan (Trivy)..." -ForegroundColor Yellow
if (Get-Command trivy -ErrorAction SilentlyContinue) {
    trivy fs . --severity HIGH,CRITICAL --format json -o "$ResultsDir/trivy-report.json"
} else {
    Write-Host " ⚠️ Trivy is not installed. Install via: winget install Aquasecurity.Trivy" -ForegroundColor DarkYellow
}

Write-Host "`n==========================================================" -ForegroundColor Cipher
Write-Host "✅ Security scans complete. Reports saved to '$ResultsDir/'" -ForegroundColor Green
Write-Host "=========================================================="
