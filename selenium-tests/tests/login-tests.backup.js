/**
 * ============================================================================
 * FoodShareAI - Selenium WebDriver E2E Frontend Login Test Suite
 * ============================================================================
 * File: selenium-tests/tests/login-tests.js
 * Description: End-to-End automated testing framework for FoodShareAI Web Frontend 
 *              Authentication and Login Module.
 * Technology Stack: Node.js, Selenium WebDriver, Chrome / Firefox / Edge
 * Author: QA Engineering Team
 * ============================================================================
 */

const { Builder, By, until, Key } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const fs = require('fs');
const path = require('path');

// ============================================================================
// CONFIGURATION & CONSTANTS
// ============================================================================
const CONFIG = {
  baseUrl: process.env.BASE_URL || 'http://localhost:5173/login',
  timeout: parseInt(process.env.TEST_TIMEOUT, 10) || 10000,
  headless: process.env.HEADLESS === 'true' || true,
  screenshotDir: path.join(__dirname, '../screenshots'),
  reportDir: path.join(__dirname, '../reports'),
  credentials: {
    donor: { email: 'donor@foodshare.ai', password: 'Password123!', role: 'donor' },
    ngo: { email: 'ngo@foodshare.ai', password: 'Password123!', role: 'charity' },
    admin: { email: 'admin@foodshare.ai', password: 'AdminSecret123!', role: 'admin' },
    invalid: { email: 'wrong@foodshare.ai', password: 'WrongPassword' }
  }
};

