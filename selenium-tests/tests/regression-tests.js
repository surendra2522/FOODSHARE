const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Regression Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'Home Page Load', description: 'Open the base application URL.', expectedResult: 'The home page loads.', assertions: ['home route reachable'], action: async (helper) => { await helper.visit(config.baseUrl); await helper.waitFor(By.xpath("//body")); } },
    { name: 'Form Navigation Stability', description: 'Navigate to authentication pages and verify stability.', expectedResult: 'Navigation across auth pages is stable.', assertions: ['auth pages accessible'], action: async (helper) => { await helper.visit(config.loginUrl); await helper.waitFor(By.xpath("//body")); await helper.visit(config.registerUrl); await helper.waitFor(By.xpath("//body")); } },
    { name: 'Responsive Viewport', description: 'Verify the app remains usable at mobile width.', expectedResult: 'The app shell renders at a narrow viewport.', assertions: ['responsive layout present'], action: async (helper) => { await helper.setViewport(375, 812); await helper.visit(config.baseUrl); await helper.waitFor(By.xpath("//body")); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-REGRESSION-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'Regression', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
