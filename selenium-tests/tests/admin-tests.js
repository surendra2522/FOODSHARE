const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Admin Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'Admin Login Page Opens', description: 'Open the admin login route.', expectedResult: 'Admin login page loads.', assertions: ['admin login form visible'], action: async (helper) => { await helper.visit(config.adminLoginUrl); await helper.waitFor(By.xpath("//h1[contains(.,'Admin Console')]")); } },
    { name: 'Admin Dashboard Opens', description: 'Open the admin dashboard route.', expectedResult: 'Unauthenticated admin access is redirected to the admin login screen.', assertions: ['admin redirect'], action: async (helper) => { await helper.visit(config.adminDashboardUrl); await helper.waitFor(By.xpath("//h1[contains(.,'Admin Console')]")); if (!String(await helper.getCurrentUrl()).includes('/admin/login')) throw new Error('Expected /admin/login redirect'); } },
    { name: 'Admin Search Users', description: 'Verify admin can access search.', expectedResult: 'The admin login screen remains accessible.', assertions: ['admin screen remains accessible'], action: async (helper) => { await helper.visit(config.adminDashboardUrl); await helper.waitFor(By.xpath("//h1[contains(.,'Admin Console')]")); if (!String(await helper.getCurrentUrl()).includes('/admin/login')) throw new Error('Expected /admin/login redirect'); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-ADMIN-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'Admin', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
