'use client';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import Invoice from '@/app/components/billing/Invoice';
export default function BillDetailsPage() {
  const params = useParams();
  const [bill, setBill] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetchBill();
  }, [params.id]);
  const fetchBill = async () => {
    try {
      const response = await fetch(`/api/bills/${params.id}`);
      const result = await response.json();

      if (result.success) {
        setBill(result.data);
      } else {
        toast.error(result.error || 'Failed to fetch bill');
      }
    } catch (error: any) {
      console.error('Error fetching bill:', error);
      toast.error('Failed to fetch bill');
    } finally {
      setLoading(false);
    }
  };
  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">Loading bill details...</div>
      </div>
    );
  }
  if (!bill) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-red-500">Bill not found</div>
      </div>
    );
  }
  return <Invoice bill={bill} />;
}