'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, Clock, User, FileText, ArrowRight,
  Filter, RefreshCw, AlertCircle, CheckCircle, Database, ArrowUpDown
} from 'lucide-react';
import { formatDate } from '@/lib/utils/format';

interface AuditLog {
  id: string;
  patientId: string;
  admissionId: string | null;
  module: string;
  action: string;
  fieldChanged: string | null;
  oldValue: string | null;
  newValue: string | null;
  performedBy: string;
  userRole: string | null;
  ipAddress: string | null;
  timestamp: string;
}

export default function ClinicalAuditTab({
  admissionId,
  admission
}: {
  admissionId: string;
  admission: any;
}) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedModule, setSelectedModule] = useState('ALL');

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const patientId = admission?.patientId || '';
      let url = `/api/clinical/audit-logs?admissionId=${admissionId}&patientId=${patientId}&limit=100`;
      if (selectedModule !== 'ALL') {
        url += `&module=${selectedModule}`;
      }
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setLogs(data.data || []);
        }
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [admissionId, selectedModule]);

  const getActionColor = (action: string) => {
    switch (action.toUpperCase()) {
      case 'CREATE':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'UPDATE':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'DELETE':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'SIGN':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const MODULES = ['ALL', 'CONSENT', 'RISK_ASSESSMENT', 'DISCHARGE', 'DIAGNOSIS', 'VITALS', 'MEDICATION', 'NOTES'];

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="bg-white border border-slate-200 p-4 rounded-none shadow-2xs flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-blue-600" size={18} />
            <h2 className="text-base font-bold text-slate-900">
              NABH Clinical Audit Trail
            </h2>
            <span className="text-[10px] px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 font-bold uppercase tracking-wider">
              NABH IMS.4 Compliant
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Immutable chronological logging of all clinical entries, electronic consents, assessments, and chart alterations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Module Filter */}
          <div className="flex items-center gap-1">
            <Filter size={13} className="text-slate-400" />
            <select
              value={selectedModule}
              onChange={e => setSelectedModule(e.target.value)}
              className="text-xs font-semibold bg-white border border-slate-300 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {MODULES.map(m => (
                <option key={m} value={m}>{m.replace('_', ' ')}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="p-1.5 border border-slate-300 hover:bg-slate-50 text-slate-600 transition"
            title="Refresh Audit Trail"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Audit Log Timeline / Table */}
      <div className="bg-white border border-slate-200 rounded-none shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">
            <RefreshCw size={18} className="animate-spin mx-auto mb-2 text-blue-600" />
            Fetching forensic clinical audit records...
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            <Database size={24} className="mx-auto mb-2 text-slate-300" />
            No audit records found matching criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse divide-x divide-slate-200">
              <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold uppercase tracking-wider text-[11px] select-none sticky top-0 z-10 shadow-2xs divide-x divide-slate-200">
                <tr>
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Timestamp</span>
                      <ArrowUpDown size={8} className="opacity-40" />
                    </div>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Module</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Action</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Field / Entity</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Modification Details</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Clinician / User</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">IP Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {logs.map((log, idx) => (
                  <tr
                    key={log.id}
                    className={`divide-x divide-slate-200 transition-colors ${
                      idx % 2 === 0 ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-3 font-mono font-medium text-slate-700 whitespace-nowrap">
                      {formatDate(log.timestamp)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {log.module}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 font-bold border rounded-none ${getActionColor(log.action)}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                      {log.fieldChanged || '—'}
                    </td>
                    <td className="px-4 py-3 max-w-sm">
                      {log.oldValue && log.newValue ? (
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          <span className="text-rose-600 line-through truncate max-w-[120px]" title={log.oldValue}>
                            {log.oldValue}
                          </span>
                          <ArrowRight size={11} className="text-slate-400 shrink-0" />
                          <span className="text-emerald-700 font-bold truncate max-w-[140px]" title={log.newValue}>
                            {log.newValue}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-600 font-mono text-[11px] truncate block max-w-xs" title={log.newValue || ''}>
                          {log.newValue || log.oldValue || 'Record modified'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-bold text-slate-800">{log.performedBy}</div>
                      <div className="text-[10px] text-slate-400">{log.userRole || 'STAFF'}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-400 text-[10px] whitespace-nowrap">
                      {log.ipAddress || '127.0.0.1'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
