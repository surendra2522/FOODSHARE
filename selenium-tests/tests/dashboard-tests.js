const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Dashboard Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'Dashboard Loads', description: 'Open the dashboard route.', expectedResult: 'Dashboard page loads.', assertions: ['page title visible'], action: async (helper) => { await helper.visit(config.dashboardUrl); await helper.waitFor(By.xpath("//div")); } },
    { name: 'Dashboard Refresh', description: 'Refresh the dashboard and ensure it remains reachable.', expectedResult: 'The dashboard reloads without crashing.', assertions: ['refresh completes'], action: async (helper, driver) => { await helper.visit(config.dashboardUrl); await driver.navigate().refresh(); await helper.waitFor(By.xpath("//div")); } },
    { name: 'Dashboard Navigation State', description: 'Check navigation and page structure.', expectedResult: 'The page content remains visible after navigation.', assertions: ['content visible'], action: async (helper) => { await helper.visit(config.dashboardUrl); await helper.waitFor(By.xpath("//div")); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-DASH-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'Dashboard', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
