const fs = require('fs');
const content = fs.readFileSync('lib/reports/form-generator.ts', 'utf8');
const m = content.indexOf('function generateDoctorInitialAssessmentBody');
console.log(content.slice(m + 2400, m + 3600));

