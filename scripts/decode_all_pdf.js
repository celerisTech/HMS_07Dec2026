const fs = require('fs');
const zlib = require('zlib');

const buf = fs.readFileSync('C:/Users/cspl-/.gemini/antigravity/brain/e38a9cab-19e0-4f8c-bba0-cf561596bf25/.user_uploaded/media_1794027218327_b4f596e2.pdf');

// Function to decode hex Tj with offset 29 (0x1D)
function decodeHex(hexStr) {
  let s = '';
  for (let i = 0; i < hexStr.length; i += 4) {
    const val = parseInt(hexStr.slice(i, i + 4), 16);
    if (val === 3) s += ' ';
    else if (val >= 4) {
      const charCode = val + 29;
      s += String.fromCharCode(charCode);
    }
  }
  return s;
}

// Find all text streams
const streamMarker = Buffer.from('stream');
let idx = 0;
let pageNum = 0;
let results = [];

while (idx < buf.length) {
  const streamPos = buf.indexOf(streamMarker, idx);
  if (streamPos === -1) break;

  let start = streamPos + 6;
  while (buf[start] === 10 || buf[start] === 13) start++;
  const endPos = buf.indexOf(Buffer.from('endstream'), start);
  if (endPos === -1) break;
  let end = endPos;
  while (buf[end-1] === 10 || buf[end-1] === 13) end--;

  try {
    const uncomp = zlib.inflateSync(buf.subarray(start, end));
    const str = uncomp.toString('latin1');
    if (str.includes('BT') && str.includes('ET')) {
      pageNum++;
      let pageText = '';
      const tjMatches = str.matchAll(/<([0-9a-fA-F]+)>\s*Tj/g);
      for (const m of tjMatches) {
        pageText += decodeHex(m[1]) + ' ';
      }
      results.push({ pageNum, text: pageText.trim() });
    }
  } catch(e) {}

  idx = endPos + 9;
}

console.log('Total pages decoded:', results.length);
fs.writeFileSync('decoded_pdf_pages.json', JSON.stringify(results, null, 2));

// Print summary of each page
results.forEach(r => {
  const codeMatch = r.text.match(/RH\s*\/\s*\d{3}[A-Za-z]?/);
  const code = codeMatch ? codeMatch[0] : 'NO_CODE';
  const first100 = r.text.slice(0, 100).replace(/\s+/g, ' ');
  console.log(`Pg ${r.pageNum.toString().padStart(3)} | ${code.padEnd(8)} | ${first100}`);
});

