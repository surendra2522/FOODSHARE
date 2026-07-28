/**
 * Report Generator Utility for FoodShare AI
 * Generates CSV and PDF exports for Donation History, Monthly Reports, NGO Telemetry, and Admin Diagnostics.
 */

// ─── CSV EXPORTER ─────────────────────────────────────────────────────────────
export const exportToCSV = (filename, data, headers) => {
  if (!data || !data.length) {
    alert('No data available to export.');
    return;
  }

  // Create header row
  const headerKeys = Object.keys(headers);
  const headerLabels = Object.values(headers);
  
  let csvContent = '\uFEFF'; // UTF-8 BOM for Excel compatibility
  csvContent += headerLabels.map(label => `"${String(label).replace(/"/g, '""')}"`).join(',') + '\r\n';

  // Create data rows
  data.forEach(row => {
    const rowValues = headerKeys.map(key => {
      let val = row[key];
      if (val === null || val === undefined) val = '';
      if (typeof val === 'object') val = JSON.stringify(val);
      return `"${String(val).replace(/"/g, '""')}"`;
    });
    csvContent += rowValues.join(',') + '\r\n';
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// ─── PDF EXPORTER (Printable Professional Document) ───────────────────────────
export const exportToPDF = ({ title, subtitle, summaryStats = [], columns = [], rows = [] }) => {
  const printWindow = window.open('', '_blank', 'width=900,height=750');
  if (!printWindow) {
    alert('Please allow popups to generate PDF reports.');
    return;
  }

  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title} - FoodShare AI Report</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap');
          body {
            font-family: 'Inter', sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 30px;
            background-color: #fff;
            -webkit-print-color-adjust: exact;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-b: 2px solid #10b981;
            padding-bottom: 20px;
            margin-bottom: 25px;
          }
          .logo {
            font-size: 24px;
            font-weight: 800;
            color: #0f172a;
          }
          .logo span {
            color: #10b981;
          }
          .tagline {
            font-size: 10px;
            font-weight: 700;
            color: #94a3b8;
            letter-spacing: 1px;
            text-transform: uppercase;
            margin-top: 2px;
          }
          .report-meta {
            text-align: right;
            font-size: 11px;
            color: #64748b;
          }
          .title-section {
            margin-bottom: 25px;
          }
          .title {
            font-size: 22px;
            font-weight: 800;
            color: #0f172a;
            margin: 0 0 5px 0;
          }
          .subtitle {
            font-size: 13px;
            color: #64748b;
            margin: 0;
          }
          .stats-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 15px;
            margin-bottom: 30px;
          }
          .stat-card {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            padding: 14px;
            text-align: center;
          }
          .stat-label {
            font-size: 10px;
            font-weight: 700;
            color: #64748b;
            text-transform: uppercase;
            margin-bottom: 4px;
          }
          .stat-value {
            font-size: 20px;
            font-weight: 800;
            color: #059669;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 12px;
            margin-top: 15px;
          }
          th {
            background-color: #059669;
            color: #ffffff;
            font-weight: 700;
            text-transform: uppercase;
            font-size: 10px;
            padding: 10px 12px;
            text-align: left;
          }
          td {
            padding: 10px 12px;
            border-bottom: 1px solid #e2e8f0;
            color: #334155;
          }
          tr:nth-child(even) {
            background-color: #f8fafc;
          }
          .status-badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 6px;
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
          }
          .status-completed { background-color: #d1fae5; color: #047857; }
          .status-pending { background-color: #fef3c7; color: #b45309; }
          .status-claimed { background-color: #dbeafe; color: #1d4ed8; }
          .footer {
            margin-top: 40px;
            border-top: 1px solid #e2e8f0;
            padding-top: 15px;
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            color: #94a3b8;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="logo">FoodShare <span>AI</span></div>
            <div class="tagline">Smart Food Redistribution Telemetry</div>
          </div>
          <div class="report-meta">
            <div>Generated on: <strong>${currentDate}</strong></div>
            <div>Status: <strong>Verified Production Data</strong></div>
          </div>
        </div>

        <div class="title-section">
          <h1 class="title">${title}</h1>
          <p class="subtitle">${subtitle}</p>
        </div>

        ${summaryStats.length > 0 ? `
          <div class="stats-grid">
            ${summaryStats.map(stat => `
              <div class="stat-card">
                <div class="stat-label">${stat.label}</div>
                <div class="stat-value">${stat.value}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <table>
          <thead>
            <tr>
              ${columns.map(col => `<th>${col.header}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows.map(row => `
              <tr>
                ${columns.map(col => {
                  let val = row[col.key] || '-';
                  if (col.key === 'status') {
                    const statusClass = String(val).toLowerCase() === 'completed' ? 'status-completed' : (String(val).toLowerCase().includes('pending') ? 'status-pending' : 'status-claimed');
                    return `<td><span class="status-badge ${statusClass}">${val}</span></td>`;
                  }
                  return `<td>${val}</td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="footer">
          <div>Confidential &bull; FoodShare AI Platform Administrative Report</div>
          <div>Page 1 of 1</div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          };
        </script>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
};
