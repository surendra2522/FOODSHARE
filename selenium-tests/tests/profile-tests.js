const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Profile Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'Profile Page Opens', description: 'Open the profile page route.', expectedResult: 'Profile page loads.', assertions: ['profile page accessible'], action: async (helper) => { await helper.visit(config.profileUrl); await helper.waitFor(By.xpath("//div")); } },
    { name: 'Profile Form Elements', description: 'Verify profile form fields are present.', expectedResult: 'Form controls render.', assertions: ['form controls present'], action: async (helper) => { await helper.visit(config.profileUrl); await helper.waitFor(By.xpath("//input")); } },
    { name: 'Profile Refresh', description: 'Refresh the profile page.', expectedResult: 'Profile page reloads normally.', assertions: ['page remains accessible'], action: async (helper, driver) => { await helper.visit(config.profileUrl); await driver.navigate().refresh(); await helper.waitFor(By.xpath("//div")); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-PROFILE-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'Profile', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
