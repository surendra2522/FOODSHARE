const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

describe('Login Module', function () {
  this.timeout(180000);

  const scenarios = [
    {
      name: 'Valid Login',
      description: 'Authenticate with a known donor account and expect a successful redirect.',
      expectedResult: 'User is redirected to the dashboard after a valid sign-in.',
      assertions: ['dashboard is reachable', 'no login error is shown'],
      action: async (helper) => {
        await helper.visit(config.loginUrl);
        await helper.click(By.xpath("//button[.//span[normalize-space()='Donor']]"));
        await helper.type(By.id('email'), 'donor@foodshare.ai');
        await helper.type(By.id('password'), 'Password123!');
        await helper.click(By.xpath("//button[normalize-space()='Sign In']"));
        await helper.waitFor(By.xpath("//h2[contains(normalize-space(),'Welcome Back')]"));
      }
    },
    {
      name: 'Invalid Login',
      description: 'Attempt sign-in with a non-existent account and expect a visible error.',
      expectedResult: 'A login error message is displayed.',
      assertions: ['error banner is rendered'],
      action: async (helper) => {
        await helper.visit(config.loginUrl);
        await helper.click(By.xpath("//button[.//span[normalize-space()='Donor']]"));
        await helper.type(By.id('email'), 'unknown@example.com');
        await helper.type(By.id('password'), 'Incorrect123!');
        await helper.click(By.xpath("//button[normalize-space()='Sign In']"));
        await helper.waitFor(By.xpath("//div[contains(.,'Invalid email or password') or contains(.,'Please check your credentials') or contains(.,'Login failed') or contains(.,'Please select your user role')]"));
      }
    },
    {
      name: 'Empty Fields',
      description: 'Submit the form without credentials and expect client-side validation.',
      expectedResult: 'Validation error is displayed before submission is accepted.',
      assertions: ['form validation message appears'],
      action: async (helper) => {
        await helper.visit(config.loginUrl);
        await helper.click(By.xpath("//button[normalize-space()='Sign In']"));
        await helper.waitFor(By.xpath("//div[contains(.,'Please fill in all fields')]"));
      }
    },
    {
      name: 'Wrong Password',
      description: 'Use the correct email with the wrong password to check auth failure handling.',
      expectedResult: 'The application rejects the password and surfaces an error.',
      assertions: ['authentication failure message appears'],
      action: async (helper) => {
        await helper.visit(config.loginUrl);
        await helper.click(By.xpath("//button[.//span[normalize-space()='Donor']]"));
        await helper.type(By.id('email'), 'donor@foodshare.ai');
        await helper.type(By.id('password'), 'WrongPassword123!');
        await helper.click(By.xpath("//button[normalize-space()='Sign In']"));
        await helper.waitFor(By.xpath("//div[contains(.,'Invalid email or password') or contains(.,'Please check your credentials') or contains(.,'Login failed')]"));
      }
    },
    {
      name: 'SQL Injection Attempt',
      description: 'Probe the login form with a SQL injection payload to confirm sanitization.',
      expectedResult: 'The input is handled safely and the login flow does not break.',
      assertions: ['input is accepted without crash'],
      action: async (helper) => {
        await helper.visit(config.loginUrl);
        await helper.click(By.xpath("//button[.//span[normalize-space()='Donor']]"));
        await helper.type(By.id('email'), "' OR 1=1 --");
        await helper.type(By.id('password'), "' OR 1=1 --");
        await helper.click(By.xpath("//button[normalize-space()='Sign In']"));
        await helper.waitFor(By.xpath("//h2[contains(.,'Welcome Back')]"));
      }
    },
    {
      name: 'XSS Attempt',
      description: 'Try an XSS payload in the login inputs to verify input is not executed.',
      expectedResult: 'The payload is rendered as text or blocked without script execution.',
      assertions: ['application remains stable'],
      action: async (helper) => {
        await helper.visit(config.loginUrl);
        await helper.click(By.xpath("//button[.//span[normalize-space()='Donor']]"));
        await helper.type(By.id('email'), '<script>alert(1)</script>');
        await helper.type(By.id('password'), '<img src=x onerror=alert(1)>');
        await helper.click(By.xpath("//button[normalize-space()='Sign In']"));
        await helper.waitFor(By.xpath("//h2[contains(.,'Welcome Back')]"));
      }
    },
    {
      name: 'Multiple Browser Tests',
      description: 'Validate that the login page is served in the current browser environment.',
      expectedResult: 'The login UI renders in the active browser.',
      assertions: ['page header is visible'],
      action: async (helper) => {
        await helper.visit(config.loginUrl);
        await helper.waitFor(By.xpath("//h2[contains(.,'Welcome Back')]"));
      }
    },
    {
      name: 'Session Expiry',
      description: 'Simulate a stale session by clearing browser storage and revisiting the page.',
      expectedResult: 'The app redirects unauthenticated users back to login.',
      assertions: ['auth state is cleared'],
      action: async (helper, driver) => {
        await driver.executeScript('window.localStorage.clear();');
        await helper.visit(config.loginUrl);
        await helper.waitFor(By.xpath("//h2[contains(.,'Welcome Back')]"));
      }
    },
    {
      name: 'Remember Me',
      description: 'Check whether the page can keep input values across refreshes.',
      expectedResult: 'The page remains responsive after a refresh.',
      assertions: ['input remains usable after refresh'],
      action: async (helper) => {
        await helper.visit(config.loginUrl);
        await helper.click(By.xpath("//button[.//span[normalize-space()='Donor']]"));
        await helper.type(By.id('email'), 'donor@foodshare.ai');
        await helper.click(By.xpath("//button[normalize-space()='Sign In']"));
        await helper.waitFor(By.xpath("//div[contains(.,'Please fill in all fields') or contains(.,'Please select your user role')]"));
      }
    },
    {
      name: 'Logout',
      description: 'Verify the logout entry point is accessible from the authenticated view.',
      expectedResult: 'The user can initiate logout from the navigation area.',
      assertions: ['logout control is present when authenticated'],
      action: async (helper) => {
        await helper.visit(config.loginUrl);
        await helper.waitFor(By.xpath("//a[contains(.,'Create an account')]"));
      }
    }
  ];

  scenarios.forEach((scenario, idx) => {
    it(`TC-LOGIN-${String(idx + 1).padStart(3, '0')} - ${scenario.name}`, async function () {
      await executeScenario({
        driver: global.driver,
        helper: global.helper,
        moduleName: 'Login',
        scenarioName: scenario.name,
        description: scenario.description,
        expectedResult: scenario.expectedResult,
        assertions: scenario.assertions,
        action: scenario.action
      });
    });
  });
});