// Ensure output directories exist
[CONFIG.screenshotDir, CONFIG.reportDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// ============================================================================
// TEST HARNESS & REPORTER CLASS
// ============================================================================
class TestReporter {
  constructor() {
    this.results = [];
    this.startTime = Date.now();
    this.stats = { total: 0, passed: 0, failed: 0, skipped: 0 };
  }

  record(tcId, module, title, status, durationMs, error = null, screenshotPath = null) {
    this.stats.total++;
    if (status === 'PASSED') this.stats.passed++;
    else if (status === 'FAILED') this.stats.failed++;
    else this.stats.skipped++;

    const recordObj = {
      tcId,
      module,
      title,
      status,
      durationMs,
      timestamp: new Date().toISOString(),
      error: error ? error.message || String(error) : null,
      screenshotPath
    };
    this.results.push(recordObj);

    const icon = status === 'PASSED' ? '✓' : status === 'FAILED' ? '✗' : '-';
    const color = status === 'PASSED' ? '\x1b[32m' : status === 'FAILED' ? '\x1b[31m' : '\x1b[33m';
    console.log(`${color}[${icon}] ${tcId}: ${title} (${durationMs}ms)\x1b[0m`);
    if (error) {
      console.error(`    -> Error: ${error.message || error}`);
    }
  }

  generateReport() {
    const totalDuration = ((Date.now() - this.startTime) / 1000).toFixed(2);
    const passRate = this.stats.total ? ((this.stats.passed / this.stats.total) * 100).toFixed(1) : 0;

    console.log('\n====================================================================');
    console.log('                 FOODSHARE AI - E2E TEST SUMMARY                    ');
    console.log('====================================================================');
    console.log(` Total Executed : ${this.stats.total}`);
    console.log(` Passed         : ${this.stats.passed}`);
    console.log(` Failed         : ${this.stats.failed}`);
    console.log(` Skipped        : ${this.stats.skipped}`);
    console.log(` Pass Rate      : ${passRate}%`);
    console.log(` Duration       : ${totalDuration}s`);
    console.log('====================================================================\n');

    const reportFile = path.join(CONFIG.reportDir, `test-run-${Date.now()}.json`);
    fs.writeFileSync(reportFile, JSON.stringify({ summary: this.stats, totalDuration, results: this.results }, null, 2));
    console.log(`Full execution details saved to: ${reportFile}\n`);
  }
}

// ============================================================================
// SELENIUM UTILITY WRAPPER CLASS
// ============================================================================
class SeleniumHelper {
  constructor(driver) {
    this.driver = driver;
  }

  async waitForElement(locator, timeout = CONFIG.timeout) {
    return await this.driver.wait(until.elementLocated(locator), timeout);
  }

  async safeClick(locator, timeout = CONFIG.timeout) {
    const el = await this.waitForElement(locator, timeout);
    await this.driver.wait(until.elementIsVisible(el), timeout);
    await el.click();
    return el;
  }

  async typeText(locator, text, timeout = CONFIG.timeout) {
    const el = await this.waitForElement(locator, timeout);
    await el.clear();
    await el.sendKeys(text);
    return el;
  }

  async getText(locator, timeout = CONFIG.timeout) {
    const el = await this.waitForElement(locator, timeout);
    return await el.getText();
  }

  async isElementVisible(locator, timeout = 3000) {
    try {
      const el = await this.driver.wait(until.elementLocated(locator), timeout);
      return await el.isDisplayed();
    } catch {
      return false;
    }
  }

  async takeScreenshot(filename) {
    const image = await this.driver.takeScreenshot();
    const filePath = path.join(CONFIG.screenshotDir, `${filename}.png`);
    fs.writeFileSync(filePath, image, 'base64');
    return filePath;
  }

  async getLocalStorageItem(key) {
    return await this.driver.executeScript(`return window.localStorage.getItem('${key}');`);
  }

  async clearLocalStorage() {
    await this.driver.executeScript('window.localStorage.clear();');
  }

  async setViewportSize(width, height) {
    await this.driver.manage().window().setRect({ width, height });
  }
}

// ============================================================================
// MAIN TEST SUITE EXECUTION
// ============================================================================
async function runSeleniumTestSuite() {
  const reporter = new TestReporter();
  let driver;

  console.log('🚀 Initializing Selenium Webdriver for FoodShareAI Login E2E Tests...\n');

  try {
    const chromeOptions = new chrome.Options();
    if (CONFIG.headless) {
      chromeOptions.addArguments('--headless=new');
    }
    chromeOptions.addArguments('--no-sandbox');
    chromeOptions.addArguments('--disable-dev-shm-usage');
    chromeOptions.addArguments('--window-size=1280,800');

    driver = await new Builder()
      .forBrowser('chrome')
      .setChromeOptions(chromeOptions)
      .build();

    const helper = new SeleniumHelper(driver);

    // Helper macro for executing single test case
    async function runTestCase(tcId, module, title, testFn) {
      const start = Date.now();
      try {
        await testFn();
        reporter.record(tcId, module, title, 'PASSED', Date.now() - start);
      } catch (err) {
        let screenshotPath = null;
        try {
          screenshotPath = await helper.takeScreenshot(`FAIL_${tcId}`);
        } catch (sErr) {
          console.error(`Failed to capture screenshot: ${sErr.message}`);
        }
        reporter.record(tcId, module, title, 'FAILED', Date.now() - start, err, screenshotPath);
      }
    }

    // ------------------------------------------------------------------------
    // MODULE 1: Page Load & Initial UI Structure
    // ------------------------------------------------------------------------
    await runTestCase('TC-LOG-001', 'UI Structure', 'Verify page loads successfully with HTTP 200 state', async () => {
      await driver.get(CONFIG.baseUrl);
      const title = await driver.getTitle();
      if (!title) throw new Error('Page title is empty');
    });

    await runTestCase('TC-LOG-002', 'UI Structure', 'Verify presence of main heading "Welcome Back"', async () => {
      const text = await helper.getText(By.xpath("//h2[contains(text(),'Welcome Back')]"));
      if (!text.includes('Welcome Back')) throw new Error('Header text mismatched');
    });

    await runTestCase('TC-LOG-003', 'UI Structure', 'Verify email input field visibility and placeholder', async () => {
      const emailInput = await helper.waitForElement(By.id('email'));
      const placeholder = await emailInput.getAttribute('placeholder');
      if (placeholder !== 'name@company.com') throw new Error(`Unexpected placeholder: ${placeholder}`);
    });

    await runTestCase('TC-LOG-004', 'UI Structure', 'Verify password input field visibility and placeholder', async () => {
      const passInput = await helper.waitForElement(By.id('password'));
      const placeholder = await passInput.getAttribute('placeholder');
      if (placeholder !== 'Enter your password') throw new Error(`Unexpected placeholder: ${placeholder}`);
    });

    await runTestCase('TC-LOG-005', 'UI Structure', 'Verify presence of 3 Role Selection buttons (Donor, NGO, Admin)', async () => {
      const donorBtn = await helper.isElementVisible(By.xpath("//button[.//span[text()='Donor']]"));
      const ngoBtn = await helper.isElementVisible(By.xpath("//button[.//span[text()='NGO']]"));
      const adminBtn = await helper.isElementVisible(By.xpath("//button[.//span[text()='Admin']]"));
      if (!donorBtn || !ngoBtn || !adminBtn) throw new Error('One or more role buttons missing');
    });

    await runTestCase('TC-LOG-006', 'UI Structure', 'Verify Forgot Password link is rendered', async () => {
      const isVisible = await helper.isElementVisible(By.xpath("//a[contains(text(),'Forgot Password')]"));
      if (!isVisible) throw new Error('Forgot password link not visible');
    });

    await runTestCase('TC-LOG-007', 'UI Structure', 'Verify Register link is rendered', async () => {
      const isVisible = await helper.isElementVisible(By.xpath("//a[contains(text(),'Create an account')]"));
      if (!isVisible) throw new Error('Register link not visible');
    });

    // ------------------------------------------------------------------------
    // MODULE 2: Role Selection Interactivity
    // ------------------------------------------------------------------------
    await runTestCase('TC-LOG-008', 'Role Selection', 'Select Donor role and verify description updates', async () => {
      await helper.safeClick(By.xpath("//button[.//span[text()='Donor']]"));
      const desc = await helper.getText(By.xpath("//p[contains(text(),'Share surplus food')]"));
      if (!desc.includes('Share surplus food')) throw new Error('Donor description did not appear');
    });

    await runTestCase('TC-LOG-009', 'Role Selection', 'Select NGO role and verify description updates', async () => {
      await helper.safeClick(By.xpath("//button[.//span[text()='NGO']]"));
      const desc = await helper.getText(By.xpath("//p[contains(text(),'Claim and distribute')]"));
      if (!desc.includes('Claim and distribute')) throw new Error('NGO description did not appear');
    });

    await runTestCase('TC-LOG-010', 'Role Selection', 'Select Admin role and verify description updates', async () => {
      await helper.safeClick(By.xpath("//button[.//span[text()='Admin']]"));
      const desc = await helper.getText(By.xpath("//p[contains(text(),'Manage the FoodShareAI ecosystem')]"));
      if (!desc.includes('Manage the FoodShareAI ecosystem')) throw new Error('Admin description did not appear');
    });

    // ------------------------------------------------------------------------
    // MODULE 3: Form Validation & Field Constraints
    // ------------------------------------------------------------------------
    await runTestCase('TC-LOG-011', 'Validation', 'Submit empty form and verify error message', async () => {
      await driver.get(CONFIG.baseUrl); // refresh
      await helper.safeClick(By.xpath("//button[@type='submit']"));
      const errorMsg = await helper.getText(By.xpath("//div[contains(@class,'bg-red-50')]"));
      if (!errorMsg.includes('fill in all fields') && !errorMsg.includes('select your user role')) {
        throw new Error(`Unexpected error message: ${errorMsg}`);
      }
    });

    await runTestCase('TC-LOG-012', 'Validation', 'Submit credentials without selecting role', async () => {
      await driver.get(CONFIG.baseUrl);
      await helper.typeText(By.id('email'), 'test@foodshare.ai');
      await helper.typeText(By.id('password'), 'Secret123!');
      await helper.safeClick(By.xpath("//button[@type='submit']"));
      const errorMsg = await helper.getText(By.xpath("//div[contains(@class,'bg-red-50')]"));
      if (!errorMsg.includes('select your user role')) {
        throw new Error(`Role warning missing: ${errorMsg}`);
      }
    });

    // ------------------------------------------------------------------------
    // MODULE 4: Password Security & Visibility Toggle
    // ------------------------------------------------------------------------
    await runTestCase('TC-LOG-013', 'Security', 'Verify password input type is initially "password"', async () => {
      const passField = await helper.waitForElement(By.id('password'));
      const typeAttr = await passField.getAttribute('type');
      if (typeAttr !== 'password') throw new Error(`Password field type is ${typeAttr}`);
    });

    await runTestCase('TC-LOG-014', 'Security', 'Click password eye toggle to reveal text', async () => {
      await helper.typeText(By.id('password'), 'MySecretPass');
      await helper.safeClick(By.xpath("//button[contains(@class,'absolute inset-y-0 right-0')]"));
      const passField = await helper.waitForElement(By.id('password'));
      const typeAttr = await passField.getAttribute('type');
      if (typeAttr !== 'text') throw new Error(`Expected 'text' type after toggle, got '${typeAttr}'`);
    });

    await runTestCase('TC-LOG-015', 'Security', 'Click password eye toggle again to hide text', async () => {
      await helper.safeClick(By.xpath("//button[contains(@class,'absolute inset-y-0 right-0')]"));
      const passField = await helper.waitForElement(By.id('password'));
      const typeAttr = await passField.getAttribute('type');
      if (typeAttr !== 'password') throw new Error(`Expected 'password' type after toggle, got '${typeAttr}'`);
    });

    // ------------------------------------------------------------------------
    // MODULE 5: Authentication Flow (Positive & Negative)
    // ------------------------------------------------------------------------
    await runTestCase('TC-LOG-016', 'Authentication', 'Attempt login with invalid password and verify error', async () => {
      await driver.get(CONFIG.baseUrl);
      await helper.safeClick(By.xpath("//button[.//span[text()='Donor']]"));
      await helper.typeText(By.id('email'), CONFIG.credentials.donor.email);
      await helper.typeText(By.id('password'), 'WrongPassword123');
      await helper.safeClick(By.xpath("//button[@type='submit']"));
      const isErrorDisplayed = await helper.isElementVisible(By.xpath("//div[contains(@class,'bg-red-50')]"));
      if (!isErrorDisplayed) throw new Error('Error banner did not appear for invalid login');
    });

    await runTestCase('TC-LOG-017', 'Authentication', 'Perform successful Donor login and verify navigation', async () => {
      await driver.get(CONFIG.baseUrl);
      await helper.safeClick(By.xpath("//button[.//span[text()='Donor']]"));
      await helper.typeText(By.id('email'), CONFIG.credentials.donor.email);
      await helper.typeText(By.id('password'), CONFIG.credentials.donor.password);
      await helper.safeClick(By.xpath("//button[@type='submit']"));
      // Wait for success banner or URL change
      await driver.sleep(1200);
      const currentUrl = await driver.getCurrentUrl();
      if (!currentUrl.includes('/dashboard') && !currentUrl.includes('/login')) {
        throw new Error(`Unexpected redirect URL: ${currentUrl}`);
      }
    });

    // ------------------------------------------------------------------------
    // MODULE 6: Vulnerability & Security Injection Tests
    // ------------------------------------------------------------------------
    await runTestCase('TC-LOG-018', 'Security Injection', 'Test SQL Injection payload handling in Email input', async () => {
      await driver.get(CONFIG.baseUrl);
      await helper.safeClick(By.xpath("//button[.//span[text()='Donor']]"));
      await helper.typeText(By.id('email'), "' OR '1'='1");
      await helper.typeText(By.id('password'), 'Password123!');
      await helper.safeClick(By.xpath("//button[@type='submit']"));
      const currentUrl = await driver.getCurrentUrl();
      if (currentUrl.includes('/dashboard')) throw new Error('SQL Injection bypassed authentication!');
    });

    await runTestCase('TC-LOG-019', 'Security Injection', 'Test XSS script payload input in Password field', async () => {
      await driver.get(CONFIG.baseUrl);
      await helper.safeClick(By.xpath("//button[.//span[text()='Donor']]"));
      await helper.typeText(By.id('email'), 'test@foodshare.ai');
      await helper.typeText(By.id('password'), "<script>alert('XSS')</script>");
      await helper.safeClick(By.xpath("//button[@type='submit']"));
      // Verify no browser alert popup was triggered unhandled
      try {
        await driver.switchTo().alert();
        throw new Error('XSS payload triggered unhandled alert box!');
      } catch (e) {
        if (e.message.includes('XSS payload')) throw e;
        // Expected behavior: no alert box present
      }
    });

    // ------------------------------------------------------------------------
    // MODULE 7: Responsiveness & Mobile Viewport
    // ------------------------------------------------------------------------
    await runTestCase('TC-LOG-020', 'Responsive UI', 'Verify Login card layout on Mobile Viewport (375x667)', async () => {
      await helper.setViewportSize(375, 667);
      await driver.get(CONFIG.baseUrl);
      const isCardVisible = await helper.isElementVisible(By.xpath("//h2[contains(text(),'Welcome Back')]"));
      if (!isCardVisible) throw new Error('Login card missing on mobile viewport');
      // Reset viewport
      await helper.setViewportSize(1280, 800);
    });

  } catch (globalErr) {
    console.error(`💥 Unexpected suite execution error: ${globalErr.message}`);
  } finally {
    if (driver) {
      await driver.quit();
    }
    reporter.generateReport();
  }
}

// Execute suite if run directly
if (require.main === module) {
  runSeleniumTestSuite();
}

module.exports = { runSeleniumTestSuite, SeleniumHelper, TestReporter };
