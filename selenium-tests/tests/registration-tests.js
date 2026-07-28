const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Registration Module', function () {
  this.timeout(180000);
  const scenarios = [
    {
      name: 'Open Registration Form',
      description: 'Open the registration page and verify form controls are displayed.',
      expectedResult: 'The registration page loads and displays required fields.',
      assertions: ['Create Account header'],
      action: async (helper) => {
        await helper.visit(config.registerUrl);
        await helper.waitFor(By.xpath("//h2[contains(.,'Create Account')]"));
      }
    },
    {
      name: 'Registration Form Validation',
      description: 'Submit the registration form without data to verify validation appears.',
      expectedResult: 'Validation errors are displayed for blank fields.',
      assertions: ['validation message appears'],
      action: async (helper) => {
        await helper.visit(config.registerUrl);
        await helper.click(By.xpath("//button[normalize-space()='Create Account']"));
        await helper.waitFor(By.xpath("//div[contains(.,'Please select your role') or contains(.,'Please fill in all required fields')]"));
      }
    },
    {
      name: 'Password Mismatch',
      description: 'Enter mismatched passwords and ensure validation blocks registration.',
      expectedResult: 'The form rejects mismatching passwords.',
      assertions: ['password mismatch error'],
      action: async (helper) => {
        await helper.visit(config.registerUrl);
        await helper.click(By.xpath("//button[.//span[normalize-space()='Donor']]"));
        await helper.type(By.xpath("//input[@placeholder='e.g. Rahul Sharma']"), 'QA User');
        await helper.type(By.xpath("//input[@placeholder='name@example.com']"), 'qa@example.com');
        await helper.type(By.xpath("//input[@placeholder='Minimum 6 characters']"), 'Password123!');
        await helper.type(By.xpath("//input[@placeholder='Re-enter your password']"), 'Password456!');
        await helper.click(By.xpath("//button[normalize-space()='Create Account']"));
        await helper.waitFor(By.xpath("//div[contains(.,'Passwords do not match')]"));
      }
    }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-REG-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({ driver: global.driver, helper: global.helper, moduleName: 'Registration', scenarioName: scenario.name, description: scenario.description, expectedResult: scenario.expectedResult, assertions: scenario.assertions, action: scenario.action });
    });
  });
});
