'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Plus, Trash2, Bed, Building,
  RefreshCw, X, ChevronDown, ChevronUp,
  CheckCircle, AlertCircle, Tag, Pencil
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';
import { toast } from 'sonner';
import { hmsStore } from '@/lib/services/store.service';
import { DEFAULT_WARD_TYPES, normalizeWardTypes, WardTypeItem } from '@/lib/config/ward-types';

interface Ward {
  id: string;
  wardName: string;
  wardType: string;
  dailyRoomCharge: string;
  dailyNursingCharge?: string | number;
  dailyBioMedicalCharge?: string | number;
  description: string;
  rooms: Room[];
}

interface Room {
  id: string;
  roomNumber: string;
  roomType: string;
  status: string;
  beds: BedModel[];
}

interface BedModel {
  id: string;
  bedNumber: string;
  status: string;
  assets?: any[];
}

const WARD_TYPE_STYLE: Record<string, { badge: string; border: string }> = {
  GENERAL: { badge: 'bg-blue-50 text-blue-800 border-blue-200', border: 'border-blue-200' },
  ICU: { badge: 'bg-rose-50 text-rose-800 border-rose-200', border: 'border-rose-200' },
  PRIVATE: { badge: 'bg-amber-50 text-amber-800 border-amber-200', border: 'border-amber-200' },
  DELUXE: { badge: 'bg-purple-50 text-purple-800 border-purple-200', border: 'border-purple-200' },
};

function getWardStyle(type: string) {
  return WARD_TYPE_STYLE[type] || WARD_TYPE_STYLE.GENERAL;
}

// ─────────────────────────────────────────────────────────────────────────────
// Smart Setup Modal — Creates Ward + Rooms + Beds in ONE flow (OP/IP Theme)
// ─────────────────────────────────────────────────────────────────────────────
interface SetupConfig {
  wardName: string;
  wardType: string;
  dailyRoomCharge: string;
  dailyNursingCharge: string;
  dailyBioMedicalCharge: string;
  description: string;
  rooms: { roomNumber: string; roomType: string; bedCount: number }[];
}

