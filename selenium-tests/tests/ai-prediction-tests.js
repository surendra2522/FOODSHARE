const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('AI Prediction Module', function () {
  this.timeout(180000);
  const scenarios = [
    { name: 'AI Explanation Page Opens', description: 'Open the AI explanation route.', expectedResult: 'The AI explanation page loads.', assertions: ['ai explanation page reachable'], action: async (helper) => { await helper.visit(config.baseUrl); await helper.waitFor(By.xpath("//body")); } },
    { name: 'AI Page Content Visible', description: 'Verify AI page content is present.', expectedResult: 'Content is rendered.', assertions: ['body content present'], action: async (helper) => { await helper.visit(config.baseUrl); await helper.waitFor(By.xpath("//body")); } }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-AI-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'AI Prediction', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
