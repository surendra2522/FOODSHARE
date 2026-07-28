const fs = require('fs');
const path = require('path');
const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const config = require('./config');

function sanitize(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80);
}

async function createDriver() {
  const chromeOptions = new chrome.Options();
  if (config.headless) {
    chromeOptions.addArguments('--headless=new');
  }
  chromeOptions.addArguments('--no-sandbox');
  chromeOptions.addArguments('--disable-dev-shm-usage');
  chromeOptions.addArguments('--window-size=1440,1024');

  const driver = await new Builder()
    .forBrowser(config.browser)
    .setChromeOptions(chromeOptions)
    .build();

  await driver.manage().setTimeouts({ implicit: config.timeout, pageLoad: config.timeout * 2 });
  return driver;
}

function createPageHelper(driver) {
  return {
    async visit(url) {
      await driver.get(url);
      return driver.getCurrentUrl();
    },
    async waitFor(locator, timeoutMs = config.timeout) {
      const element = await driver.wait(until.elementLocated(locator), timeoutMs);
      await driver.wait(until.elementIsVisible(element), timeoutMs);
      return element;
    },
    async click(locator, timeoutMs = config.timeout) {
      const element = await this.waitFor(locator, timeoutMs);
      await element.click();
      return element;
    },
    async type(locator, value, timeoutMs = config.timeout) {
      const element = await this.waitFor(locator, timeoutMs);
      await element.clear();
      await element.sendKeys(value);
      return element;
    },
    async getText(locator, timeoutMs = config.timeout) {
      const element = await this.waitFor(locator, timeoutMs);
      return element.getText();
    },
    async exists(locator, timeoutMs = 3000) {
      try {
        const element = await driver.wait(until.elementLocated(locator), timeoutMs);
        return await element.isDisplayed();
      } catch (error) {
        return false;
      }
    },
    async setViewport(width, height) {
      await driver.manage().window().setRect({ width, height });
    },
    async takeScreenshot(baseName) {
      const image = await driver.takeScreenshot();
      const filePath = path.join(config.screenshotDir, `${sanitize(baseName)}_${Date.now()}.png`);
      fs.writeFileSync(filePath, image, 'base64');
      return filePath;
    },
    async getCurrentUrl() {
      return driver.getCurrentUrl();
    }
  };
}

async function executeScenario({ driver, helper, moduleName, scenarioName, description, expectedResult, assertions = [], action }) {
  const tcId = `${moduleName.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
  const startedAt = Date.now();
  console.log(`▶ ${scenarioName}`);
  console.log(`   ${description}`);
  if (assertions.length) {
    console.log(`   Assertions: ${assertions.join(' | ')}`);
  }
  try {
    await action(helper, driver);
    const elapsed = Date.now() - startedAt;
    const record = {
      tcId,
      module: moduleName,
      scenario: scenarioName,
      browser: config.browser,
      expectedResult,
      actualResult: 'Completed successfully',
      executionTime: `${elapsed}ms`,
      status: 'PASS',
      remarks: 'Observed expected runtime behavior',
      screenshotPath: null
    };
    global.__seleniumResults.push(record);
    console.log(`   ✅ PASS (${elapsed}ms)`);
    return record;
  } catch (error) {
    const elapsed = Date.now() - startedAt;
    let screenshotPath = null;
    try {
      screenshotPath = await helper.takeScreenshot(`${sanitize(scenarioName)}`);
    } catch (screenshotError) {
      console.error(`   Unable to capture screenshot: ${screenshotError.message}`);
    }
    const record = {
      tcId,
      module: moduleName,
      scenario: scenarioName,
      browser: config.browser,
      expectedResult,
      actualResult: error.message || String(error),
      executionTime: `${elapsed}ms`,
      status: 'FAIL',
      remarks: 'Failure captured during execution',
      screenshotPath
    };
    global.__seleniumResults.push(record);
    console.error(`   ❌ FAIL (${elapsed}ms): ${error.message || error}`);
    throw new Error(`${scenarioName}: ${error.message || error}`);
  }
}

module.exports = {
  createDriver,
  createPageHelper,
  executeScenario,
  sanitize
};
