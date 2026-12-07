'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Scissors, Calendar, User, DollarSign, FileText, CheckCircle, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils/format';
import { hmsStore } from '@/lib/services/store.service';

export default function ProceduresTab({ admissionId }: { admissionId: string }) {
  const [procedures, setProcedures] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [newProc, setNewProc] = useState({
    procedureName: '',
    procedureDate: new Date().toISOString().slice(0, 16),
    performedBy: '',
    cost: '',
    notes: ''
  });

  useEffect(() => {
    const cacheKey = `admission_procedures_${admissionId}`;
    const cached = hmsStore.get<any[]>(cacheKey);
    if (cached) {
      setProcedures(cached);
    }
    fetchProcedures();
  }, [admissionId]);

  const fetchProcedures = async () => {
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/procedures`);
      if (!res.ok) throw new Error('Failed to fetch procedures');
      const data = await res.json();
      const procArr = Array.isArray(data) ? data : [];
      setProcedures(procArr);
      hmsStore.set(`admission_procedures_${admissionId}`, procArr, 60000);
    } catch (error) {
      console.error(error);
      setProcedures([]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProc.procedureName) return toast.error('Procedure name is required');
    setLoading(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/procedures`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProc)
      });

      if (!res.ok) throw new Error('Failed to record procedure');

      setNewProc({
        procedureName: '',
        procedureDate: new Date().toISOString().slice(0, 16),
        performedBy: '',
        cost: '',
        notes: ''
      });
      fetchProcedures();
      toast.success('Procedure recorded in patient history');
    } catch (error) {
      console.error(error);
      toast.error('Failed to record procedure');
    } finally {
      setLoading(false);
    }
  };

  const totalCost = procedures.reduce((sum, proc) => sum + (parseFloat(proc.cost) || 0), 0);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit(e as any);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-2">
        <div>
          <h3 className="text-xl font-bold text-slate-900">Clinical Procedures & Services</h3>
          <p className="text-xs text-slate-500 mt-1">Record surgical procedures, specialized treatments, and clinical services.</p>
        </div>
      </div>

      <div className="bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse divide-x divide-slate-300 text-[13px]">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 divide-x divide-slate-300 text-[12px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[11px]">Procedure Name</th>
                <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[11px] w-48">Date & Time</th>
                <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[11px] w-48">Performed By</th>
                <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[11px] w-32 text-right">Cost</th>
                <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[11px] w-40 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white text-[13px]">
              {procedures.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-20 text-center text-slate-400 space-y-2">
                    <Scissors className="mx-auto text-slate-200 opacity-50 mb-2" size={48} />
                    <p className="text-sm font-medium">No procedures recorded yet</p>
                    <p className="text-[11px] italic">Add your first procedure using the form below.</p>
                  </td>
                </tr>
              )}
              {procedures.map((proc: any) => (
                <tr key={proc.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-5 py-4 font-semibold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-rose-50 rounded-none text-rose-500"><Scissors size={16} /></div>
                      <div>
                        {proc.procedureName}
                        {proc.notes && <p className="text-[11px] text-slate-400 font-normal mt-0.5 italic">{proc.notes}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium bg-slate-50 px-2 py-1 rounded w-fit">
                      <Calendar size={12} className="text-slate-400" />
                      {new Date(proc.procedureDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {proc.performedBy && (
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[11px] text-slate-500 border border-slate-200">
                          {proc.performedBy.charAt(0)}
                        </div>
                        {proc.performedBy}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className="font-black text-slate-900">{proc.cost ? formatCurrency(parseFloat(proc.cost)) : '-'}</span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <CheckCircle size={18} className="text-emerald-500 mx-auto" />
                  </td>
                </tr>
              ))}

              {/* Input Row */}
              <tr className="bg-rose-50/30">
                <td className="p-3">
                  <input
                    placeholder="New Procedure..."
                    className="w-full px-4 py-2.5 border border-rose-200 rounded-none focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white text-sm"
                    value={newProc.procedureName}
                    onChange={e => setNewProc({ ...newProc, procedureName: e.target.value })}
                    onKeyDown={handleKeyDown}
                  />
                  <input
                    placeholder="Notes (optional)"
                    className="w-full px-4 py-1.5 border border-rose-200 rounded-none focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white text-[11px] mt-2 italic"
                    value={newProc.notes}
                    onChange={e => setNewProc({ ...newProc, notes: e.target.value })}
                    onKeyDown={handleKeyDown}
                  />
                </td>
                <td className="p-3 align-top">
                  <input
                    type="datetime-local"
                    className="w-full px-4 py-2.5 border border-rose-200 rounded-none focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white font-sans text-xs font-bold"
                    value={newProc.procedureDate}
                    onChange={e => setNewProc({ ...newProc, procedureDate: e.target.value })}
                  />
                </td>
                <td className="p-3 align-top">
                  <input
                    placeholder="Performing Dr./Staff"
                    className="w-full px-4 py-2.5 border border-rose-200 rounded-none focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white text-sm"
                    value={newProc.performedBy}
                    onChange={e => setNewProc({ ...newProc, performedBy: e.target.value })}
                    onKeyDown={handleKeyDown}
                  />
                </td>
                <td className="p-3 align-top">
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">₹</span>
                    <input
                      type="number"
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      className="w-full pl-7 pr-4 py-2.5 border border-rose-200 rounded-none focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white text-right font-black text-sm text-rose-700"
                      value={newProc.cost}
                      onChange={e => setNewProc({ ...newProc, cost: e.target.value })}
                      onKeyDown={handleKeyDown}
                    />
                  </div>
                </td>
                <td className="p-3 text-center align-top">
                  <button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="p-3 bg-rose-600 text-white rounded-none hover:bg-rose-700 transition shadow-lg shadow-rose-100 active:scale-95 disabled:opacity-50"
                    title="Record Procedure (Enter)"
                  >
                    <Plus size={20} />
                  </button>
                </td>
              </tr>
            </tbody>
            {totalCost > 0 && (
              <tfoot className="bg-slate-50 border-t border-slate-200">
                <tr>
                  <td colSpan={3} className="px-5 py-4 text-right font-bold text-slate-500 text-[11px] uppercase tracking-widest">
                    Total Procedure Charges:
                  </td>
                  <td className="px-5 py-4 text-right font-black text-slate-900 text-base">
                    {formatCurrency(totalCost)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
