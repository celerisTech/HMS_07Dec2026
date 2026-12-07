const fs = require('fs');
const s = fs.readFileSync('app/components/op/InvestigationInlineView.tsx', 'utf8');
const lines = s.split('\n');
lines.forEach((l, i) => {
  if (l.includes('fetch(')) {
    console.log(`L${i+1}: ${l.trim()}`);
  }
});

