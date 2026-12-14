/**
 * Utility to calculate the comprehensive overall bill for an OP Visit
 * Aggregates all invoices, payment requests, diagnostic orders, pharmacy/medications, and OP billing items.
 */

export interface OverallBillItem {
  id: string;
  category: 'REGISTRATION' | 'CONSULTATION' | 'DIAGNOSTIC' | 'PHARMACY' | 'PROCEDURE' | 'OTHER';
  categoryLabel: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  status: 'PAID' | 'PENDING' | 'CANCELLED';
  refNumber?: string;
  paymentMode?: string;
  date?: string;
}

export interface OverallBillSummary {
  items: OverallBillItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  netTotal: number;
  paidAmount: number;
  pendingAmount: number;
  refundPendingAmount?: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'PENDING';
  invoiceNumbers: string[];
  primaryInvoiceNumber: string;
  receiptNumbers: string[];
  paymentModes: string[];
}

export function computeOverallBill(visit: any): OverallBillSummary {
  if (!visit) {
    return {
      items: [],
      subtotal: 0,
      discountAmount: 0,
      taxAmount: 0,
      netTotal: 0,
      paidAmount: 0,
      pendingAmount: 0,
      paymentStatus: 'PENDING',
      invoiceNumbers: [],
      primaryInvoiceNumber: 'INV-PENDING',
      receiptNumbers: [],
      paymentModes: [],
    };
  }

  const items: OverallBillItem[] = [];
  const invoiceNumbersSet = new Set<string>();
  const receiptNumbersSet = new Set<string>();
  const paymentModesSet = new Set<string>();
  const billedItemKeys = new Set<string>();

  let hasConsultationItem = false;
  let totalDiscount = 0;
  let refundPendingAmount = 0;

  const paymentRequests: any[] = Array.isArray(visit.paymentRequests) ? visit.paymentRequests : [];
  const bills: any[] = Array.isArray(visit.bills) ? visit.bills : [];
  const diagnosticOrders: any[] = Array.isArray(visit.diagnosticOrders) ? visit.diagnosticOrders : [];
  const billingItems: any[] = Array.isArray(visit.billingItems) ? visit.billingItems : [];

  // 1. Process Actual Bills (Direct Source of Truth for billed charges)
  bills.forEach((b) => {
    if (b.billNumber) invoiceNumbersSet.add(b.billNumber);
    if (b.paymentMode) paymentModesSet.add(b.paymentMode);
    if (b.discountAmount) totalDiscount += Number(b.discountAmount || 0);

    const isPaid = (b.paymentStatus || '').toUpperCase() === 'PAID';
    const bType = (b.billType || '').toUpperCase();

    if (Array.isArray(b.items) && b.items.length > 0) {
      b.items.forEach((item: any) => {
        const desc = (item.description || '').trim();
        const descLower = desc.toLowerCase();
        const isConsult = descLower.includes('consultation');
        const isReg = descLower.includes('registration');

        if (isConsult) hasConsultationItem = true;

        const key = `${descLower}_${Number(item.amount || item.unitPrice || 0)}`;
        billedItemKeys.add(key);
        billedItemKeys.add(descLower);

        items.push({
          id: item.id || `bill-item-${items.length}`,
          category: isConsult ? 'CONSULTATION' : isReg ? 'REGISTRATION' : 'DIAGNOSTIC',
          categoryLabel: isConsult ? 'Doctor Consultation' : isReg ? 'Registration Fee' : 'Diagnostic Investigation',
          description: desc,
          quantity: Number(item.quantity || 1),
          unitPrice: Number(item.unitPrice || item.amount || 0),
          amount: Number(item.amount || (Number(item.quantity || 1) * Number(item.unitPrice || 0))),
          status: isPaid ? 'PAID' : 'PENDING',
          refNumber: b.billNumber,
          paymentMode: b.paymentMode,
          date: b.billDate || b.createdAt,
        });
      });
    } else {
      const net = Number(b.netAmount || b.totalAmount || 0);
      const isConsult = bType === 'OP' && !hasConsultationItem;
      if (isConsult) hasConsultationItem = true;

      items.push({
        id: b.id || `bill-${items.length}`,
        category: isConsult ? 'CONSULTATION' : 'DIAGNOSTIC',
        categoryLabel: isConsult ? 'Doctor Consultation' : 'OP Services',
        description: isConsult ? `OP Consultation Fee` : `OP Service - ${b.billNumber}`,
        quantity: 1,
        unitPrice: net,
        amount: net,
        status: isPaid ? 'PAID' : 'PENDING',
        refNumber: b.billNumber,
        paymentMode: b.paymentMode,
        date: b.billDate || b.createdAt,
      });
    }
  });

  // 2. Process Diagnostic Orders (Doctor prescribed tests)
  // Check for any unbilled active tests, and strictly IGNORE cancelled tests
  diagnosticOrders.forEach((order: any) => {
    if (Array.isArray(order.items)) {
      order.items.forEach((dItem: any) => {
        const name = (dItem.bodyPart || dItem.scanType || '').trim();
        const nameLower = name.toLowerCase();
        const cost = Number(dItem.cost || 0);
        const itemStatus = (dItem.status || '').toUpperCase();

        // If patient cancelled/declined this test during billing: DO NOT charge or list as pending!
        if (itemStatus === 'CANCELLED') {
          return;
        }

        // If already billed in Bills: skip to avoid duplicate
        const key = `${nameLower}_${cost}`;
        if (billedItemKeys.has(key) || billedItemKeys.has(nameLower)) {
          return;
        }

        // If order or item is BILLED:
        if (itemStatus === 'BILLED' || order.status === 'BILLED' || order.status === 'COMPLETED') {
          items.push({
            id: dItem.id || `diag-${items.length}`,
            category: 'DIAGNOSTIC',
            categoryLabel: 'Diagnostic Investigation',
            description: name,
            quantity: 1,
            unitPrice: cost,
            amount: cost,
            status: 'PAID',
            refNumber: order.notes || 'Billed',
            date: dItem.createdAt || order.createdAt,
          });
          billedItemKeys.add(nameLower);
        } else if (itemStatus === 'PENDING' || itemStatus === 'PENDING_PAYMENT' || order.status === 'PENDING' || order.status === 'PENDING_PAYMENT') {
          // Genuinely pending test waiting for cashier payment
          items.push({
            id: dItem.id || `diag-${items.length}`,
            category: 'DIAGNOSTIC',
            categoryLabel: 'Diagnostic Investigation',
            description: name,
            quantity: 1,
            unitPrice: cost,
            amount: cost,
            status: 'PENDING',
            refNumber: order.id,
            date: dItem.createdAt || order.createdAt,
          });
          billedItemKeys.add(nameLower);
        }
      });
    }
  });

  // 3. Process Payment Requests (Only for consultation or categories not already covered by bills/orders)
  paymentRequests.forEach((pr: any) => {
    const pType = (pr.requestType || '').toUpperCase();
    const isPaid = (pr.status || '').toUpperCase() === 'PAID';
    const amount = Number(pr.amount || 0);

    if (pr.invoiceNumber) invoiceNumbersSet.add(pr.invoiceNumber);
    if (pr.requestNumber) receiptNumbersSet.add(pr.requestNumber);
    if (pr.paymentMode) paymentModesSet.add(pr.paymentMode);

    if (pType === 'CONSULTATION' || pType === 'REGISTRATION') {
      if (!hasConsultationItem) {
        hasConsultationItem = true;
        items.push({
          id: pr.id || `pr-consult-${items.length}`,
          category: pType === 'REGISTRATION' ? 'REGISTRATION' : 'CONSULTATION',
          categoryLabel: pType === 'REGISTRATION' ? 'Registration Fee' : 'Doctor Consultation',
          description: pr.notes || `Consultation Fee - Dr. ${visit.doctor?.firstName || ''} ${visit.doctor?.lastName || ''}`,
          quantity: 1,
          unitPrice: amount,
          amount: amount,
          status: isPaid ? 'PAID' : 'PENDING',
          refNumber: pr.invoiceNumber || pr.requestNumber,
          paymentMode: pr.paymentMode,
          date: pr.confirmedAt || pr.createdAt,
        });
      }
    } else if (pType === 'DOCTOR_CHANGE_EXTRA') {
      if (!isPaid && (pr.status || '').toUpperCase() === 'PENDING') {
        items.push({
          id: pr.id || `pr-doc-extra-${items.length}`,
          category: 'CONSULTATION',
          categoryLabel: 'Doctor Change Balance',
          description: pr.notes || `Doctor Change Balance - ${pr.doctorName || 'Doctor'}`,
          quantity: 1,
          unitPrice: amount,
          amount: amount,
          status: 'PENDING',
          refNumber: pr.requestNumber,
          paymentMode: pr.paymentMode,
          date: pr.createdAt,
        });
      }
    } else if (pType === 'DOCTOR_CHANGE_REFUND') {
      if (!isPaid && (pr.status || '').toUpperCase() === 'PENDING') {
        refundPendingAmount += amount;
      }
    } else if (pType === 'DIAGNOSTIC') {
      // Diagnostic tests are already handled by bills and diagnosticOrders!
      // Do not add superseded diagnostic payment requests.
    } else if (pType === 'MEDICATION' || pType === 'PHARMACY') {
      items.push({
        id: pr.id || `pr-pharm-${items.length}`,
        category: 'PHARMACY',
        categoryLabel: 'Pharmacy Medications',
        description: pr.notes || 'Prescription Pharmacy Drugs & Supplies',
        quantity: 1,
        unitPrice: amount,
        amount: amount,
        status: isPaid ? 'PAID' : 'PENDING',
        refNumber: pr.invoiceNumber || pr.requestNumber,
        paymentMode: pr.paymentMode,
        date: pr.confirmedAt || pr.createdAt,
      });
    }
  });

  // 4. Custom billing items
  billingItems.forEach((bi: any) => {
    const amt = Number(bi.amount || 0);
    items.push({
      id: bi.id || `bi-${items.length}`,
      category: 'PROCEDURE',
      categoryLabel: 'Procedure / Nursing',
      description: bi.description || 'Clinical Service',
      quantity: 1,
      unitPrice: amt,
      amount: amt,
      status: 'PAID',
      paymentMode: bi.paymentMode,
      date: bi.createdAt,
    });
  });

  // 5. Fallback Consultation
  if (!hasConsultationItem && items.length === 0) {
    const fee = Number(visit.doctor?.consultationFee || 500);
    items.push({
      id: `default-consult-${visit.id}`,
      category: 'CONSULTATION',
      categoryLabel: 'Doctor Consultation',
      description: `Consultation Fee - Dr. ${visit.doctor?.firstName || ''} ${visit.doctor?.lastName || ''}`,
      quantity: 1,
      unitPrice: fee,
      amount: fee,
      status: 'PAID',
      paymentMode: 'Cash',
      date: visit.visitDate || visit.createdAt,
    });
  }

  let subtotal = 0;
  let paidAmount = 0;
  let pendingAmount = 0;

  items.forEach((it) => {
    subtotal += it.amount;
    if (it.status === 'PAID') {
      paidAmount += it.amount;
    } else {
      pendingAmount += it.amount;
    }
  });

  const netTotal = Math.max(0, subtotal - totalDiscount);
  let paymentStatus: 'PAID' | 'PARTIAL' | 'PENDING' = 'PENDING';
  if (pendingAmount === 0 && subtotal > 0) {
    paymentStatus = 'PAID';
  } else if (paidAmount > 0) {
    paymentStatus = 'PARTIAL';
  }

  const invoiceNumbers = Array.from(invoiceNumbersSet);
  const receiptNumbers = Array.from(receiptNumbersSet);
  const paymentModes = Array.from(paymentModesSet);

  const primaryInvoiceNumber =
    invoiceNumbers[0] ||
    receiptNumbers[0] ||
    `INV-${visit.tokenNumber ? String(visit.tokenNumber).padStart(4, '0') : '0001'}`;

  return {
    items,
    subtotal,
    discountAmount: totalDiscount,
    taxAmount: 0,
    netTotal,
    paidAmount,
    pendingAmount,
    refundPendingAmount,
    paymentStatus,
    invoiceNumbers,
    primaryInvoiceNumber,
    receiptNumbers,
    paymentModes: paymentModes.length > 0 ? paymentModes : ['Cash'],
  };
}

/**
 * Converts a number to words in Indian Rupees format
 */
export function numberToIndianWords(num: number): string {
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  if (!num || num === 0) return 'Zero Rupees Only';

  const convertLessThanThousand = (n: number): string => {
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' + convertLessThanThousand(n % 100) : '');
  };

  const rounded = Math.floor(num);
  const crore = Math.floor(rounded / 10000000);
  const lakh = Math.floor((rounded % 10000000) / 100000);
  const thousand = Math.floor((rounded % 100000) / 1000);
  const remainder = Math.floor(rounded % 1000);

  let result = '';
  if (crore) result += convertLessThanThousand(crore) + ' Crore ';
  if (lakh) result += convertLessThanThousand(lakh) + ' Lakh ';
  if (thousand) result += convertLessThanThousand(thousand) + ' Thousand ';
  if (remainder) result += convertLessThanThousand(remainder);

  return (result.trim() || 'Zero') + ' Rupees Only';
}
