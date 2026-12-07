const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ts = require('typescript');

// TypeScript loader
require.extensions['.ts'] = function (module, filename) {
    let content = fs.readFileSync(filename, 'utf8');
    content = content.replace(/from\s+['"]@\/(.*?)['"]/g, (match, p1) => {
        const relPath = path.relative(path.dirname(filename), path.resolve(__dirname, '..', p1)).replace(/\\/g, '/');
        const prefix = relPath.startsWith('.') ? '' : './';
        return `from '${prefix}${relPath}'`;
    });
    const result = ts.transpileModule(content, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    module._compile(result.outputText, filename);
};

const { computeOverallBill, numberToIndianWords } = require('../lib/utils/overall-bill.ts');

console.log('--- Running Billing Unit Tests [H7] ---');

// Test 1: Empty or null visit
const emptyResult = computeOverallBill(null);
assert.strictEqual(emptyResult.subtotal, 0, 'Null visit subtotal must be 0');
assert.strictEqual(emptyResult.paymentStatus, 'PENDING', 'Null visit status must be PENDING');
assert.strictEqual(emptyResult.primaryInvoiceNumber, 'INV-PENDING');
console.log('  PASS: [1] Empty visit handles gracefully');

// Test 2: Visit with paid consultation bill
const visitWithPaidConsult = {
    bills: [
        {
            billNumber: 'INV-20261124-001',
            billType: 'OP',
            paymentStatus: 'PAID',
            paymentMode: 'CASH',
            netAmount: 500,
            discountAmount: 0,
            items: [
                {
                    id: 'item-1',
                    description: 'Doctor Consultation Fee',
                    quantity: 1,
                    unitPrice: 500,
                    amount: 500,
                },
            ],
        },
    ],
};
const billResult = computeOverallBill(visitWithPaidConsult);
assert.strictEqual(billResult.subtotal, 500, 'Subtotal should be 500');
assert.strictEqual(billResult.netTotal, 500, 'Net total should be 500');
assert.strictEqual(billResult.paidAmount, 500, 'Paid amount should be 500');
assert.strictEqual(billResult.pendingAmount, 0, 'Pending amount should be 0');
assert.strictEqual(billResult.paymentStatus, 'PAID', 'Status should be PAID');
assert.strictEqual(billResult.primaryInvoiceNumber, 'INV-20261124-001');
console.log('  PASS: [2] Paid consultation bill calculates correctly');

// Test 3: Visit with pending diagnostic tests and cancelled tests
const visitWithDiagnostics = {
    bills: [],
    diagnosticOrders: [
        {
            items: [
                {
                    bodyPart: 'Chest X-Ray',
                    cost: 800,
                    status: 'PENDING',
                },
                {
                    bodyPart: 'Blood Routine (CBC)',
                    cost: 400,
                    status: 'CANCELLED', // Patient declined, must not be charged!
                },
            ],
        },
    ],
};
const diagResult = computeOverallBill(visitWithDiagnostics);
assert.strictEqual(diagResult.subtotal, 800, 'Subtotal should only include active tests (800)');
assert.strictEqual(diagResult.netTotal, 800, 'Net total should be 800');
assert.strictEqual(diagResult.paidAmount, 0, 'Paid amount should be 0');
assert.strictEqual(diagResult.pendingAmount, 800, 'Pending amount should be 800');
assert.strictEqual(diagResult.paymentStatus, 'PENDING', 'Status should be PENDING');
assert.strictEqual(diagResult.items.length, 1, 'Should only contain 1 item (cancelled test ignored)');
console.log('  PASS: [3] Active diagnostic tests billed and cancelled tests strictly excluded');

// Test 4: Indian currency number to words conversion
assert.strictEqual(numberToIndianWords(0), 'Zero Rupees Only');
assert.strictEqual(numberToIndianWords(500), 'Five Hundred Rupees Only');
assert.strictEqual(numberToIndianWords(1550), 'One Thousand Five Hundred and Fifty Rupees Only');
assert.strictEqual(numberToIndianWords(100000), 'One Lakh Rupees Only');
console.log('  PASS: [4] Indian currency words formatting verified');

console.log('Billing Unit Tests: ALL 4 PASSED\n');
