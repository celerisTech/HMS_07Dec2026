'use client';

import React from 'react';
import { X, Pill, IndianRupee, User, Stethoscope, FileText, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';

interface MedicationItemsModalProps {
    isOpen: boolean;
    onClose: () => void;
    request: any | null;
    onCollectPayment?: (request: any) => void;
}

export default function MedicationItemsModal({
    isOpen,
    onClose,
    request,
    onCollectPayment
}: MedicationItemsModalProps) {
    if (!isOpen || !request) return null;

    let parsedData: any = {};
    try {
        if (request.opVisitData) {
            parsedData = typeof request.opVisitData === 'string'
                ? JSON.parse(request.opVisitData)
                : request.opVisitData;
        }
    } catch (e) {
        console.error('Failed to parse opVisitData:', e);
    }

    const items: any[] = Array.isArray(parsedData.items) ? parsedData.items : [];
    const salesBillNo = parsedData.salesBillNo || request.notes?.match(/Sales Bill:\s*([A-Za-z0-9-]+)/i)?.[1] || 'Draft Bill';
    const purchaseOrder = parsedData.purchaseOrder || request.notes?.match(/PO:\s*([A-Za-z0-9-]+)/i)?.[1] || '';
    const grandTotal = Number(parsedData.grandTotal || request.amount || 0);
    const subtotal = Number(parsedData.subtotal || 0);
    const totalTax = Number(parsedData.totalTax || 0);
    const roundOff = Number(parsedData.roundOff || 0);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
            <div className="bg-white rounded-none border border-slate-300 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="px-5 py-3.5 bg-gradient-to-r from-blue-700 via-blue-800 to-indigo-900 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-none bg-white/15 flex items-center justify-center border border-white/20">
                            <Pill className="w-4 h-4 text-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="font-bold text-sm tracking-wide">Prescription Tablets & Medicine Details</h3>
                                <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-white/20 text-white border border-white/30">
                                    {request.status}
                                </span>
                            </div>
                            <p className="text-[11px] text-blue-200">
                                Request No: <span className="font-mono font-bold text-white">{request.requestNumber}</span>
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-white/80 hover:text-white p-1 hover:bg-white/10 transition cursor-pointer"
                        title="Close"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Patient & Prescription Info Banner */}
                <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Patient</span>
                        <div className="font-bold text-slate-900 truncate flex items-center gap-1 mt-0.5">
                            <User size={13} className="text-blue-600 shrink-0" />
                            <span title={request.patientName}>{request.patientName || 'N/A'}</span>
                        </div>
                        {request.patientId && (
                            <span className="text-[10px] text-slate-500 font-mono">{request.patientId}</span>
                        )}
                    </div>
                    <div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Doctor</span>
                        <div className="font-bold text-slate-900 truncate flex items-center gap-1 mt-0.5">
                            <Stethoscope size={13} className="text-emerald-600 shrink-0" />
                            <span title={request.doctorName}>{request.doctorName || 'Hospital'}</span>
                        </div>
                    </div>
                    <div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Sales Bill Ref</span>
                        <div className="font-mono font-bold text-blue-700 mt-0.5">
                            {salesBillNo}
                        </div>
                    </div>
                    <div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Prescription Ref</span>
                        <div className="font-mono font-bold text-purple-700 mt-0.5">
                            {purchaseOrder || 'N/A'}
                        </div>
                    </div>
                </div>

                {/* Tablets & Medicines Table */}
                <div className="flex-1 overflow-y-auto p-5">
                    {items.length === 0 ? (
                        <div className="text-center py-10 text-slate-500">
                            <Pill size={36} className="mx-auto text-slate-300 mb-2" />
                            <p className="font-medium text-xs">Item breakdown not available</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">Total Amount: {formatCurrency(grandTotal)}</p>
                        </div>
                    ) : (
                        <div className="border border-slate-200 overflow-hidden shadow-2xs">
                            <table className="w-full border-collapse text-left text-xs">
                                <thead className="bg-slate-100 border-b border-slate-200">
                                    <tr className="divide-x divide-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                        <th className="px-2.5 py-2 text-center w-10">#</th>
                                        <th className="px-3 py-2">Medicine / Tablet Name</th>
                                        <th className="px-2.5 py-2 text-center">Qty</th>
                                        <th className="px-2.5 py-2 text-right">Rate</th>
                                        <th className="px-2.5 py-2 text-right">Tax %</th>
                                        <th className="px-2.5 py-2 text-right">Tax (₹)</th>
                                        <th className="px-3 py-2 text-right">Total (₹)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 bg-white">
                                    {items.map((item, index) => {
                                        const isEven = index % 2 === 1;
                                        return (
                                            <tr
                                                key={index}
                                                className={`divide-x divide-slate-200 ${isEven ? 'bg-slate-50/60' : 'bg-white'} hover:bg-blue-50/50`}
                                            >
                                                <td className="px-2.5 py-2 text-center font-mono text-[11px] text-slate-500">
                                                    {index + 1}
                                                </td>
                                                <td className="px-3 py-2">
                                                    <div className="font-bold text-slate-900">
                                                        {item.name || item.item_name || 'Medicine'}
                                                    </div>
                                                    {item.description && (
                                                        <div className="text-[10px] text-slate-500 mt-0.5">
                                                            {item.description}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-2.5 py-2 text-center whitespace-nowrap font-semibold text-slate-800">
                                                    {item.quantity || 0} {item.unit || 'Nos'}
                                                    {item.freeQuantity > 0 && (
                                                        <span className="text-[10px] text-emerald-600 block">+{item.freeQuantity} Free</span>
                                                    )}
                                                </td>
                                                <td className="px-2.5 py-2 text-right whitespace-nowrap font-mono text-slate-700">
                                                    {formatCurrency(item.rate || 0)}
                                                </td>
                                                <td className="px-2.5 py-2 text-right whitespace-nowrap font-mono text-slate-600 text-[11px]">
                                                    {item.taxPercentage || 0}%
                                                </td>
                                                <td className="px-2.5 py-2 text-right whitespace-nowrap font-mono text-slate-600 text-[11px]">
                                                    {formatCurrency(item.taxAmount || 0)}
                                                </td>
                                                <td className="px-3 py-2 text-right whitespace-nowrap font-mono font-bold text-slate-900">
                                                    {formatCurrency(item.total || item.total_amount || 0)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Summary Cards */}
                    <div className="mt-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-3 border-t border-slate-200">
                        <div className="text-xs text-slate-500">
                            Total Items: <span className="font-bold text-slate-900">{items.length}</span> Tablets / Medicines
                        </div>
                        <div className="w-full sm:w-72 bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs">
                            {subtotal > 0 && (
                                <div className="flex justify-between text-slate-600">
                                    <span>Subtotal:</span>
                                    <span className="font-mono">{formatCurrency(subtotal)}</span>
                                </div>
                            )}
                            {totalTax > 0 && (
                                <div className="flex justify-between text-slate-600">
                                    <span>Tax Amount:</span>
                                    <span className="font-mono">{formatCurrency(totalTax)}</span>
                                </div>
                            )}
                            {roundOff !== 0 && (
                                <div className="flex justify-between text-slate-500 text-[11px]">
                                    <span>Round Off:</span>
                                    <span className="font-mono">{roundOff > 0 ? `+${roundOff.toFixed(2)}` : roundOff.toFixed(2)}</span>
                                </div>
                            )}
                            <div className="flex justify-between font-bold text-sm text-slate-900 pt-1 border-t border-slate-200">
                                <span>Grand Total:</span>
                                <span className="font-mono text-blue-700">{formatCurrency(grandTotal)}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="px-5 py-3 bg-slate-100 border-t border-slate-200 flex justify-between items-center">
                    <button
                        onClick={onClose}
                        className="px-4 py-1.5 bg-white hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-300 transition cursor-pointer"
                    >
                        Close
                    </button>
                    {request.status === 'PENDING' && onCollectPayment && (
                        <button
                            onClick={() => {
                                onClose();
                                onCollectPayment(request);
                            }}
                            className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                        >
                            <IndianRupee size={14} />
                            <span>Collect {formatCurrency(grandTotal)}</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