function SmartSetupModal({
  onClose,
  onDone,
  wardTypes,
  onAddWardType,
}: {
  onClose: () => void;
  onDone: () => void;
  wardTypes: WardTypeItem[];
  onAddWardType: (name: string) => Promise<WardTypeItem | null>;
}) {
  const [step, setStep] = useState<'ward' | 'rooms' | 'review'>('ward');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showQuickAddType, setShowQuickAddType] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [addingType, setAddingType] = useState(false);

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const defaultType = wardTypes.find(t => t.key === 'General Ward')?.key || wardTypes[0]?.key || 'General Ward';

  const [config, setConfig] = useState<SetupConfig>({
    wardName: '',
    wardType: defaultType,
    dailyRoomCharge: '',
    dailyNursingCharge: '',
    dailyBioMedicalCharge: '',
    description: '',
    rooms: [{ roomNumber: '101', roomType: defaultType, bedCount: 2 }],
  });

  const handleQuickAddType = async () => {
    const trimmed = newTypeName.trim();
    if (!trimmed) return;
    setAddingType(true);
    const created = await onAddWardType(trimmed);
    setAddingType(false);
    if (created) {
      setConfig(c => ({
        ...c,
        wardType: created.key,
        rooms: c.rooms.map(r => ({ ...r, roomType: created.key })),
      }));
      setNewTypeName('');
      setShowQuickAddType(false);
    }
  };

  const addRoom = () => {
    const nextNum = config.rooms.length > 0
      ? String(parseInt(config.rooms[config.rooms.length - 1].roomNumber) + 1 || config.rooms.length + 101)
      : '101';
    setConfig(c => ({ ...c, rooms: [...c.rooms, { roomNumber: nextNum, roomType: c.wardType || defaultType, bedCount: 2 }] }));
  };

  const removeRoom = (i: number) => {
    setConfig(c => ({ ...c, rooms: c.rooms.filter((_, idx) => idx !== i) }));
  };

  const updateRoom = (i: number, field: string, value: string | number) => {
    setConfig(c => ({
      ...c,
      rooms: c.rooms.map((r, idx) => idx === i ? { ...r, [field]: value } : r),
    }));
  };

  const totalBeds = config.rooms.reduce((s, r) => s + r.bedCount, 0);

  const handleCreate = async () => {
    setError('');
    if (!config.wardName.trim()) { setError('Ward name is required'); return; }
    if (!config.dailyRoomCharge) { setError('Daily room charge is required'); return; }
    if (config.rooms.length === 0) { setError('At least one room is required'); return; }

    setSaving(true);
    try {
      const wardRes = await fetch('/api/wards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wardName: config.wardName,
          wardType: config.wardType,
          dailyRoomCharge: config.dailyRoomCharge,
          dailyNursingCharge: config.dailyNursingCharge || 0,
          dailyBioMedicalCharge: config.dailyBioMedicalCharge || 0,
          description: config.description,
        }),
      });
      if (!wardRes.ok) {
        const d = await wardRes.json();
        throw new Error(d.error || 'Failed to create ward');
      }
      const ward = await wardRes.json();

      await Promise.all(config.rooms.map(async (room) => {
        const roomRes = await fetch('/api/wards/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wardId: ward.id, roomNumber: room.roomNumber, roomType: room.roomType }),
        });
        if (!roomRes.ok) throw new Error(`Failed to create room ${room.roomNumber}`);
        const createdRoom = await roomRes.json();

        for (let b = 1; b <= room.bedCount; b++) {
          await fetch('/api/wards/beds', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomId: createdRoom.id, bedNumber: `${room.roomNumber}-${b}` }),
          });
        }
      }));

      hmsStore.remove('ip_wards_list');
      toast.success(`Ward "${config.wardName}" created with ${config.rooms.length} rooms and ${totalBeds} beds!`);
      onDone();
    } catch (e: any) {
      setError(e.message || 'Failed to create ward');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200 font-sans">
      <div className="bg-white rounded border border-slate-300 w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* OP/IP Top Accent Strip */}
        <div className="h-1 w-full bg-teal-600 flex-shrink-0" />

        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-[#f8fafc] flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-teal-50 border border-teal-200 text-teal-700 rounded">
              <Building size={16} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm">Setup New Ward</h2>
              <p className="text-[11px] text-slate-500 font-medium">Configure ward, rooms, and beds in one flow</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition flex items-center justify-center cursor-pointer"
            title="Close (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* Step Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-white flex-shrink-0">
          {[
            { id: 'ward', label: '1. Ward Details' },
            { id: 'rooms', label: '2. Add Rooms & Beds' },
            { id: 'review', label: '3. Review & Create' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === 'rooms' && !config.wardName.trim()) return;
                setStep(tab.id as any);
              }}
              className={`flex-1 py-2.5 text-xs font-bold transition text-center border-b-2 cursor-pointer ${
                step === tab.id
                  ? 'border-teal-600 text-teal-800 bg-teal-50/40'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Form Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 bg-white">
          {error && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 rounded p-2.5 border border-rose-300 flex items-center gap-1.5">
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </p>
          )}

          {step === 'ward' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Ward Name <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ward-3 (Semi-Special)"
                  value={config.wardName}
                  onChange={e => setConfig(c => ({ ...c, wardName: e.target.value }))}
                  className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-medium shadow-2xs"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      Ward Type <span className="text-rose-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddType(v => !v)}
                      className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus size={11} /> New Type
                    </button>
                  </div>
                  <select
                    value={config.wardType}
                    onChange={e => setConfig(c => ({ ...c, wardType: e.target.value }))}
                    className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-medium shadow-2xs cursor-pointer"
                  >
                    {wardTypes.map(wt => (
                      <option key={wt.key} value={wt.key}>{wt.label}</option>
                    ))}
                  </select>
                  {showQuickAddType && (
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="e.g. Semi-Special"
                        value={newTypeName}
                        onChange={e => setNewTypeName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleQuickAddType(); } }}
                        className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-teal-400 rounded text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-500"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleQuickAddType}
                        disabled={addingType || !newTypeName.trim()}
                        className="px-2.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded disabled:opacity-50 cursor-pointer"
                      >
                        {addingType ? '...' : 'Add'}
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Daily Charge (₹) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 1500"
                    value={config.dailyRoomCharge}
                    onChange={e => setConfig(c => ({ ...c, dailyRoomCharge: e.target.value }))}
                    className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-medium shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Nursing Charge / Day (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 700"
                    value={config.dailyNursingCharge}
                    onChange={e => setConfig(c => ({ ...c, dailyNursingCharge: e.target.value }))}
                    className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-medium shadow-2xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Bio Medical Charge / Day (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 250"
                    value={config.dailyBioMedicalCharge}
                    onChange={e => setConfig(c => ({ ...c, dailyBioMedicalCharge: e.target.value }))}
                    className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-medium shadow-2xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Description (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. 2nd floor east wing inpatient ward"
                  value={config.description}
                  onChange={e => setConfig(c => ({ ...c, description: e.target.value }))}
                  className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-medium shadow-2xs resize-none"
                />
              </div>
            </div>
          )}

          {step === 'rooms' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Configure Rooms & Beds</span>
                <span className="text-xs text-teal-700 font-bold bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                  {totalBeds} Total Beds
                </span>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {config.rooms.map((room, idx) => (
                  <div key={idx} className="flex items-center gap-2.5 bg-slate-50 rounded p-2.5 border border-slate-200 shadow-2xs">
                    <div className="w-24">
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Room #</label>
                      <input
                        type="text"
                        value={room.roomNumber}
                        onChange={e => updateRoom(idx, 'roomNumber', e.target.value)}
                        className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded font-bold text-slate-800 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Room Type</label>
                      <select
                        value={room.roomType}
                        onChange={e => updateRoom(idx, 'roomType', e.target.value)}
                        className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded font-medium text-slate-800 focus:border-teal-600 focus:outline-none cursor-pointer"
                      >
                        {wardTypes.map(wt => (
                          <option key={wt.key} value={wt.key}>{wt.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-20">
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Beds</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={room.bedCount}
                        onChange={e => updateRoom(idx, 'bedCount', parseInt(e.target.value) || 1)}
                        className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded font-bold text-center text-slate-800 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    {config.rooms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRoom(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition mt-4 cursor-pointer"
                        title="Remove Room"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addRoom}
                className="w-full py-2 border border-dashed border-slate-300 rounded text-xs text-slate-700 hover:border-teal-600 hover:text-teal-700 hover:bg-teal-50/50 transition font-bold flex items-center justify-center gap-1.5 cursor-pointer bg-slate-50"
              >
                <Plus size={14} /> Add Another Room
              </button>
            </div>
          )}

          {step === 'review' && (
            <div className="space-y-3 text-slate-800">
              <div className="rounded p-4 bg-teal-50/60 border border-teal-200 shadow-2xs">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-bold text-base text-slate-900">{config.wardName || '(No name)'}</h3>
                  <span className="text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider bg-teal-100 text-teal-800 border border-teal-300">
                    {config.wardType}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 font-semibold">
                   <span>Room: ₹{config.dailyRoomCharge || '0'}/day</span>
                   {Number(config.dailyNursingCharge || 0) > 0 && (
                     <>
                       <span>•</span>
                       <span>Nursing: ₹{config.dailyNursingCharge}/day</span>
                     </>
                   )}
                   {Number(config.dailyBioMedicalCharge || 0) > 0 && (
                     <>
                       <span>•</span>
                       <span>Bio Medical: ₹{config.dailyBioMedicalCharge}/day</span>
                     </>
                   )}
                   <span>•</span>
                   <span>{config.rooms.length} Rooms</span>
                   <span>•</span>
                   <span>{totalBeds} Total Beds</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Rooms to be created:</p>
                {config.rooms.map((room, i) => (
                  <div key={i} className="flex items-center justify-between bg-slate-50 rounded px-3 py-2 border border-slate-200 shadow-2xs">
                    <div className="flex items-center gap-2">
                      <Building size={13} className="text-slate-500" />
                      <span className="font-bold text-slate-900 text-xs">Room {room.roomNumber}</span>
                      <span className="text-[10px] text-slate-500 uppercase font-medium">({room.roomType})</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-slate-700 font-medium">
                      <Bed size={12} className="text-slate-500" />
                      <span className="font-bold">{room.bedCount} beds</span>
                      <span className="text-[10px] text-slate-500 ml-1">
                        ({room.roomNumber}-1 to {room.roomNumber}-{room.bedCount})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 bg-[#f8fafc] flex-shrink-0">
          <button
            type="button"
            onClick={step === 'ward' ? onClose : () => setStep(step === 'review' ? 'rooms' : 'ward')}
            className="px-4 py-1.5 border border-slate-300 bg-white rounded text-xs text-slate-700 hover:bg-slate-100 font-bold transition shadow-2xs cursor-pointer"
          >
            {step === 'ward' ? 'Cancel' : '← Back'}
          </button>
          {step !== 'review' ? (
            <button
              type="button"
              onClick={() => setStep(step === 'ward' ? 'rooms' : 'review')}
              disabled={!config.wardName.trim() && step === 'ward'}
              className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-1.5 rounded text-xs font-bold shadow-xs disabled:opacity-40 transition cursor-pointer"
            >
              Continue →
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCreate}
              disabled={saving}
              className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-1.5 rounded text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50 transition cursor-pointer"
            >
              {saving ? (
                <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Creating...</>
              ) : (
                <><CheckCircle size={14} /> Create Ward</>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Add Room Modal (OP/IP Theme)
// ─────────────────────────────────────────────────────────────────────────────
function AddRoomModal({ wardId, onClose, onDone }: { wardId: string; onClose: () => void; onDone: () => void }) {
  const [roomNumber, setRoomNumber] = useState('');
  const [roomType, setRoomType] = useState('GENERAL');
  const [bedCount, setBedCount] = useState(2);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const handleCreate = async () => {
    if (!roomNumber.trim()) { setError('Room number is required'); return; }
    setSaving(true);
    try {
      const roomRes = await fetch('/api/wards/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wardId, roomNumber, roomType }),
      });
      if (!roomRes.ok) throw new Error('Failed to create room');
      const createdRoom = await roomRes.json();

      for (let b = 1; b <= bedCount; b++) {
        await fetch('/api/wards/beds', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomId: createdRoom.id, bedNumber: `${roomNumber}-${b}` }),
        });
      }
      onDone();
    } catch (e: any) {
      setError(e.message || 'Failed to add room');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200 font-sans">
      <div className="bg-white rounded border border-slate-300 w-full max-w-md shadow-2xl overflow-hidden my-auto">
        <div className="h-1 w-full bg-teal-600 flex-shrink-0" />

        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-[#f8fafc]">
          <div className="flex items-center gap-2">
            <Building size={16} className="text-teal-700" />
            <h3 className="font-bold text-slate-900 text-sm">Add Room to Ward</h3>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition flex items-center justify-center cursor-pointer"
            title="Close"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-5 bg-white space-y-3.5">
          {error && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 rounded p-2 border border-rose-300 flex items-center gap-1.5">
              <AlertCircle size={13} className="shrink-0" />
              <span>{error}</span>
            </p>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Room Number *</label>
            <input
              type="text"
              placeholder="e.g. 105"
              value={roomNumber}
              onChange={e => setRoomNumber(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-bold shadow-2xs"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Room Type</label>
              <select
                value={roomType}
                onChange={e => setRoomType(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-medium shadow-2xs cursor-pointer"
              >
                <option value="GENERAL">General</option>
                <option value="ICU">ICU</option>
                <option value="PRIVATE">Private</option>
                <option value="DELUXE">Deluxe</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Number of Beds</label>
              <input
                type="number"
                min={1}
                max={20}
                value={bedCount}
                onChange={e => setBedCount(parseInt(e.target.value) || 1)}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-bold text-center shadow-2xs"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-[#f8fafc] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 border border-slate-300 bg-white rounded text-xs text-slate-700 hover:bg-slate-100 font-bold transition shadow-2xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleCreate}
            disabled={saving}
            className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-1.5 rounded text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50 transition cursor-pointer"
          >
            {saving ? <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Adding...</> : <><Plus size={13} /> Add Room</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Confirm Delete Modal (OP/IP Theme)
// ─────────────────────────────────────────────────────────────────────────────
function ConfirmDeleteModal({ title, message, onConfirm, onCancel, deleting }: { title: string; message: string; onConfirm: () => void; onCancel: () => void; deleting?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center z-[60] p-2 sm:p-4 animate-in fade-in duration-200 font-sans">
      <div className="bg-white rounded border border-slate-300 w-full max-w-sm shadow-2xl overflow-hidden my-auto p-5 space-y-3">
        <h3 className="font-bold text-base text-slate-900">{title}</h3>
        <p className="text-slate-600 text-xs leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 rounded text-xs font-bold hover:bg-slate-100 transition disabled:opacity-50 cursor-pointer shadow-2xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-1.5 rounded text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50 transition cursor-pointer"
          >
            {deleting ? <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Deleting...</> : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Ward Card (OP/IP Theme)
// ─────────────────────────────────────────────────────────────────────────────
// Edit Ward Modal
// ─────────────────────────────────────────────────────────────────────────────
function EditWardModal({
  ward,
  wardTypes,
  onClose,
  onDone,
}: {
  ward: Ward;
  wardTypes: WardTypeItem[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState({
    wardName: ward.wardName || '',
    wardType: ward.wardType || 'GENERAL',
    dailyRoomCharge: String(ward.dailyRoomCharge ?? ''),
    dailyNursingCharge: String(ward.dailyNursingCharge ?? 0),
    dailyBioMedicalCharge: String(ward.dailyBioMedicalCharge ?? 0),
    description: ward.description || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.wardName.trim() || !form.dailyRoomCharge) {
      toast.error('Ward name and daily charge are required');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/wards/${ward.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wardName: form.wardName.trim(),
          wardType: form.wardType,
          dailyRoomCharge: parseFloat(form.dailyRoomCharge) || 0,
          dailyNursingCharge: parseFloat(form.dailyNursingCharge) || 0,
          dailyBioMedicalCharge: parseFloat(form.dailyBioMedicalCharge) || 0,
          description: form.description.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || 'Failed to update ward');
        return;
      }
      toast.success(`Updated ward "${form.wardName.trim()}"`);
      onDone();
    } catch {
      toast.error('Failed to update ward');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg border border-slate-300 shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-[#f8fafc] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
              <Pencil size={14} />
            </div>
            <h3 className="text-sm font-black text-slate-900">Edit Ward — {ward.wardName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-200/60 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Ward Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={form.wardName}
              onChange={(e) => setForm((f) => ({ ...f, wardName: e.target.value }))}
              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 font-medium"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Ward Type <span className="text-rose-600">*</span>
              </label>
              <select
                value={form.wardType}
                onChange={(e) => setForm((f) => ({ ...f, wardType: e.target.value }))}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 font-medium cursor-pointer"
              >
                {wardTypes.map((wt) => (
                  <option key={wt.key} value={wt.key}>
                    {wt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Daily Room Charge (₹) <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.dailyRoomCharge}
                onChange={(e) => setForm((f) => ({ ...f, dailyRoomCharge: e.target.value }))}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 font-medium font-mono"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Nursing Charge / Day (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 700"
                value={form.dailyNursingCharge}
                onChange={(e) => setForm((f) => ({ ...f, dailyNursingCharge: e.target.value }))}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 font-medium font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Bio Medical Charge / Day (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 250"
                value={form.dailyBioMedicalCharge}
                onChange={(e) => setForm((f) => ({ ...f, dailyBioMedicalCharge: e.target.value }))}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 font-medium font-mono"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Description (Optional)</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 font-medium resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
function WardCard({ ward, wardTypes, onDelete, onRefresh }: { ward: Ward; wardTypes: WardTypeItem[]; onDelete: () => void; onRefresh: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [showEditWard, setShowEditWard] = useState(false);

  const totalBeds = ward.rooms.reduce((s, r) => s + r.beds.length, 0);
  const occupiedBeds = ward.rooms.reduce((s, r) => s + r.beds.filter(b => b.status === 'OCCUPIED').length, 0);
  const availableBeds = ward.rooms.reduce((s, r) => s + r.beds.filter(b => b.status === 'AVAILABLE').length, 0);
  const pct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
  const style = getWardStyle(ward.wardType);

  return (
    <div className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden">
      {showAddRoom && (
        <AddRoomModal wardId={ward.id} onClose={() => setShowAddRoom(false)} onDone={() => { setShowAddRoom(false); onRefresh(); }} />
      )}
      {showEditWard && (
        <EditWardModal ward={ward} wardTypes={wardTypes} onClose={() => setShowEditWard(false)} onDone={() => { setShowEditWard(false); onRefresh(); }} />
      )}

      {/* Ward Header */}
      <div className="p-4 border-b border-slate-200 bg-[#f8fafc]">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3.5">
             <div className="p-2.5 rounded bg-white border border-slate-200 text-teal-700 shadow-2xs">
                <Building size={22} />
             </div>
             <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <h3 className="font-bold text-base text-slate-900">{ward.wardName}</h3>
                  <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border font-bold ${style.badge}`}>{ward.wardType}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                   <span className="font-bold text-teal-800">{formatCurrency(parseFloat(ward.dailyRoomCharge))}/day</span>
                   {Number(ward.dailyNursingCharge || 0) > 0 && (
                     <>
                       <span>•</span>
                       <span className="font-semibold text-indigo-700">Nursing: {formatCurrency(Number(ward.dailyNursingCharge))}/day</span>
                     </>
                   )}
                   {Number(ward.dailyBioMedicalCharge || 0) > 0 && (
                     <>
                       <span>•</span>
                       <span className="font-semibold text-amber-700">Bio Medical: {formatCurrency(Number(ward.dailyBioMedicalCharge))}/day</span>
                     </>
                   )}
                   <span>•</span>
                   <span>{ward.rooms.length} Rooms</span>
                   <span>•</span>
                   <span>{totalBeds} Beds</span>
                </div>
             </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
               onClick={() => setShowEditWard(true)}
               className="p-1.5 text-slate-600 hover:text-teal-700 hover:bg-teal-50 border border-slate-300 rounded transition cursor-pointer shadow-2xs"
               title="Edit Ward"
            >
               <Pencil size={15} />
            </button>
            <button
               onClick={() => { setExpanded(true); setShowAddRoom(true); }}
               className="p-1.5 text-teal-700 hover:bg-teal-50 border border-slate-300 rounded transition cursor-pointer shadow-2xs"
               title="Add Room"
            >
               <Plus size={16} />
            </button>
            <button
              onClick={onDelete}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-300 rounded transition cursor-pointer shadow-2xs"
              title="Delete Ward"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {/* Occupancy bar */}
        {totalBeds > 0 && (
          <div className="mt-3.5">
            <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1.5">
              <span className="font-bold text-slate-700">{pct}% Ward Occupancy</span>
              <span className="text-[11px] font-bold text-emerald-700">{availableBeds} Beds Available</span>
            </div>
            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Actions row */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-t border-slate-200">
        <button
          onClick={() => setExpanded(v => !v)}
          className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-teal-700 transition cursor-pointer"
        >
          {expanded ? <ChevronUp size={14} className="text-teal-700" /> : <ChevronDown size={14} className="text-slate-500" />}
          <span>{expanded ? 'Hide Rooms' : `View ${ward.rooms.length} Room${ward.rooms.length !== 1 ? 's' : ''}`}</span>
        </button>
        <button
          onClick={() => { setExpanded(true); setShowAddRoom(true); }}
          className="flex items-center gap-1 text-xs bg-white border border-slate-300 hover:border-teal-500 hover:text-teal-700 px-2.5 py-1 rounded font-bold text-slate-700 shadow-2xs transition cursor-pointer"
        >
          <Plus size={12} /> Add Room
        </button>
      </div>

      {/* Room List */}
      {expanded && (
        <div className="p-3.5 border-t border-slate-200 bg-slate-50/50 space-y-3">
          {ward.rooms.length === 0 ? (
            <div className="text-center py-8 bg-white border border-slate-200 rounded shadow-2xs">
              <Building className="mx-auto text-slate-300 mb-2" size={26} />
              <p className="text-xs text-slate-500 font-medium">No rooms configured in this ward</p>
            </div>
          ) : (
            ward.rooms.map(room => <VisualRoom key={room.id} room={room} onRefresh={onRefresh} />)
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Visual Room Component (OP/IP Theme)
// ─────────────────────────────────────────────────────────────────────────────
function VisualRoom({ room, onRefresh }: { room: Room; onRefresh: () => void }) {
  const [newBed, setNewBed] = useState('');
  const [updating, setUpdating] = useState<string | null>(null);
  const [bedToDelete, setBedToDelete] = useState<string | null>(null);
  const [deletingBed, setDeletingBed] = useState(false);

  const handleAddBed = async () => {
    if (!newBed.trim()) return;
    await fetch('/api/wards/beds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId: room.id, bedNumber: newBed }),
    });
    setNewBed('');
    onRefresh();
  };

  const handleToggle = async (bed: BedModel) => {
    if (bed.status === 'OCCUPIED') { toast.error('Cannot change: bed has active admission'); return; }
    const next = bed.status === 'AVAILABLE' ? 'CLEANING' : 'AVAILABLE';
    setUpdating(bed.id);
    try {
      await fetch(`/api/wards/beds/${bed.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      onRefresh();
    } finally { setUpdating(null); }
  };

  const confirmDeleteBed = async () => {
    if (!bedToDelete) return;
    setDeletingBed(true);
    try {
      const res = await fetch(`/api/wards/beds/${bedToDelete}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || 'Failed to delete bed');
        return;
      }
      toast.success('Bed deleted successfully');
      setBedToDelete(null);
      onRefresh();
    } finally {
      setDeletingBed(false);
    }
  };

  const avail = room.beds.filter(b => b.status === 'AVAILABLE').length;

  return (
    <div className="bg-white border border-slate-300 rounded shadow-2xs overflow-hidden">
      {bedToDelete && (
        <ConfirmDeleteModal
          title="Delete Bed?"
          message="Are you sure you want to delete this bed? This cannot be undone."
          onConfirm={confirmDeleteBed}
          onCancel={() => setBedToDelete(null)}
          deleting={deletingBed}
        />
      )}

      {/* Room Header */}
      <div className="flex items-center justify-between bg-[#f8fafc] border-b border-slate-200 px-3.5 py-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="font-bold text-slate-900 text-xs sm:text-sm">Room {room.roomNumber}</h4>
          <span className="text-[10px] bg-white border border-slate-300 px-2 py-0.5 rounded text-slate-700 font-bold uppercase tracking-tight">
            {room.roomType}
          </span>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded border flex items-center gap-1.5 ${
            avail > 0 
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
              : 'bg-rose-50 text-rose-800 border-rose-300'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${avail > 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} />
            {avail} of {room.beds.length} Available
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            placeholder="New Bed #"
            className="h-7 w-24 text-xs bg-white border border-slate-300 rounded px-2 font-bold text-slate-800 focus:border-teal-600 focus:outline-none shadow-2xs"
            value={newBed}
            onChange={e => setNewBed(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddBed()}
          />
          <button
            onClick={handleAddBed}
            className="h-7 px-2.5 flex items-center justify-center gap-1 bg-teal-600 hover:bg-teal-700 text-white rounded transition cursor-pointer text-xs font-bold shadow-2xs"
            title="Add Bed"
          >
            <Plus size={13} />
            <span className="hidden sm:inline">Add</span>
          </button>
        </div>
      </div>

      {/* Bed Grid */}
      <div className="p-3 bg-white">
        {room.beds.length === 0 ? (
          <div className="py-4 text-center border border-dashed border-slate-200 rounded text-xs text-slate-400">
            No beds added to this room yet
          </div>
        ) : (
          <div className="flex flex-wrap gap-2.5 items-center">
            {room.beds.map(bed => {
              const isOccupied = bed.status === 'OCCUPIED';
              const isCleaning = bed.status === 'CLEANING' || bed.status === 'MAINTENANCE';

              return (
                <div
                  key={bed.id}
                  onClick={() => handleToggle(bed)}
                  className={`
                    group relative flex flex-col items-center justify-center w-20 sm:w-22 h-16 rounded border transition-all cursor-pointer select-none shadow-2xs
                    ${isOccupied 
                      ? 'bg-rose-50/80 border-rose-300 text-rose-800 hover:bg-rose-100/70 hover:border-rose-400' 
                      : isCleaning 
                      ? 'bg-amber-50/80 border-amber-300 text-amber-800 hover:bg-amber-100/70 hover:border-amber-400' 
                      : 'bg-white border-slate-300 text-slate-700 hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-800'}
                    ${updating === bed.id ? 'animate-pulse' : ''}
                  `}
                  title={`${bed.bedNumber} - ${bed.status} (Click to toggle status)`}
                >
                  <Bed size={17} fill={isOccupied ? 'currentColor' : 'none'} className={isOccupied ? 'opacity-90' : ''} />
                  <span className="text-[10px] font-bold mt-1 uppercase tracking-tight text-slate-800">{bed.bedNumber}</span>

                  <div
                    className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
                      isOccupied ? 'bg-rose-500' : isCleaning ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  />

                  {!isOccupied && (
                    <button
                      onClick={(e) => { e.stopPropagation(); setBedToDelete(bed.id); }}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-white border border-slate-300 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow-2xs text-slate-400 hover:text-rose-600 z-10 cursor-pointer"
                      title="Delete Bed"
                    >
                      <Trash2 size={9} />
                    </button>
                  )}

                  {bed.assets && bed.assets.length > 0 && (
                    <div className="absolute -bottom-1 right-1 bg-teal-700 text-white text-[8px] px-1 rounded font-bold">
                      {bed.assets.length}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main WardBedOccupancyView
// ─────────────────────────────────────────────────────────────────────────────
export default function WardBedOccupancyView({ onRefreshStats }: { onRefreshStats?: () => void }) {
  const [wards, setWards] = useState<Ward[]>([]);
  const [loading, setLoading] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [wardTypes, setWardTypes] = useState<WardTypeItem[]>(DEFAULT_WARD_TYPES);
  const [showWardTypesModal, setShowWardTypesModal] = useState(false);
  const [newWardTypeInput, setNewWardTypeInput] = useState('');
  const [savingWardTypes, setSavingWardTypes] = useState(false);
  const [wardToDelete, setWardToDelete] = useState<string | null>(null);
  const [deletingWard, setDeletingWard] = useState(false);

  const fetchWardTypes = async () => {
    try {
      const res = await fetch('/api/admin/hospital-settings');
      const json = await res.json();
      if (json.success && Array.isArray(json.data?.ward_types)) {
        setWardTypes(normalizeWardTypes(json.data.ward_types));
      }
    } catch { }
  };

  const saveWardTypesList = async (nextList: WardTypeItem[]): Promise<boolean> => {
    setSavingWardTypes(true);
    try {
      const res = await fetch('/api/admin/hospital-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'ward_types', value: nextList }),
      });
      const json = await res.json();
      if (json.success) {
        setWardTypes(nextList);
        return true;
      }
      toast.error(json.error || 'Failed to save ward types');
      return false;
    } catch {
      toast.error('Failed to save ward types');
      return false;
    } finally {
      setSavingWardTypes(false);
    }
  };

  const handleAddWardType = async (name: string): Promise<WardTypeItem | null> => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const existing = wardTypes.find(wt => wt.label.toLowerCase() === trimmed.toLowerCase() || wt.key.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      toast.info(`Ward Type "${existing.label}" already exists`);
      return existing;
    }
    const newItem: WardTypeItem = { key: trimmed, label: trimmed };
    const ok = await saveWardTypesList([...wardTypes, newItem]);
    if (ok) {
      toast.success(`Ward Type "${trimmed}" added (synced to Doctor Master)`);
      return newItem;
    }
    return null;
  };

  const handleDeleteWardType = async (keyToRemove: string) => {
    if (wardTypes.length <= 1) {
      toast.error('At least one ward type is required');
      return;
    }
    const nextList = wardTypes.filter(wt => wt.key !== keyToRemove);
    const ok = await saveWardTypesList(nextList);
    if (ok) {
      toast.success('Ward Type removed');
    }
  };

  const fetchWards = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch('/api/wards?fresh=true');
      const data = await res.json();
      if (Array.isArray(data)) {
        setWards(data);
        hmsStore.set('ip_wards_list', data, 60000);
      }
      onRefreshStats?.();
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchWardTypes();
    const cached = hmsStore.get<Ward[]>('ip_wards_list');
    if (cached && cached.length > 0) {
      setWards(cached);
      setLoading(false);
      fetchWards(false);
    } else {
      setLoading(true);
      fetchWards(true);
    }
  }, []);

  const handleDeleteWard = async () => {
    if (!wardToDelete) return;
    setDeletingWard(true);
    try {
      await fetch(`/api/wards/${wardToDelete}`, { method: 'DELETE' });
      hmsStore.remove('ip_wards_list');
      toast.success('Ward deleted successfully');
      setWardToDelete(null);
      fetchWards(true);
    } catch (e: any) {
      toast.error('Failed to delete ward');
    } finally {
      setDeletingWard(false);
    }
  };

  const totalBeds = wards.reduce((s, w) => s + w.rooms.reduce((rs, r) => rs + r.beds.length, 0), 0);
  const occupiedBeds = wards.reduce((s, w) => s + w.rooms.reduce((rs, r) => rs + r.beds.filter(b => b.status === 'OCCUPIED').length, 0), 0);
  const availableBeds = wards.reduce((s, w) => s + w.rooms.reduce((rs, r) => rs + r.beds.filter(b => b.status === 'AVAILABLE').length, 0), 0);

  return (
    <div className="space-y-3 font-sans">
      {wardToDelete && (
        <ConfirmDeleteModal
          title="Delete Ward?"
          message="This will permanently delete this ward, including all its rooms and beds. This action cannot be undone."
          onConfirm={handleDeleteWard}
          onCancel={() => setWardToDelete(null)}
          deleting={deletingWard}
        />
      )}

      {showSetup && (
        <SmartSetupModal
          onClose={() => setShowSetup(false)}
          onDone={() => { setShowSetup(false); fetchWards(); }}
          wardTypes={wardTypes}
          onAddWardType={handleAddWardType}
        />
      )}

      {showWardTypesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 rounded-md w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-teal-600 flex items-center justify-center text-white shadow-2xs">
                  <Tag size={15} />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-sm">Manage Ward Types</h2>
                  <p className="text-[11px] text-slate-500 font-medium">Synced with Doctor Master Room Visiting Charges</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWardTypesModal(false)}
                className="w-7 h-7 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 space-y-3 bg-white">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const added = await handleAddWardType(newWardTypeInput);
                  if (added) setNewWardTypeInput('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  placeholder="Enter new ward type (e.g. Semi-Special)"
                  value={newWardTypeInput}
                  onChange={e => setNewWardTypeInput(e.target.value)}
                  className="flex-1 text-xs px-3 py-2 bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500/20 font-medium"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={savingWardTypes || !newWardTypeInput.trim()}
                  className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded disabled:opacity-50 cursor-pointer flex items-center gap-1"
                >
                  <Plus size={13} /> Add
                </button>
              </form>

              <div className="border border-slate-200 rounded divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {wardTypes.map(wt => {
                  const isDefault = DEFAULT_WARD_TYPES.some(d => d.key.toLowerCase() === wt.key.toLowerCase());
                  return (
                    <div key={wt.key} className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">{wt.label}</span>
                        {isDefault && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-semibold">Default</span>
                        )}
                      </div>
                      {!isDefault && (
                        <button
                          type="button"
                          onClick={() => handleDeleteWardType(wt.key)}
                          disabled={savingWardTypes}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                          title="Remove Ward Type"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setShowWardTypesModal(false)}
                className="px-4 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 border border-slate-300 rounded cursor-pointer bg-white"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toolbar / Action Strip matching OP/IP module theme */}
      <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-teal-50 border border-teal-200 rounded text-teal-700">
            <Building size={16} />
          </div>
          <div>
            <h2 className="text-xs font-bold text-slate-800">Hospital Ward & Bed Infrastructure</h2>
            <p className="text-[11px] text-slate-500">Live room allocation, bed occupancy, and facility management</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/infection-control"
            className="bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider shadow-2xs transition"
            title="Record Biomedical Waste weigh-in & HAI device-day counts for Wards"
          >
            <Trash2 size={13} className="text-amber-700" /> Shift BMW Log
          </Link>
          <button
            onClick={() => fetchWards(true)}
            className="p-1.5 text-slate-600 hover:bg-slate-100 border border-slate-300 rounded shadow-2xs transition cursor-pointer"
            title="Refresh Wards"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={() => setShowWardTypesModal(true)}
            className="bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider shadow-2xs transition cursor-pointer"
            title="Create or manage Ward Types (synced to Doctor Master)"
          >
            <Tag size={13} className="text-teal-700" /> Ward Types
          </button>
          <button
            onClick={() => setShowSetup(true)}
            className="bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold uppercase tracking-wider shadow-2xs transition cursor-pointer"
          >
            <Plus size={14} /> Add Ward
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Wards', value: wards.length, color: 'text-slate-900', icon: <Building size={18} className="text-teal-700" />, bg: 'bg-teal-50 border-teal-200' },
          { label: 'Total Beds', value: totalBeds, color: 'text-slate-900', icon: <Bed size={18} className="text-slate-700" />, bg: 'bg-slate-50 border-slate-200' },
          { label: 'Available Beds', value: availableBeds, color: 'text-emerald-700', icon: <CheckCircle size={18} className="text-emerald-700" />, bg: 'bg-emerald-50 border-emerald-200' },
          { label: 'Occupied Beds', value: occupiedBeds, color: 'text-rose-700', icon: <AlertCircle size={18} className="text-rose-700" />, bg: 'bg-rose-50 border-rose-200' },
        ].map(stat => (
          <div key={stat.label} className="bg-white rounded border border-slate-300 shadow-2xs p-3.5 flex items-center gap-3.5">
            <div className={`w-10 h-10 rounded border ${stat.bg} flex items-center justify-center flex-shrink-0`}>
              {stat.icon}
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">{stat.label}</p>
              <p className={`text-2xl font-extrabold ${stat.color} tracking-tight mt-0.5`}>{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Wards Grid */}
      {loading ? (
        <div className="flex justify-center py-16 bg-white border border-slate-300 rounded shadow-2xs">
          <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : wards.length === 0 ? (
        <div className="text-center py-16 bg-white rounded border border-slate-300 shadow-2xs flex flex-col items-center p-6">
          <div className="w-14 h-14 rounded bg-slate-100 flex items-center justify-center mb-3 border border-slate-300">
            <Building className="text-slate-400" size={28} />
          </div>
          <h3 className="text-base font-bold text-slate-900 mb-1">Configure Your Hospital Wards</h3>
          <p className="text-slate-500 text-xs mb-5 max-w-sm mx-auto px-4 text-center">Setup your wards, rooms and beds in one simplified flow to start managing patient admissions.</p>
          <button
            onClick={() => setShowSetup(true)}
            className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2 rounded text-xs font-bold uppercase tracking-wider shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> Add First Ward
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
          {wards.map(ward => (
            <WardCard key={ward.id} ward={ward} wardTypes={wardTypes} onDelete={() => setWardToDelete(ward.id)} onRefresh={() => fetchWards(false)} />
          ))}
        </div>
      )}

      {/* Bottom Status strip */}
      <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 bg-white rounded border border-slate-300 px-4 py-2.5 shadow-2xs">
        <div className="flex items-center gap-5">
          <span className="font-bold text-slate-700">Bed Status:</span>
          {[
            { color: 'bg-emerald-500', label: 'Available' },
            { color: 'bg-rose-500', label: 'Occupied' },
            { color: 'bg-amber-400', label: 'Maintenance / Cleaning' },
          ].map(s => (
            <div key={s.label} className="flex items-center gap-1.5">
              <div className={`w-2.5 h-2.5 rounded-full ${s.color}`} />
              <span className="font-semibold text-slate-700">{s.label}</span>
            </div>
          ))}
        </div>
        <div className="text-slate-500 text-[11px] font-medium">
          Inpatient Wards & Facility Management
        </div>
      </div>
    </div>
  );
}
