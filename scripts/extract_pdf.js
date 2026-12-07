const fs = require('fs');
const zlib = require('zlib');

const buf = fs.readFileSync('C:/Users/cspl-/.gemini/antigravity/brain/e38a9cab-19e0-4f8c-bba0-cf561596bf25/.user_uploaded/media_1794027218327_b4f596e2.pdf');

// Find all stream ... endstream
const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
let match;
let allText = '';
let streamCount = 0;

while ((match = streamRegex.exec(buf.toString('binary'))) !== null) {
  streamCount++;
  const streamData = Buffer.from(match[1], 'binary');
  try {
    const decompressed = zlib.inflateSync(streamData);
    const text = decompressed.toString('utf8');
    // Look for text in Tj or TJ operators
    const tjMatches = text.match(/\((.*?)\)\s*Tj/g) || [];
    const tjArrMatches = text.match(/\[(.*?)\]\s*TJ/g) || [];
    
    for (const m of tjMatches) {
      allText += m.replace(/^\(/, '').replace(/\)\s*Tj$/, '') + ' ';
    }
    for (const m of tjArrMatches) {
      const parts = m.match(/\((.*?)\)/g) || [];
      for (const p of parts) {
        allText += p.slice(1, -1) + ' ';
      }
    }
    allText += '\n---STREAM---\n';
  } catch (e) {
    // Not zlib compressed or image data
  }
}

console.log('Total streams found:', streamCount);
console.log('Total extracted text length:', allText.length);
fs.writeFileSync('extracted_pdf_text.txt', allText);
const rhMatches = [...new Set(allText.match(/RH\s*\/\s*\d{3}[A-Za-z]?/g))];
console.log('Extracted RH codes:', rhMatches);

