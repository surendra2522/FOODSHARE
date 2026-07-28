const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Analytics Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'Analytics Page Opens', description: 'Open the analytics route.', expectedResult: 'Analytics page loads.', assertions: ['analytics page reachable'], action: async (helper) => { await helper.visit(config.analyticsUrl); await helper.waitFor(By.xpath("//body")); } },
    { name: 'Analytics Refresh', description: 'Refresh the analytics page.', expectedResult: 'Analytics page reloads.', assertions: ['refresh does not break route'], action: async (helper, driver) => { await helper.visit(config.analyticsUrl); await driver.navigate().refresh(); await helper.waitFor(By.xpath("//body")); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-ANALYTICS-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'Analytics', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
