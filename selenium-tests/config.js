const path = require('path');

module.exports = {
  baseUrl: process.env.BASE_URL || 'http://127.0.0.1:5173',
  loginUrl: process.env.LOGIN_URL || 'http://127.0.0.1:5173/login',
  registerUrl: process.env.REGISTER_URL || 'http://127.0.0.1:5173/register',
  forgotUrl: process.env.FORGOT_URL || 'http://127.0.0.1:5173/forgot-password',
  adminLoginUrl: process.env.ADMIN_LOGIN_URL || 'http://127.0.0.1:5173/admin/login',
  dashboardUrl: process.env.DASHBOARD_URL || 'http://127.0.0.1:5173/dashboard',
  ngoDashboardUrl: process.env.NGO_DASHBOARD_URL || 'http://127.0.0.1:5173/ngo-dashboard',
  adminDashboardUrl: process.env.ADMIN_DASHBOARD_URL || 'http://127.0.0.1:5173/admin/dashboard',
  analyticsUrl: process.env.ANALYTICS_URL || 'http://127.0.0.1:5173/analytics',
  profileUrl: process.env.PROFILE_URL || 'http://127.0.0.1:5173/profile',
  timeout: parseInt(process.env.TEST_TIMEOUT, 10) || 10000,
  browser: process.env.BROWSER || 'chrome',
  headless: process.env.HEADLESS !== 'false',
  screenshotDir: path.join(__dirname, 'screenshots'),
  reportDir: path.join(__dirname, 'reports'),
  reportFile: path.join(__dirname, 'FoodShareAI_Selenium_Report.xlsx')
};
