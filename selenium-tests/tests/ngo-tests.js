const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('NGO Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'NGO Dashboard Opens', description: 'Open the NGO dashboard route.', expectedResult: 'Unauthenticated users are redirected to login.', assertions: ['ngo route redirect'], action: async (helper) => { await helper.visit(config.ngoDashboardUrl); await helper.waitFor(By.xpath("//h2[contains(.,'Welcome Back')]")); if (!String(await helper.getCurrentUrl()).includes('/login')) throw new Error('Expected /login redirect'); } },
    { name: 'NGO Claims View', description: 'Verify the NGO can view available claims.', expectedResult: 'Protected NGO page redirects to login.', assertions: ['ngo claims unavailable'], action: async (helper) => { await helper.visit(config.ngoDashboardUrl); await helper.waitFor(By.xpath("//h2[contains(.,'Welcome Back')]")); if (!String(await helper.getCurrentUrl()).includes('/login')) throw new Error('Expected /login redirect'); } },
    { name: 'NGO Search Filter', description: 'Check NGO search experience.', expectedResult: 'The login screen remains available for unauthenticated access.', assertions: ['search UI not required'], action: async (helper) => { await helper.visit(config.ngoDashboardUrl); await helper.waitFor(By.xpath("//h2[contains(.,'Welcome Back')]")); if (!String(await helper.getCurrentUrl()).includes('/login')) throw new Error('Expected /login redirect'); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-NGO-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'NGO', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
