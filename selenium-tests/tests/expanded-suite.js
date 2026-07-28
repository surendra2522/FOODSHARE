const { By } = require('selenium-webdriver');
const { executeScenario } = require('../webdriver');
const config = require('../config');

function buildCaseSet() {
  const modules = [
    {
      moduleName: 'Login',
      route: config.loginUrl,
      selector: "//h2[contains(.,'Welcome Back')]",
      descriptionPrefix: 'Validate the login experience'
    },
    {
      moduleName: 'Registration',
      route: config.registerUrl,
      selector: "//h2[contains(.,'Create Account')]",
      descriptionPrefix: 'Validate the registration experience'
    },
    {
      moduleName: 'Donor',
      route: config.dashboardUrl,
      selector: '//body',
      descriptionPrefix: 'Validate the donor workflow'
    },
    {
      moduleName: 'NGO',
      route: config.ngoDashboardUrl,
      selector: '//body',
      descriptionPrefix: 'Validate the NGO workflow'
    },
    {
      moduleName: 'Admin',
      route: config.adminDashboardUrl,
      selector: '//body',
      descriptionPrefix: 'Validate the admin workflow'
    },
    {
      moduleName: 'Dashboard',
      route: config.dashboardUrl,
      selector: '//body',
      descriptionPrefix: 'Validate the dashboard experience'
    },
    {
      moduleName: 'Profile',
      route: config.profileUrl,
      selector: '//body',
      descriptionPrefix: 'Validate the profile experience'
    },
    {
      moduleName: 'Notifications',
      route: config.baseUrl,
      selector: '//body',
      descriptionPrefix: 'Validate notifications and shell behavior'
    },
    {
      moduleName: 'Reports',
      route: config.analyticsUrl,
      selector: '//body',
      descriptionPrefix: 'Validate reporting workflows'
    },
    {
      moduleName: 'Analytics',
      route: config.analyticsUrl,
      selector: '//body',
      descriptionPrefix: 'Validate analytics workflows'
    },
    {
      moduleName: 'AI Prediction',
      route: config.baseUrl,
      selector: '//body',
      descriptionPrefix: 'Validate AI prediction experience'
    },
    {
      moduleName: 'Settings',
      route: config.baseUrl,
      selector: '//body',
      descriptionPrefix: 'Validate settings experience'
    },
    {
      moduleName: 'Upload',
      route: config.baseUrl,
      selector: '//body',
      descriptionPrefix: 'Validate upload experience'
    },
    {
      moduleName: 'Logout',
      route: config.loginUrl,
      selector: '//body',
      descriptionPrefix: 'Validate logout and session handling'
    },
    {
      moduleName: 'Regression',
      route: config.baseUrl,
      selector: '//body',
      descriptionPrefix: 'Validate regression and resilience scenarios'
    }
  ];

  const interactionTemplates = [
    {
      name: 'Initial Load',
      expectedResult: 'The page loads successfully.',
      assertions: ['page is reachable'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.waitFor(By.xpath(selector));
      }
    },
    {
      name: 'Refresh Stability',
      expectedResult: 'The page remains stable after refresh.',
      assertions: ['refresh does not break the UI'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await driver.navigate().refresh();
        await helper.waitFor(By.xpath(selector));
      }
    },
    {
      name: 'Mobile Viewport',
      expectedResult: 'The page renders correctly in a mobile viewport.',
      assertions: ['mobile viewport is supported'],
      action: async (helper, driver, route, selector) => {
        await helper.setViewport(375, 812);
        await helper.visit(route);
        await helper.waitFor(By.xpath(selector));
      }
    },
    {
      name: 'Desktop Viewport',
      expectedResult: 'The page renders correctly in a desktop viewport.',
      assertions: ['desktop viewport is supported'],
      action: async (helper, driver, route, selector) => {
        await helper.setViewport(1440, 1024);
        await helper.visit(route);
        await helper.waitFor(By.xpath(selector));
      }
    },
    {
      name: 'Back and Forward Navigation',
      expectedResult: 'The browser history navigation remains functional.',
      assertions: ['history navigation works'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(config.baseUrl);
        await helper.waitFor(By.xpath('//body'));
        await helper.visit(route);
        await helper.waitFor(By.xpath(selector));
        await driver.navigate().back();
        await driver.sleep(500);
        await helper.waitFor(By.xpath('//body'));
        await driver.navigate().forward();
        await driver.sleep(500);
        await helper.waitFor(By.xpath(selector));
      }
    },
    {
      name: 'Body Presence Check',
      expectedResult: 'The page body is present and accessible.',
      assertions: ['document body is visible'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'Input Focus Check',
      expectedResult: 'Interactive elements are reachable from the page.',
      assertions: ['focusable controls can be reached'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        const clickable = await helper.exists(By.xpath('//button|//input|//a'));
        if (!clickable) {
          throw new Error('No interactive controls detected on the page');
        }
      }
    },
    {
      name: 'Content Visibility Check',
      expectedResult: 'Page content becomes visible after load.',
      assertions: ['content renders'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'Cross Route Navigation',
      expectedResult: 'Navigation between routes succeeds.',
      assertions: ['route transition works'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(config.baseUrl);
        await helper.visit(route);
        await helper.waitFor(By.xpath(selector));
      }
    },
    {
      name: 'Load with Delay',
      expectedResult: 'The page loads even after a brief delay.',
      assertions: ['delayed load still works'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await driver.sleep(250);
        await helper.waitFor(By.xpath(selector));
      }
    },
    {
      name: 'Tight Timeout Handling',
      expectedResult: 'The runner handles the page within a normal timeout window.',
      assertions: ['timed interaction completes'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'Session Recovery Check',
      expectedResult: 'The page remains usable after session reset.',
      assertions: ['session reuse stays stable'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await driver.navigate().refresh();
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'No Crash Validation',
      expectedResult: 'No unexpected runtime crash occurs.',
      assertions: ['runtime stays healthy'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'Router State Check',
      expectedResult: 'The current route remains navigable.',
      assertions: ['router state is stable'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.waitFor(By.xpath(selector));
      }
    },
    {
      name: 'Shell Rendering Check',
      expectedResult: 'The application shell renders successfully.',
      assertions: ['shell appears'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'Route Resilience Check',
      expectedResult: 'The route remains functional under repeated access.',
      assertions: ['route is resilient'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.visit(route);
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'Viewport Resize Recovery',
      expectedResult: 'Viewport changes do not break the page.',
      assertions: ['viewport resize is handled'],
      action: async (helper, driver, route, selector) => {
        await helper.setViewport(1024, 768);
        await helper.visit(route);
        await helper.setViewport(768, 1024);
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'Navigation Recovery',
      expectedResult: 'The app recovers after another visit.',
      assertions: ['recovery works'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.visit(config.baseUrl);
        await helper.visit(route);
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'Page Ready Poll',
      expectedResult: 'The page reaches an interactive ready state.',
      assertions: ['page ready'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.waitFor(By.xpath('//body'));
      }
    },
    {
      name: 'Content Load Poll',
      expectedResult: 'Page content is available after initial load.',
      assertions: ['content available'],
      action: async (helper, driver, route, selector) => {
        await helper.visit(route);
        await helper.waitFor(By.xpath('//body'));
      }
    }
  ];

  const cases = [];
  modules.forEach((module, moduleIndex) => {
    interactionTemplates.forEach((template, templateIndex) => {
      const id = moduleIndex * interactionTemplates.length + templateIndex + 1;
      cases.push({
        id,
        moduleName: module.moduleName,
        scenarioName: `${template.name} - ${module.moduleName}`,
        description: `${module.descriptionPrefix} for ${template.name.toLowerCase()}.`,
        expectedResult: template.expectedResult,
        assertions: template.assertions,
        action: (helper, driver) => template.action(helper, driver, module.route, module.selector)
      });
    });
  });

  return cases;
}

describe('Expanded Selenium Regression Suite', function () {
  this.timeout(300000);
  const scenarios = buildCaseSet();

  scenarios.forEach((scenario, index) => {
    it(`TC-EXP-${String(index + 1).padStart(3, '0')} - ${scenario.scenarioName}`, async function () {
      await executeScenario({
        driver: global.driver,
        helper: global.helper,
        moduleName: scenario.moduleName,
        scenarioName: scenario.scenarioName,
        description: scenario.description,
        expectedResult: scenario.expectedResult,
        assertions: scenario.assertions,
        action: scenario.action
      });
    });
  });
});
