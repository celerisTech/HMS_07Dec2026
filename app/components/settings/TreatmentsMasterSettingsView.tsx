'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus, Search, Edit2, Trash2, Save, X,
  Activity, IndianRupee, Tag, Clock, Check, RefreshCw
} from 'lucide-react';
import ConfirmDialog from '@/app/components/ConfirmDialog';

const toast = {
  success: (msg: string) => {
    if (typeof window !== 'undefined') {
      import('sonner').then(m => m.toast.success(msg)).catch(() => {});
    }
  },
  error: (msg: string) => {
    if (typeof window !== 'undefined') {
      import('sonner').then(m => m.toast.error(msg)).catch(() => {});
    }
  }
};

const CATEGORIES = [
  'All',
  'Physiotherapy',
  'Nursing Procedure',
  'Minor Surgery',
  'Rehabilitation',
  'General'
];

const CATEGORY_COLORS: Record<string, string> = {
  'Physiotherapy': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Nursing Procedure': 'bg-blue-50 text-blue-800 border-blue-200',
  'Minor Surgery': 'bg-rose-50 text-rose-800 border-rose-200',
  'Rehabilitation': 'bg-purple-50 text-purple-800 border-purple-200',
  'General': 'bg-amber-50 text-amber-800 border-amber-200',
  'Other': 'bg-slate-50 text-slate-700 border-slate-200'
};

