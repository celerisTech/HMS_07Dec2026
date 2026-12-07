const fs = require('fs');
const content = fs.readFileSync('lib/reports/form-generator.ts', 'utf8');
const m = content.indexOf('function generateDrugChartMarBody');
console.log(content.slice(m, m + 1800));

