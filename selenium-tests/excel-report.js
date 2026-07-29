const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const config = require('./config');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function writeExcelReport(results, outputFile = config.reportFile) {
  ensureDir(path.dirname(outputFile));
  ensureDir(config.screenshotDir);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'FoodShareAI QA Team';
  workbook.lastModifiedBy = 'Selenium Runner';
  workbook.created = new Date();
  workbook.modified = new Date();

  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Metric', key: 'metric', width: 28 },
    { header: 'Value', key: 'value', width: 24 }
  ];
  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  const skipped = results.filter(r => r.status === 'SKIP').length;
  const total = results.length;
  const passPercentage = total ? ((passed / total) * 100).toFixed(2) : '0.00';
  const duration = results.reduce((sum, item) => sum + parseInt(item.executionTime, 10) || 0, 0);
  const rows = [
    ['Total Test Cases', total],
    ['Passed', passed],
    ['Failed', failed],
    ['Skipped', skipped],
    ['Execution Time (ms)', duration],
    ['Browser', config.browser],
    ['Date', new Date().toISOString()],
    ['Pass Percentage', `${passPercentage}%`]
  ];
  summarySheet.addRows(rows.map(([metric, value]) => ({ metric, value })));
  summarySheet.getRow(1).font = { bold: true };
  summarySheet.getColumn('metric').alignment = { vertical: 'middle', horizontal: 'left' };
  summarySheet.getColumn('value').alignment = { vertical: 'middle', horizontal: 'left' };
  summarySheet.views = [{ state: 'frozen', ySplit: 1 }];

  const detailsSheet = workbook.addWorksheet('Test Details');
  detailsSheet.columns = [
    { header: 'Test ID', key: 'tcId', width: 18 },
    { header: 'Module', key: 'module', width: 18 },
    { header: 'Scenario', key: 'scenario', width: 42 },
    { header: 'Browser', key: 'browser', width: 12 },
    { header: 'Expected Result', key: 'expectedResult', width: 34 },
    { header: 'Actual Result', key: 'actualResult', width: 34 },
    { header: 'Execution Time', key: 'executionTime', width: 16 },
    { header: 'Status', key: 'status', width: 10 },
    { header: 'Remarks', key: 'remarks', width: 30 }
  ];
  detailsSheet.addRows(results.map(item => ({ ...item })));
  detailsSheet.autoFilter = { from: 'A1', to: 'I1' };
  detailsSheet.views = [{ state: 'frozen', ySplit: 1 }];
  detailsSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  detailsSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  detailsSheet.columns.forEach(col => {
    col.alignment = { vertical: 'top', wrapText: true };
  });
  detailsSheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const status = row.getCell('H').value;
    if (status === 'PASS') {
      row.eachCell(cell => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } }; });
    } else if (status === 'FAIL') {
      row.eachCell(cell => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFECACA' } }; });
    } else {
      row.eachCell(cell => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }; });
    }
  });

  const failedSheet = workbook.addWorksheet('Failed Tests');
  failedSheet.columns = detailsSheet.columns;
  failedSheet.addRows(results.filter(r => r.status === 'FAIL').map(item => ({ ...item })));
  failedSheet.autoFilter = { from: 'A1', to: 'I1' };
  failedSheet.views = [{ state: 'frozen', ySplit: 1 }];
  failedSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  failedSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7F1D1D' } };

  const screenshotSheet = workbook.addWorksheet('Screenshots');
  screenshotSheet.columns = [
    { header: 'Test ID', key: 'tcId', width: 20 },
    { header: 'Scenario', key: 'scenario', width: 38 },
    { header: 'Screenshot Path', key: 'screenshotPath', width: 60 },
    { header: 'Status', key: 'status', width: 12 }
  ];
  screenshotSheet.addRows(results.filter(r => r.screenshotPath).map(item => ({
    tcId: item.tcId,
    scenario: item.scenario,
    screenshotPath: item.screenshotPath,
    status: item.status
  })));
  screenshotSheet.autoFilter = { from: 'A1', to: 'D1' };
  screenshotSheet.views = [{ state: 'frozen', ySplit: 1 }];
  screenshotSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  screenshotSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };

  await workbook.xlsx.writeFile(outputFile);
  console.log(`📊 Excel report generated: ${outputFile}`);

  const secondaryFile = path.join(path.dirname(outputFile), 'Selenium_E2E_Login_QA_Test_Report.xlsx');
  if (path.resolve(outputFile) !== path.resolve(secondaryFile)) {
    await workbook.xlsx.writeFile(secondaryFile);
    console.log(`📊 Secondary Excel report generated: ${secondaryFile}`);
  }
}

module.exports = { writeExcelReport };
