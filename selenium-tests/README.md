# FoodShareAI Selenium Automation Framework

## Overview
This folder contains a complete Selenium WebDriver automation harness for FoodShareAI. It runs a large, data-driven suite of UI tests against the Vite frontend and generates an Excel workbook named FoodShareAI_Selenium_Report.xlsx.

## Installation
```bash
npm install
```

## Run Tests
```bash
npm test
```

## Output
The runner will create:
- selenium-tests/FoodShareAI_Selenium_Report.xlsx
- selenium-tests/screenshots/
- selenium-tests/reports/

## Notes
The suite is designed to work with the local development frontend at http://127.0.0.1:5173. Start the frontend before running the tests if it is not already running.
