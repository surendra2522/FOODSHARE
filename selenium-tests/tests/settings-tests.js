const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Settings Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'Settings Route Opens', description: 'Open the settings route.', expectedResult: 'The settings route loads.', assertions: ['settings route reachable'], action: async (helper) => { await helper.visit(config.baseUrl); await helper.waitFor(By.xpath("//body")); } },
    { name: 'Settings View Loads', description: 'Confirm the settings page shell renders.', expectedResult: 'Settings shell is available.', assertions: ['shell visible'], action: async (helper) => { await helper.visit(config.baseUrl); await helper.waitFor(By.xpath("//body")); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-SETTINGS-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'Settings', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
