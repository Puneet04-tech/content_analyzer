// exportAnalysis.js
// Utility to export analysis result as JSON or CSV

export function exportAnalysisAsJSON(analysis, filename = 'analysis-result.json') {
  const dataStr = JSON.stringify(analysis, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAnalysisAsCSV(analysis, filename = 'analysis-result.csv') {
  // Simple CSV export for flat stats (customize as needed)
  if (!analysis) return;
  let csv = 'Key,Value\n';
  Object.entries(analysis).forEach(([key, value]) => {
    if (typeof value !== 'object') {
      csv += `${key},${value}\n`;
    }
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