export default function TreatmentsMasterSettingsView() {
  const [treatments, setTreatments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);

  const [formData, setFormData] = useState({
    name: '',
    category: 'Physiotherapy',
    customCategory: '',
    defaultRate: '',
    duration: '',
    description: ''
  });
  const [isCustomCategory, setIsCustomCategory] = useState(false);

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const fetchTreatments = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/treatments');
      const result = await res.json();
      if (result.success) {
        setTreatments(result.data || []);
      }
    } catch {
      toast.error('Error fetching treatment procedures');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTreatments();
  }, []);

  const handleOpenModal = (item: any = null) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        name: item.name,
        category: item.category,
        customCategory: '',
        defaultRate: item.defaultRate?.toString() || '0',
        duration: item.duration || '',
        description: item.description || ''
      });
      setIsCustomCategory(false);
    } else {
      setEditingItem(null);
      setFormData({
        name: '',
        category: activeCategory !== 'All' ? activeCategory : 'Physiotherapy',
        customCategory: '',
        defaultRate: '',
        duration: '',
        description: ''
      });
      setIsCustomCategory(false);
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalCategory = isCustomCategory ? formData.customCategory.trim() : formData.category;

    if (!formData.name.trim()) {
      toast.error('Please enter procedure name');
      return;
    }

    const rateNum = parseFloat(formData.defaultRate);
    if (isNaN(rateNum) || rateNum < 0) {
      toast.error('Please enter a valid rate');
      return;
    }

    const payload = {
      id: editingItem?.id,
      name: formData.name.trim(),
      category: finalCategory,
      defaultRate: rateNum,
      duration: formData.duration.trim() || undefined,
      description: formData.description.trim() || undefined
    };

    try {
      const url = '/api/admin/treatments';
      const method = editingItem ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await res.json();
      if (result.success) {
        toast.success(editingItem ? 'Procedure updated' : 'New procedure added');
        setIsModalOpen(false);
        fetchTreatments();
      } else {
        toast.error(result.error || 'Failed to save');
      }
    } catch {
      toast.error('Network error saving procedure');
    }
  };

  const handleDelete = (item: any) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Procedure',
      message: `Delete "${item.name}"? Doctors will no longer see this in the OP consultation treatment list.`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/treatments?id=${encodeURIComponent(item.id)}`, {
            method: 'DELETE'
          });
          const result = await res.json();
          if (result.success) {
            toast.success('Procedure deleted');
            fetchTreatments();
          } else {
            toast.error(result.error || 'Failed to delete');
          }
        } catch {
          toast.error('Error deleting procedure');
        }
      }
    });
  };

  const filtered = useMemo(() => {
    return treatments.filter(t => {
      const matchesCat = activeCategory === 'All' || t.category?.toLowerCase() === activeCategory.toLowerCase();
      const matchesSearch = !searchTerm ||
        t.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.category?.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [treatments, activeCategory, searchTerm]);

  return (
    <div className="space-y-3.5">
      {/* ── Top Header Strip ── */}
      <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <Activity size={16} className="text-teal-700" />
              Treatment & Procedures Master
            </h2>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
              {treatments.length} Procedures Active
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure physiotherapy, wound care, nursing protocols, minor surgeries, and hospital pricing
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchTreatments}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-300 rounded shadow-2xs transition-colors cursor-pointer"
            title="Refresh Procedures"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={() => handleOpenModal()}
            className="px-3.5 py-1.5 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={13} className="stroke-[3]" />
            Add New Procedure
          </button>
        </div>
      </div>

      {/* ── Search & Category Filter ── */}
      <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search procedure name or category..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 font-medium"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer border ${
                activeCategory === cat
                  ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* ── Procedures Table ── */}
      <div className="bg-white border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 uppercase font-bold text-[11px] tracking-wider">
                <th className="py-2.5 px-3.5 text-center w-12">#</th>
                <th className="py-2.5 px-3.5">Procedure / Treatment Name</th>
                <th className="py-2.5 px-3.5 w-44">Category</th>
                <th className="py-2.5 px-3.5 w-36">Duration / Sitting</th>
                <th className="py-2.5 px-3.5 text-right w-36">Standard Rate</th>
                <th className="py-2.5 px-3.5 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Loading procedures...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                    No procedures found.
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => {
                  const badgeStyle = CATEGORY_COLORS[item.category] || CATEGORY_COLORS['Other'];
                  return (
                    <tr key={item.id} className="hover:bg-teal-50/40 transition-colors">
                      <td className="py-2.5 px-3.5 text-center text-slate-400 font-mono text-[11px]">
                        {idx + 1}.
                      </td>
                      <td className="py-2.5 px-3.5 font-bold text-slate-900">
                        {item.name}
                        {item.description && (
                          <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                            {item.description}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${badgeStyle}`}>
                          {item.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-600 font-medium">
                        {item.duration || '—'}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono font-bold text-teal-900 text-sm">
                        ₹{Number(item.defaultRate || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenModal(item)}
                            className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded transition-colors"
                            title="Edit rate / details"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                            title="Delete procedure"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modal ── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs animate-in fade-in duration-150">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="bg-[#f8fafc] border-b border-slate-200 px-4 py-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Activity size={15} className="text-teal-600" />
                {editingItem ? 'Edit Treatment Procedure' : 'Add New Treatment Procedure'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Procedure / Treatment Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Acupuncture, Laser Therapy, Knee Injection"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs font-medium"
                  autoFocus
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCustomCategory(!isCustomCategory)}
                    className="text-[11px] text-teal-700 hover:underline font-semibold cursor-pointer"
                  >
                    {isCustomCategory ? 'Choose from list' : '+ Custom Category'}
                  </button>
                </div>

                {isCustomCategory ? (
                  <input
                    type="text"
                    value={formData.customCategory}
                    onChange={(e) => setFormData({ ...formData, customCategory: e.target.value })}
                    placeholder="Type custom category..."
                    className="w-full px-2.5 py-1.5 bg-white border border-teal-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                    required
                  />
                ) : (
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer font-medium"
                  >
                    {CATEGORIES.filter(c => c !== 'All').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Standard Rate (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.defaultRate}
                      onChange={(e) => setFormData({ ...formData, defaultRate: e.target.value })}
                      placeholder="500.00"
                      className="w-full pl-7 pr-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs font-mono font-bold"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Duration / Sitting
                  </label>
                  <input
                    type="text"
                    value={formData.duration}
                    onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                    placeholder="e.g. 30 mins, 1 sitting"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Description / Instructions
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                  placeholder="Clinical notes, preparation or protocol instructions..."
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold rounded transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Save size={13} />
                  {editingItem ? 'Update Procedure' : 'Save Procedure'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Confirm Delete Dialog ── */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
      />
    </div>
  );
}
