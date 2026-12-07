const fs = require('fs');
const content = fs.readFileSync('app/ip/admissions/[id]/components/StandardFormsWorkspaceTab.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes("case 'RH/006':")) console.log('RH/006 at line:', i+1);
  if (l.includes("case 'RH/007':")) console.log('RH/007 at line:', i+1);
  if (l.includes("case 'RH/012':")) console.log('RH/012 at line:', i+1);
});

