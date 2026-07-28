#!/usr/bin/env bash
# ==============================================================================
# Security Audit & Scanner Helper Script (Linux / macOS)
# Project: FoodShareAI Security Framework
# ==============================================================================

set -e

RESULTS_DIR="Vulnerability Test Results"
mkdir -p "$RESULTS_DIR"

echo "=========================================================="
echo "🚀 Starting Local DevSecOps Security Audits & Scans..."
echo "=========================================================="

# 1. Dependency Audit
echo -e "\n[1/4] Running Dependency Vulnerability Audit..."
if [ -f "package.json" ]; then
    echo " -> Running npm audit..."
    npm audit --json > "$RESULTS_DIR/npm-audit.json" || true
    npm audit || true
elif [ -f "requirements.txt" ]; then
    echo " -> Running pip-audit..."
    pip-audit || true
elif [ -f "composer.json" ]; then
    echo " -> Running composer audit..."
    composer audit || true
fi

# 2. Secret Scanning (Gitleaks)
echo -e "\n[2/4] Checking Secret Scanning (Gitleaks)..."
if command -v gitleaks &> /dev/null; then
    gitleaks detect --source . --report-path "$RESULTS_DIR/gitleaks-report.json" --verbose || true
else
    echo " ⚠️ Gitleaks is not installed. Install via: brew install gitleaks"
fi

# 3. Static Application Security Testing (Semgrep)
echo -e "\n[3/4] Running Static Analysis (Semgrep)..."
if command -v semgrep &> /dev/null; then
    semgrep scan --config auto --json -o "$RESULTS_DIR/semgrep-report.json" . || true
else
    echo " ⚠️ Semgrep is not installed. Install via: pip install semgrep or brew install semgrep"
fi

# 4. Container & Filesystem Audit (Trivy)
echo -e "\n[4/4] Running Filesystem Scan (Trivy)..."
if command -v trivy &> /dev/null; then
    trivy fs . --severity HIGH,CRITICAL --format json -o "$RESULTS_DIR/trivy-report.json" || true
else
    echo " ⚠️ Trivy is not installed. Install via: brew install trivy"
fi

echo -e "\n=========================================================="
echo "✅ Security scans complete. Output saved to '$RESULTS_DIR/'"
echo "=========================================================="
