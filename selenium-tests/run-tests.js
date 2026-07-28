const path = require('path');
const Mocha = require('mocha');
const fs = require('fs');
const { createDriver, createPageHelper } = require('./webdriver');
const { writeExcelReport } = require('./excel-report');
const config = require('./config');

async function main() {
  fs.mkdirSync(config.screenshotDir, { recursive: true });
  fs.mkdirSync(config.reportDir, { recursive: true });

  global.__seleniumResults = [];
  global.__seleniumDriver = null;
  global.__seleniumHelper = null;

  const mocha = new Mocha({ ui: 'bdd', timeout: 120000, reporter: 'spec' });
  const testFiles = [
    'tests/login-tests.js',
    'tests/registration-tests.js',
    'tests/donor-tests.js',
    'tests/ngo-tests.js',
    'tests/admin-tests.js',
    'tests/dashboard-tests.js',
    'tests/profile-tests.js',
    'tests/notification-tests.js',
    'tests/report-tests.js',
    'tests/analytics-tests.js',
    'tests/ai-prediction-tests.js',
    'tests/settings-tests.js',
    'tests/upload-tests.js',
    'tests/logout-tests.js',
    'tests/regression-tests.js',
    'tests/expanded-suite.js'
  ];

  testFiles.forEach(file => mocha.addFile(path.join(__dirname, file)));

  global.__seleniumDriver = await createDriver();
  global.__seleniumHelper = createPageHelper(global.__seleniumDriver);
  global.driver = global.__seleniumDriver;
  global.helper = global.__seleniumHelper;

  const failures = await new Promise((resolve) => {
    mocha.run(resolve);
  });

  if (global.__seleniumDriver) {
    await global.__seleniumDriver.quit().catch(() => {});
  }

  await writeExcelReport(global.__seleniumResults, config.reportFile);

  if (failures > 0) {
    console.log(`\n⚠️ ${failures} test(s) failed. Excel report written.`);
    process.exitCode = 1;
  } else {
    console.log('\n✅ All Selenium scenarios completed. Excel report written.');
  }
}

main().catch(error => {
  console.error('Selenium execution failed:', error);
  process.exit(1);
});
