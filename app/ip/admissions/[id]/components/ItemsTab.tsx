'use client';

import React, { useState, useEffect } from 'react';
import { Package, Plus, Reply, Trash2, AlertTriangle, Box, RefreshCw, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { hmsStore } from '@/lib/services/store.service';

export default function ItemsTab({ admissionId }: { admissionId: string }) {
  const [items, setItems] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [consumables, setConsumables] = useState<any[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'ITEMS' | 'CONSUMABLES'>('ITEMS');
  const [loading, setLoading] = useState(false);
  const [showReturn, setShowReturn] = useState(false);

  const [newItem, setNewItem] = useState({ itemName: '', quantity: 1, conditionOnIssue: 'Good' });
  const [newReturn, setNewReturn] = useState({ itemName: '', returnedQuantity: 1, missingQuantity: 0, damageCharges: 0, notes: '' });
  const [newConsumable, setNewConsumable] = useState({ itemName: '', quantity: 1, unitPrice: '' });

  useEffect(() => {
    const itemsKey = `admission_items_${admissionId}`;
    const consumablesKey = `admission_consumables_${admissionId}`;
    
    const cachedItems = hmsStore.get<any>(itemsKey);
    if (cachedItems) {
      setItems(cachedItems.items || []);
      setReturns(cachedItems.returns || []);
    }

    const cachedConsumables = hmsStore.get<any[]>(consumablesKey);
    if (cachedConsumables) {
      setConsumables(cachedConsumables);
    }

    fetchItemsAndReturns();
    fetchConsumables();
  }, [admissionId]);

  const fetchItemsAndReturns = async () => {
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/items`);
      if (!res.ok) throw new Error('Failed to fetch items');
      const data = await res.json();
      const itemsArr = Array.isArray(data.items) ? data.items : [];
      const returnsArr = Array.isArray(data.returns) ? data.returns : [];
      setItems(itemsArr);
      setReturns(returnsArr);
      hmsStore.set(`admission_items_${admissionId}`, { items: itemsArr, returns: returnsArr }, 60000);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchConsumables = async () => {
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/consumables`);
      if (!res.ok) throw new Error('Failed to fetch consumables');
      const data = await res.json();
      const consArr = Array.isArray(data) ? data : [];
      setConsumables(consArr);
      hmsStore.set(`admission_consumables_${admissionId}`, consArr, 60000);
    } catch (error) {
      console.error(error);
    }
  };

  const handleIssueItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.itemName) return toast.error('Item name is required');
    setLoading(true);
    try {
      await fetch(`/api/ip/admissions/${admissionId}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newItem, type: 'ISSUE' })
      });
      setNewItem({ itemName: '', quantity: 1, conditionOnIssue: 'Good' });
      fetchItemsAndReturns();
      toast.success('Item issued successfully');
    } catch (err) {
      console.error(err);
      toast.error('Failed to issue item');
    } finally {
      setLoading(false);
    }
  };

  const handleReturnItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReturn.itemName) return toast.error('Item name is required');
    setLoading(true);
    try {
      await fetch(`/api/ip/admissions/${admissionId}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newReturn, type: 'RETURN' })
      });
      setShowReturn(false);
      setNewReturn({ itemName: '', returnedQuantity: 1, missingQuantity: 0, damageCharges: 0, notes: '' });
      fetchItemsAndReturns();
      toast.success('Return recorded');
    } catch (err) {
      console.error(err);
      toast.error('Failed to record return');
    } finally {
      setLoading(false);
    }
  };

  const handleAddConsumable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newConsumable.itemName) return toast.error('Item name is required');
    setLoading(true);
    try {
      await fetch(`/api/ip/admissions/${admissionId}/consumables`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newConsumable,
          unitPrice: parseFloat(newConsumable.unitPrice as string) || 0
        })
      });
      setNewConsumable({ itemName: '', quantity: 1, unitPrice: '' });
      fetchConsumables();
      toast.success('Consumable added');
    } catch (err) {
      console.error(err);
      toast.error('Failed to add consumable');
    } finally {
      setLoading(false);
    }
  };

  const totalDamageCharges = returns.reduce((sum, ret) => sum + (parseFloat(ret.damageCharges) || 0), 0);
  const totalMissingItems = returns.reduce((sum, ret) => sum + (ret.missingQuantity || 0), 0);
  const currentConsumableTotal = (newConsumable.quantity || 0) * (parseFloat(newConsumable.unitPrice as string) || 0);

  const handleKeyDown = (e: React.KeyboardEvent, type: 'ISSUE' | 'CONSUMABLE') => {
    if (e.key === 'Enter') {
      if (type === 'ISSUE') handleIssueItem(e as any);
      else handleAddConsumable(e as any);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub Tabs */}
      <div className="flex p-1 bg-slate-100 rounded-2xl w-fit mb-6">
        {[
          { id: 'ITEMS', label: 'Patient Items (Returnable)', icon: Package },
          { id: 'CONSUMABLES', label: 'Consumables (Billed)', icon: Box }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id as any)}
            className={`flex items-center gap-2 px-6 py-2 rounded-xl text-xs font-bold transition-all ${activeSubTab === tab.id
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
              }`}
          >
            <tab.icon size={14} /> {tab.label}
          </button>
        ))}
      </div>

      {activeSubTab === 'ITEMS' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center mb-2">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Inventory & Ward Supplies</h3>
              <p className="text-xs text-slate-500 mt-1 text-pretty max-w-lg">Track furniture or equipment issued to the patient. Items must be returned or reported as damaged/missing at discharge.</p>
            </div>
            {!showReturn && (
              <button
                onClick={() => setShowReturn(true)}
                className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-800 transition shadow-lg active:scale-95"
              >
                <Reply size={16} /> Record a Return
              </button>
            )}
          </div>

          {showReturn && (
            <div className="bg-white p-6 rounded-2xl border border-amber-200 shadow-xl animate-in fade-in slide-in-from-top-4">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-bold text-slate-900 flex items-center gap-2"><Reply size={18} className="text-amber-600" /> Return Ward Property</h4>
                <button onClick={() => setShowReturn(false)} className="text-slate-400 hover:text-slate-600"><Plus size={20} className="rotate-45" /></button>
              </div>
              <form onSubmit={handleReturnItem} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1">Item Name</label>
                    <input
                      placeholder="e.g. Bedside Locker Key"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm transition-all"
                      value={newReturn.itemName}
                      onChange={e => setNewReturn({ ...newReturn, itemName: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1">Qty Returned</label>
                    <input
                      type="number"
                      min="1"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm transition-all text-center font-bold"
                      value={newReturn.returnedQuantity}
                      onChange={e => setNewReturn({ ...newReturn, returnedQuantity: parseInt(e.target.value) || 0 })}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1">Qty Missing</label>
                    <input
                      type="number"
                      min="0"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none text-sm transition-all text-center font-bold text-red-600"
                      value={newReturn.missingQuantity}
                      onChange={e => setNewReturn({ ...newReturn, missingQuantity: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1">Damage Charges</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        className="w-full pl-7 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none text-sm transition-all font-bold text-red-600"
                        value={newReturn.damageCharges}
                        onChange={e => setNewReturn({ ...newReturn, damageCharges: parseFloat(e.target.value) || 0 })}
                      />
                    </div>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1">Reason / Notes</label>
                    <input
                      placeholder="e.g. Broken during use, lost key..."
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm transition-all"
                      value={newReturn.notes}
                      onChange={e => setNewReturn({ ...newReturn, notes: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setShowReturn(false)} className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-50 rounded-xl transition">Cancel</button>
                  <button type="submit" disabled={loading} className="px-8 py-2.5 bg-amber-600 text-white rounded-xl text-sm font-bold hover:bg-amber-700 transition shadow-lg shadow-amber-100 active:scale-95 disabled:opacity-50">
                    {loading ? 'Recording...' : 'Process Return'}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px]">Item Issued</th>
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px] w-32 text-center">Quantity</th>
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px]">Initial Condition</th>
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px] w-40">Issue Date</th>
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px] w-32 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item: any) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-slate-50 rounded-xl text-slate-400"><Package size={16} /></div>
                          {item.itemName}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="px-2 py-1 bg-slate-100 rounded-lg font-bold text-slate-600">{item.quantity}</span>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{item.conditionOnIssue || '-'}</td>
                      <td className="px-5 py-4 text-slate-400 text-xs font-medium">
                        {formatDate(item.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest bg-emerald-50 px-2 py-1 rounded">Issued</span>
                      </td>
                    </tr>
                  ))}

                  {/* Quick Issue Row */}
                  <tr className="bg-blue-50/40">
                    <td className="p-3">
                      <input
                        placeholder="Add Item to Issue..."
                        className="w-full px-4 py-2 border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-sm"
                        value={newItem.itemName}
                        onChange={e => setNewItem({ ...newItem, itemName: e.target.value })}
                        onKeyDown={e => handleKeyDown(e, 'ISSUE')}
                      />
                    </td>
                    <td className="p-3">
                      <input
                        type="number"
                        min="1"
                        className="w-full px-4 py-2 border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-sm text-center font-bold"
                        value={newItem.quantity}
                        onChange={e => setNewItem({ ...newItem, quantity: parseInt(e.target.value) || 1 })}
                        onKeyDown={e => handleKeyDown(e, 'ISSUE')}
                      />
                    </td>
                    <td className="p-3" colSpan={2}>
                      <input
                        placeholder="Initial Condition (e.g. Good, New)"
                        className="w-full px-4 py-2 border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-sm"
                        value={newItem.conditionOnIssue}
                        onChange={e => setNewItem({ ...newItem, conditionOnIssue: e.target.value })}
                        onKeyDown={e => handleKeyDown(e, 'ISSUE')}
                      />
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={handleIssueItem}
                        disabled={loading}
                        className="p-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition shadow-md active:scale-95 disabled:opacity-50"
                        title="Issue Item (Enter)"
                      >
                        <Plus size={20} />
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {returns.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in duration-500">
              <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex justify-between items-center">
                <h4 className="font-bold text-slate-800 text-[10px] uppercase tracking-widest">Returns & Losses Ledger</h4>
                <div className="flex gap-4 text-xs font-bold">
                  {totalMissingItems > 0 && <span className="text-red-600">Total Missing: {totalMissingItems}</span>}
                  {totalDamageCharges > 0 && <span className="text-red-600">Total Damages: {formatCurrency(totalDamageCharges)}</span>}
                </div>
              </div>
              <table className="w-full text-sm text-left">
                <tbody className="divide-y divide-slate-100">
                  {returns.map((ret: any) => (
                    <tr key={ret.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-slate-700 w-1/3">
                        <div className="flex items-center gap-2">
                          <RefreshCw size={14} className="text-slate-400" />
                          {ret.itemName}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-1 rounded">Returned: {ret.returnedQuantity}</span>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium">
                        {ret.missingQuantity > 0 ? (
                          <span className="text-red-600 bg-red-50 px-2 py-1 rounded">Missing: {ret.missingQuantity}</span>
                        ) : '-'}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-bold text-red-600">
                        {ret.damageCharges > 0 ? formatCurrency(ret.damageCharges) : ''}
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-400 text-[10px] font-bold">
                        {formatDate(ret.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeSubTab === 'CONSUMABLES' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-bold text-slate-900">Health Consumables & Supplies</h3>
            <p className="text-xs text-slate-500 mt-1">One-time use items like syringes, gauzes, and sterile kits.</p>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px]">Supply Name</th>
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px] w-32 text-center">Quantity</th>
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px] w-32 text-right">Unit Price</th>
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px] w-32 text-right">Sub Total</th>
                    <th className="px-5 py-4 font-bold text-slate-700 uppercase tracking-wider text-[10px] w-40 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {consumables.map((c: any) => (
                    <tr key={c.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-indigo-50 rounded-xl text-indigo-500"><Box size={16} /></div>
                          {c.itemName}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-center font-bold text-slate-600">{c.quantity}</td>
                      <td className="px-5 py-4 text-right text-slate-500 font-medium">{formatCurrency(parseFloat(c.unitPrice))}</td>
                      <td className="px-5 py-4 text-right font-black text-slate-900">{formatCurrency(parseFloat(c.total))}</td>
                      <td className="px-5 py-4 text-center">
                        <CheckCircle size={16} className="text-emerald-500 mx-auto" />
                      </td>
                    </tr>
                  ))}

                  {/* Input Row for Consumables */}
                  <tr className="bg-indigo-50/40">
                    <td className="p-3">
                      <input
                        placeholder="Add Consumable (e.g. 5ml Syringe)..."
                        className="w-full px-4 py-2 border border-indigo-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-sm"
                        value={newConsumable.itemName}
                        onChange={e => setNewConsumable({ ...newConsumable, itemName: e.target.value })}
                        onKeyDown={e => handleKeyDown(e, 'CONSUMABLE')}
                      />
                    </td>
                    <td className="p-3">
                      <input
                        type="number"
                        min="1"
                        className="w-full px-4 py-2 border border-indigo-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-sm text-center font-bold"
                        value={newConsumable.quantity}
                        onChange={e => setNewConsumable({ ...newConsumable, quantity: parseInt(e.target.value) || 1 })}
                        onKeyDown={e => handleKeyDown(e, 'CONSUMABLE')}
                      />
                    </td>
                    <td className="p-3">
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">₹</span>
                        <input
                          placeholder="Price"
                          className="w-full pl-6 pr-4 py-2 border border-indigo-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-sm text-right font-bold"
                          value={newConsumable.unitPrice}
                          onChange={e => setNewConsumable({ ...newConsumable, unitPrice: e.target.value })}
                          onKeyDown={e => handleKeyDown(e, 'CONSUMABLE')}
                        />
                      </div>
                    </td>
                    <td className="p-3 text-right font-black text-indigo-700 text-sm">
                      {formatCurrency(currentConsumableTotal)}
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={handleAddConsumable}
                        disabled={loading}
                        className="p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition shadow-md active:scale-95 disabled:opacity-50"
                        title="Add to Bill (Enter)"
                      >
                        <Plus size={20} />
                      </button>
                    </td>
                  </tr>
                </tbody>
                {consumables.length > 0 && (
                  <tfoot className="bg-slate-50 border-t border-slate-200">
                    <tr>
                      <td colSpan={3} className="px-5 py-4 font-bold text-slate-500 text-xs text-right uppercase tracking-widest">
                        Grand Total Consumables:
                      </td>
                      <td className="px-5 py-4 text-right font-black text-slate-900 text-base">
                        {formatCurrency(consumables.reduce((sum, c) => sum + parseFloat(c.total), 0))}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
