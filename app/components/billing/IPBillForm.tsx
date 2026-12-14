'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Plus, Trash2, Calculator, Printer } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';

interface BillItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

interface IPBillFormProps {
  admissionId: string;
}

export default function IPBillForm({ admissionId }: IPBillFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [admission, setAdmission] = useState<any>(null);
  const [existingBill, setExistingBill] = useState<any>(null);
  const [breakdown, setBreakdown] = useState<any>(null);
  const [items, setItems] = useState<BillItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountPercent, setDiscountPercent] = useState<number | undefined>(undefined);
  const [advancePaid, setAdvancePaid] = useState(0);
  const [paymentMode, setPaymentMode] = useState<string>('');
  const [surgeryPackage, setSurgeryPackage] = useState<any>(null);

  // Calculations
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
  const finalDiscount = discountPercent
    ? (subtotal * discountPercent) / 100
    : discountAmount;
  const amountAfterDiscount = subtotal - finalDiscount;
  const cgstAmount = (amountAfterDiscount * 9) / 100;
  const sgstAmount = (amountAfterDiscount * 9) / 100;
  const gstAmount = cgstAmount + sgstAmount;
  const totalAmount = amountAfterDiscount + gstAmount;
  const balanceAmount = totalAmount - advancePaid;

  // Fetch admission details and calculate charges
  useEffect(() => {
    fetchAdmissionDetails();
    calculateCharges();
    checkExistingBill();
  }, [admissionId]);

  const fetchAdmissionDetails = async () => {
    try {
      // This would need an API route for admission details
      // For now, we'll get it from the calculate endpoint
    } catch (error: any) {
      console.error('Error fetching admission:', error);
      toast.error('Failed to fetch admission details');
    }
  };

  const calculateCharges = async () => {
    setCalculating(true);
    try {
      const response = await fetch(`/api/billing/ip/${admissionId}/calculate`);
      const result = await response.json();

      if (result.success) {
        setBreakdown(result.data.breakdown);
        setAdmission(result.data.admission);
        if (result.data.surgeryPackage) {
          setSurgeryPackage(result.data.surgeryPackage);
        }

        // Convert breakdown to items - only show calculated charges
        const initialItems: BillItem[] = Object.values(result.data.breakdown)
          .filter((item: any) => item.amount > 0)
          .map((item: any) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            amount: item.amount,
          }));

        setItems(initialItems);
      } else {
        toast.error(result.error || 'Failed to calculate charges');
      }
    } catch (error: any) {
      console.error('Error calculating charges:', error);
      toast.error('Failed to calculate charges');
    } finally {
      setCalculating(false);
    }
  };

  const checkExistingBill = async () => {
    try {
      const response = await fetch(`/api/billing/ip/${admissionId}`);
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data) {
          setExistingBill(result.data);
          setItems(result.data.items.map((item: any) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
            amount: Number(item.amount),
          })));
          setDiscountAmount(Number(result.data.discountAmount));
          setDiscountPercent(result.data.discountPercent ? Number(result.data.discountPercent) : undefined);
          setAdvancePaid(Number(result.data.advancePaid || 0));
          setPaymentMode(result.data.paymentMode || '');
        }
      }
    } catch (error: any) {
      console.error('Error checking existing bill:', error);
    }
  };

  const updateItem = (index: number, field: keyof BillItem, value: any) => {
    const newItems = [...items];
    if (field === 'quantity' || field === 'unitPrice') {
      newItems[index][field] = Number(value) || 0;
      newItems[index].amount = newItems[index].quantity * newItems[index].unitPrice;
    } else if (field === 'description') {
      newItems[index].description = value;
    } else {
      newItems[index][field] = value;
    }
    setItems(newItems);
  };

  const addItem = () => {
    setItems([...items, { description: '', quantity: 1, unitPrice: 0, amount: 0 }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const handleDiscountChange = (type: 'amount' | 'percent', value: number) => {
    if (type === 'amount') {
      setDiscountAmount(value);
      setDiscountPercent(undefined);
    } else {
      setDiscountPercent(value);
      setDiscountAmount(0);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Validate items
      const validItems = items.filter(
        (item) => item.description.trim() && item.amount > 0
      );

      if (validItems.length === 0) {
        toast.error('Please add at least one bill item');
        setLoading(false);
        return;
      }

      const billData = {
        admissionId,
        items: validItems,
        discountAmount: finalDiscount,
        discountPercent: discountPercent,
        advancePaid: advancePaid,
        paymentMode: paymentMode || undefined,
      };

      const response = await fetch('/api/billing/ip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(billData),
      });

      const result = await response.json();

      if (result.success) {
        toast.success('Bill generated successfully');
        router.push(`/billing/bills/${result.data.id}`);
      } else {
        toast.error(result.error || 'Failed to generate bill');
      }
    } catch (error: any) {
      console.error('Error generating bill:', error);
      toast.error('Failed to generate bill');
    } finally {
      setLoading(false);
    }
  };

  if (calculating || !admission) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">Calculating charges...</div>
      </div>
    );
  }

  if (existingBill && existingBill.paymentStatus === 'paid') {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <p className="text-yellow-800">
            Bill already generated and paid for this admission. Bill Number: {existingBill.billNumber}
          </p>
        </div>
        <button
          onClick={() => router.push(`/billing/bills/${existingBill.id}`)}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          View Bill
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">IP Bill Generation</h1>

      {/* Patient & Admission Info */}
      <div className="bg-gray-50 rounded-lg p-4 mb-6">
        <h2 className="font-semibold mb-3">Patient & Admission Information</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-600">Room:</span>{' '}
            <span className="font-medium">{admission.roomNumber} - Bed {admission.bedNumber}</span>
          </div>
          <div>
            <span className="text-gray-600">Days:</span>{' '}
            <span className="font-medium">{admission.days} days</span>
          </div>
          <div>
            <span className="text-gray-600">Admission Date:</span>{' '}
            <span className="font-medium">
              {format(new Date(admission.admissionDate), 'dd MMM yyyy')}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Discharge Date:</span>{' '}
            <span className="font-medium">
              {admission.dischargeDate
                ? format(new Date(admission.dischargeDate), 'dd MMM yyyy')
                : 'Not discharged'}
            </span>
          </div>
        </div>
      </div>

      {/* Surgery Package Info Banner */}
      {surgeryPackage && (
        <div className="bg-rose-50 border border-rose-300 p-4 mb-6 rounded-none shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 rounded-none inline-block mb-1">
                Predefined Surgery Package Applied
              </span>
              <h3 className="font-bold text-slate-900 text-base">{surgeryPackage.packageName}</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Inclusions ({surgeryPackage.includedDays} days {surgeryPackage.includedRoomType}, standard consumables up to ₹{Number(surgeryPackage.includedConsumablesLimit || 0).toLocaleString('en-IN')}, routine meds up to ₹{Number(surgeryPackage.includedMedicinesLimit || 0).toLocaleString('en-IN')}) are covered under the agreed price. Extra charges are itemized below.
              </p>
            </div>
            <div className="text-right sm:pl-4">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Agreed Package Price</span>
              <span className="font-mono text-xl font-black text-rose-700">₹{Number(surgeryPackage.packagePrice).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Bill Items */}
        <div className="bg-white rounded-lg border p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Bill Items</h2>
            <button
              type="button"
              onClick={addItem}
              className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
            >
              <Plus className="w-4 h-4" />
              Add Item
            </button>
          </div>

          <div className="space-y-3">
            {items.map((item, index) => (
              <div key={index} className="grid grid-cols-12 gap-3 items-end">
                <div className="col-span-5">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateItem(index, 'description', e.target.value)}
                    className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Qty
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => updateItem(index, 'quantity', e.target.value)}
                    className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Unit Price
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) => updateItem(index, 'unitPrice', e.target.value)}
                    className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Amount
                  </label>
                  <input
                    type="number"
                    value={item.amount.toFixed(2)}
                    readOnly
                    className="w-full px-3 py-2 border rounded-md bg-gray-50"
                  />
                </div>
                <div className="col-span-1">
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Discount */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-lg font-semibold mb-4">Discount</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Discount Amount ({formatCurrency(0).charAt(0)})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountAmount}
                onChange={(e) => handleDiscountChange('amount', Number(e.target.value))}
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Discount Percentage (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={discountPercent || ''}
                onChange={(e) =>
                  handleDiscountChange('percent', Number(e.target.value))
                }
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Advance Payment */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-lg font-semibold mb-4">Advance Payment</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Advance Paid ({formatCurrency(0).charAt(0)})
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={advancePaid}
              onChange={(e) => setAdvancePaid(Number(e.target.value))}
              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Payment Mode */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-lg font-semibold mb-4">Payment</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Payment Mode
            </label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select payment mode</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="UPI">UPI</option>
              <option value="NET_BANKING">Net Banking</option>
              <option value="CHEQUE">Cheque</option>
              <option value="INSURANCE">Insurance</option>
            </select>
          </div>
        </div>

        {/* Bill Summary */}
        <div className="bg-blue-50 rounded-lg border border-blue-200 p-6">
          <h2 className="text-lg font-semibold mb-4">Bill Summary</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Subtotal:</span>
              <span className="font-medium">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Discount:</span>
              <span className="font-medium">-{formatCurrency(finalDiscount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Amount after discount:</span>
              <span className="font-medium">{formatCurrency(amountAfterDiscount)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-500 font-medium tracking-tight">CGST (9%)</span>
              <span className="text-gray-900">{formatCurrency(cgstAmount)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-500 font-medium tracking-tight">SGST (9%)</span>
              <span className="text-gray-900">{formatCurrency(sgstAmount)}</span>
            </div>
            <div className="border-t pt-2 mt-2">
              <div className="flex justify-between text-lg font-bold">
                <span>Total Amount:</span>
                <span>{formatCurrency(totalAmount)}</span>
              </div>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Advance Paid:</span>
              <span className="font-medium">-{formatCurrency(advancePaid)}</span>
            </div>
            <div className="border-t pt-2 mt-2">
              <div className="flex justify-between text-lg font-bold text-red-600">
                <span>Balance Due:</span>
                <span>{formatCurrency(balanceAmount)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-4">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Calculator className="w-5 h-5" />
            {loading ? 'Generating...' : 'Generate Final Bill'}
          </button>
          {existingBill && (
            <button
              type="button"
              onClick={() => router.push(`/billing/bills/${existingBill.id}`)}
              className="px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 flex items-center justify-center gap-2"
            >
              <Printer className="w-5 h-5" />
              View Existing Bill
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
