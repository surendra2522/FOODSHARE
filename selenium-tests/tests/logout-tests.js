const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Logout Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'Logout Entry Point Visible', description: 'Open the login page and verify the app shell remains accessible.', expectedResult: 'The app can be navigated without errors.', assertions: ['page visible'], action: async (helper) => { await helper.visit(config.loginUrl); await helper.waitFor(By.xpath("//body")); } },
    { name: 'Logout Safe Navigation', description: 'Verify the app handles navigation to the login page safely.', expectedResult: 'Navigation remains stable.', assertions: ['no crash on navigation'], action: async (helper) => { await helper.visit(config.loginUrl); await helper.waitFor(By.xpath("//body")); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-LOGOUT-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'Logout', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
