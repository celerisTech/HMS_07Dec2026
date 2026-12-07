//app\components\billing\OPBillForm.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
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

interface OPBillFormProps {
  visitId: string;
  prescriptionId?: string;
}

export default function OPBillForm({ visitId, prescriptionId }: OPBillFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [visit, setVisit] = useState<any>(null);
  const [existingBill, setExistingBill] = useState<any>(null);
  const [items, setItems] = useState<BillItem[]>([
    { description: '', quantity: 1, unitPrice: 0, amount: 0 },
  ]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountPercent, setDiscountPercent] = useState<number | undefined>(undefined);
  const [paymentMode, setPaymentMode] = useState<string>('');
  const [paymentReference, setPaymentReference] = useState<string>('');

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

  // Fetch visit details
  useEffect(() => {
    fetchVisitDetails();
    if (!prescriptionId) {
      checkExistingBill();
    }
  }, [visitId, prescriptionId]);

  const fetchVisitDetails = async () => {
    try {
      const response = await fetch(`/api/op/visits/${visitId}`);
      const result = await response.json();

      if (result.success) {
        setVisit(result.data);

        // Fetch prescriptions for this visit
        const prescriptionsResponse = await fetch(`/api/op/visits/${visitId}/prescriptions`);
        const prescriptionsResult = await prescriptionsResponse.json();

        // Build bill items: Consultation Fee + Prescription medicines
        const billItems: BillItem[] = [];

        // Add Consultation Fee as first item
        if (result.data.doctor) {
          const consultationFee = 500; // Default, should be configurable
          billItems.push({
            description: 'Consultation Fee',
            quantity: 1,
            unitPrice: consultationFee,
            amount: consultationFee,
          });
        }

        // Add prescription medicines as bill items
        if (prescriptionsResult.success && prescriptionsResult.data) {
          let prescriptions = prescriptionsResult.data;

          // Filter by specific prescription if ID is provided
          if (prescriptionId) {
            prescriptions = prescriptions.filter((p: any) => p.id === prescriptionId);
          }

          // Flatten all prescription items from all prescriptions
          prescriptions.forEach((prescription: any) => {
            if (prescription.items && prescription.items.length > 0) {
              prescription.items.forEach((item: any) => {
                // Create description from medicine details
                const parts = [item.medicineName];
                if (item.dosage) parts.push(`(${item.dosage})`);
                if (item.frequency) parts.push(`- ${item.frequency}`);
                if (item.duration) parts.push(`for ${item.duration}`);

                const description = parts.join(' ');

                // Add as bill item (quantity and price can be edited by user)
                billItems.push({
                  description: description,
                  quantity: item.quantity || 1,
                  unitPrice: 0, // User can set price
                  amount: 0,
                });
              });
            }
          });
        }

        // Set items (or default empty item if no items)
        if (billItems.length > 0) {
          setItems(billItems);
        } else {
          // Fallback: at least add consultation fee or empty item
          setItems([
            { description: 'Consultation Fee', quantity: 1, unitPrice: 500, amount: 500 },
          ]);
        }
      } else {
        toast.error(result.error || 'Failed to fetch visit details');
      }
    } catch (error: any) {
      console.error('Error fetching visit:', error);
      toast.error('Failed to fetch visit details');
    }
  };

  const checkExistingBill = async () => {
    try {
      const response = await fetch(`/api/billing/op/${visitId}`);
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
          setPaymentMode(result.data.paymentMode || '');
          setPaymentReference(result.data.paymentReference || '');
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
        visitId,
        prescriptionId,
        items: validItems,
        discountAmount: finalDiscount,
        discountPercent: discountPercent,
        paymentMode: paymentMode || undefined,
        paymentReference: paymentReference || undefined,
      };

      const response = await fetch('/api/billing/op', {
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

  if (!visit) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">Loading visit details...</div>
      </div>
    );
  }

  if (!prescriptionId && existingBill && existingBill.paymentStatus === 'paid') {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <p className="text-yellow-800">
            Bill already generated and paid for this visit. Bill Number: {existingBill.billNumber}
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
    <div className="mx-auto p-6 min-h-screen bg-white min-h-auto text-gray-900 border border-gray-200 rounded-lg">
      <h1 className="text-2xl font-bold mb-6 text-gray-900">OP Bill Generation</h1>

      {/* Patient & Visit Info */}
      <div className="bg-gray-50 rounded-lg p-4 mb-6 text-gray-900">
        <h2 className="font-semibold mb-3">Patient & Visit Information</h2>
        <div className="grid grid-cols-2 gap-4 text-sm text-gray-900">
          <div>
            <span className="text-gray-600">Patient:</span>{' '}
            <span className="font-medium">
              {visit.patient.firstName} {visit.patient.lastName}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Patient ID:</span>{' '}
            <span className="font-medium">{visit.patient.patientId}</span>
          </div>
          <div>
            <span className="text-gray-600">Doctor:</span>{' '}
            <span className="font-medium">
              Dr. {visit.doctor.firstName} {visit.doctor.lastName}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Visit Date:</span>{' '}
            <span className="font-medium">
              {format(new Date(visit.visitDate), 'dd MMM yyyy')}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Token:</span>{' '}
            <span className="font-medium">{visit.tokenNumber}</span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Default Items Selection */}
        <div className="bg-white rounded-lg border p-6 text-gray-900">
          <h2 className="text-lg font-semibold mb-4">Common Bill Items</h2>
          <div className="flex flex-wrap gap-4">
            {[
              { label: 'Consultation Fee', price: 500 },
              { label: 'Nurse Fee', price: 0 },
              { label: 'Injection Fee', price: 0 },
              { label: 'Medical Fee', price: 0 },
              { label: 'Medical Certificate', price: 0 },
              { label: 'Dressing Fee', price: 0 },
              { label: 'Nebulizer Fee', price: 0 },
            ].map((defaultItem) => {
              const isSelected = items.some(item => item.description === defaultItem.label);
              return (
                <label key={defaultItem.label} className="flex items-center space-x-2 cursor-pointer p-2 border rounded-md hover:bg-gray-50 bg-white">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={(e) => {
                      if (e.target.checked) {
                        // Add item
                        setItems(prev => [
                          ...prev,
                          {
                            description: defaultItem.label,
                            quantity: 1,
                            unitPrice: defaultItem.price,
                            amount: defaultItem.price
                          }
                        ]);
                      } else {
                        // Remove item
                        setItems(prev => prev.filter(item => item.description !== defaultItem.label));
                      }
                    }}
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <span className="text-sm font-medium text-gray-700">{defaultItem.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Bill Items */}
        <div className="bg-white rounded-lg border p-6 text-gray-900">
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
              <div key={index} className="grid grid-cols-12 gap-3 items-end text-gray-900">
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
            {paymentMode && paymentMode !== 'CASH' && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reference (optional)
                </label>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder={paymentMode === 'CHEQUE' ? 'Cheque number' : paymentMode === 'UPI' ? 'UPI transaction id' : 'Reference / Transaction ID (optional)'}
                  className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}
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
            <div className="flex justify-between">
              <span className="text-gray-600">CGST (9%):</span>
              <span className="font-medium">{formatCurrency(cgstAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">SGST (9%):</span>
              <span className="font-medium">{formatCurrency(sgstAmount)}</span>
            </div>
            <div className="border-t pt-2 mt-2">
              <div className="flex justify-between text-lg font-bold">
                <span>Total Amount:</span>
                <span>{formatCurrency(totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-4">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mb-8"
          >
            <Calculator className="w-5 h-5" />
            {loading ? 'Generating...' : 'Generate Bill'}
          </button>
          {existingBill && (
            <button
              type="button"
              onClick={() => router.push(`/billing/bills/${existingBill.id}`)}
              className="px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 flex items-center justify-center gap-2 mt-4"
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
