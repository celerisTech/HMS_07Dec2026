const fs = require('fs');
const inv = fs.readFileSync('app/components/op/InvestigationInlineView.tsx', 'utf8');
const lines = inv.split('\n');
console.log('--- Lines 1-40 ---');
console.log(lines.slice(0, 40).join('\n'));
console.log('--- Lines 480-520 ---');
console.log(lines.slice(480, 520).join('\n'));

