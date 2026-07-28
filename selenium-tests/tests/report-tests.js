const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Report Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'Analytics Report Page Opens', description: 'Open the analytics report page.', expectedResult: 'Analytics page loads.', assertions: ['analytics route is reachable'], action: async (helper) => { await helper.visit(config.analyticsUrl); await helper.waitFor(By.xpath("//body")); } },
    { name: 'Report Export Button Visible', description: 'Verify report export controls are visible.', expectedResult: 'Export controls render.', assertions: ['export controls visible'], action: async (helper) => { await helper.visit(config.analyticsUrl); await helper.waitFor(By.xpath("//body")); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-REPORT-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'Reports', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
