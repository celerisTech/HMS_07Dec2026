import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Pill, Edit, Trash2, Calculator, Receipt, FileText, Eye, X, Send, CheckCircle2, Check, Clock, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

interface PrescriptionCardProps {
  prescription: any;
  onEdit: () => void;
  onDelete: () => void;
  onPrescriptionSent?: () => void;
  canEdit: boolean;
}

export default function PrescriptionCard({
  prescription,
  onEdit,
  onDelete,
  onPrescriptionSent,
  canEdit,
}: PrescriptionCardProps) {
  const router = useRouter();
  const [showDetails, setShowDetails] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<string>(prescription.status || 'DRAFT');
  const [sentAtTime, setSentAtTime] = useState<string | null>(prescription.sentAt || null);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    setCurrentStatus(prescription.status || 'DRAFT');
    setSentAtTime(prescription.sentAt || null);
  }, [prescription.status, prescription.sentAt]);

  const items = prescription.items || [];
  const formattedDate = format(new Date(prescription.createdAt), 'dd MMM yyyy');

  const isBilled = !!prescription.billId || !!prescription.billNumber;
  const isSent = currentStatus === 'SENT' || isBilled;

  const formattedSentAt = sentAtTime ? (() => {
    try {
      return format(new Date(sentAtTime), 'dd MMM, hh:mm a');
    } catch {
      return null;
    }
  })() : null;

  const handleSendToPharmacy = async () => {
    if (isSending) return;

    if (isSent && !isBilled) {
      const confirmResend = window.confirm(
        `This prescription was already sent to Hospital Pharmacy${formattedSentAt ? ` on ${formattedSentAt}` : ''}.\n\nDo you want to send it again?`
      );
      if (!confirmResend) return;
    }

    setIsSending(true);
    try {
      const res = await fetch(`/api/op/prescriptions/${prescription.id}/send`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('Prescription sent to Hospital Pharmacy successfully');
        setCurrentStatus('SENT');
        setSentAtTime(data.data?.sentAt || new Date().toISOString());
        if (onPrescriptionSent) {
          onPrescriptionSent();
        }
      } else {
        toast.error(data.error || 'Failed to send prescription');
      }
    } catch (err: any) {
      console.error('Error sending prescription:', err);
      toast.error('Failed to send prescription to pharmacy');
    } finally {
      setIsSending(false);
    }
  };

  // Format medicines in single line
  const medicinesText = items.map((item: any) => {
    const parts = [item.medicineName];
    if (item.dosage) parts.push(item.dosage);
    if (item.frequency) parts.push(item.frequency);
    if (item.duration) parts.push(`(${item.duration})`);
    return parts.join(' - ');
  }).join(' | ');

  const displayText = medicinesText || (prescription.imageUrl ? 'Handwritten Prescription' : 'No medicines');

  return (
    <>
      <div className="bg-slate-50 border border-slate-300 rounded-xl p-3.5 hover:border-slate-400 hover:bg-white transition-all shadow-2xs">
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="p-1 bg-blue-100 text-blue-700 rounded-md border border-blue-300 shadow-2xs">
                <Pill className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-bold text-slate-700">{formattedDate}</span>
              <span className="font-mono text-[10px] text-blue-900 bg-blue-100 border border-blue-300 px-1.5 py-0.2 rounded font-bold">
                {items.length} {items.length === 1 ? 'Med' : 'Meds'}
              </span>

              {/* Sent Status Badge */}
              {isBilled ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full shadow-2xs">
                  <Receipt className="w-3 h-3 text-emerald-600" />
                  Billed ({prescription.billNumber})
                </span>
              ) : isSent ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded-full shadow-2xs">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Sent to Pharmacy {formattedSentAt ? `• ${formattedSentAt}` : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded-full shadow-2xs">
                  <Clock className="w-3 h-3 text-amber-600" />
                  Not Sent
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {prescription.imageUrl && !medicinesText && <FileText className="w-3.5 h-3.5 text-slate-500" />}
              <div className="text-xs text-slate-900 font-semibold line-clamp-1">
                {displayText}
              </div>
            </div>
            {prescription.generalInstructions && (
              <div className="text-[11px] text-slate-600 mt-1 line-clamp-1 italic">
                "{prescription.generalInstructions}"
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={() => setShowDetails(true)}
              className="flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg transition-colors text-xs font-bold shadow-2xs cursor-pointer"
              title="View Details"
            >
              <Eye className="w-3.5 h-3.5 text-blue-600" />
              View
            </button>

            {isBilled ? (
              <span
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-500 border border-slate-200 rounded-lg text-xs font-semibold shadow-2xs cursor-default"
                title={`Already billed with invoice ${prescription.billNumber}`}
              >
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Billed
              </span>
            ) : isSent ? (
              <button
                onClick={handleSendToPharmacy}
                disabled={isSending}
                className="flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded-lg transition-colors text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50"
                title={`Prescription already sent to Pharmacy ${formattedSentAt ? `on ${formattedSentAt}` : ''}. Click to resend.`}
              >
                {isSending ? (
                  <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <span>Sent</span>
              </button>
            ) : (
              <button
                onClick={handleSendToPharmacy}
                disabled={isSending}
                className="flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                title="Send Prescription to Pharmacy"
              >
                {isSending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Send</span>
              </button>
            )}

            {canEdit && (
              <>
                <button
                  onClick={onEdit}
                  className="p-1.5 bg-white hover:bg-blue-50 text-blue-700 border border-slate-300 rounded-lg transition-colors shadow-2xs cursor-pointer"
                  title="Edit prescription"
                >
                  <Edit className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={onDelete}
                  className="p-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-slate-300 rounded-lg transition-colors shadow-2xs cursor-pointer"
                  title="Delete prescription"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Details Modal */}
      {showDetails && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200" onClick={() => setShowDetails(false)}>
          <div className="bg-slate-100 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden relative border border-slate-300 animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
            {/* Top Ribbon */}
            <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500" />

            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-300 bg-slate-200/90">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg border border-blue-300 shadow-2xs">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Prescription Details - {formattedDate}
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium">Hospital Pharmacy Medication Order</p>
                </div>
              </div>
              <button
                onClick={() => setShowDetails(false)}
                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-5 space-y-4">
              {/* Medicine List */}
              {items.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Prescribed Medicines</h4>
                  <div className="bg-slate-200/90 rounded-xl border border-slate-300 overflow-hidden shadow-2xs">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-200 border-b border-slate-300 divide-x divide-slate-300 text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                        <tr>
                          <th className="px-3 py-2 w-10 text-center">#</th>
                          <th className="px-3 py-2">Medicine Name</th>
                          <th className="px-3 py-2 w-24">Dosage</th>
                          <th className="px-3 py-2 w-28">Timing / Frequency</th>
                          <th className="px-3 py-2 w-24">Duration</th>
                          <th className="px-3 py-2">Instructions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {items.map((item: any, idx: number) => (
                          <tr key={idx} className="hover:bg-blue-50/50 divide-x divide-slate-200">
                            <td className="px-3 py-2 text-center font-mono font-bold text-slate-500">{idx + 1}</td>
                            <td className="px-3 py-2 font-bold text-slate-900">{item.medicineName}</td>
                            <td className="px-3 py-2 font-semibold text-slate-800">{item.dosage || '-'}</td>
                            <td className="px-3 py-2 font-medium text-slate-700">
                              {item.frequency || ''} {item.beforeAfterFood ? `(${item.beforeAfterFood})` : ''}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-700">{item.duration || '-'}</td>
                            <td className="px-3 py-2 text-slate-600 truncate max-w-xs">{item.instructions || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* General Instructions */}
              {prescription.generalInstructions && (
                <div className="bg-white p-3.5 rounded-xl border border-slate-300 shadow-2xs space-y-1">
                  <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">General Instructions</h4>
                  <p className="text-xs text-slate-800 bg-slate-50 p-2.5 rounded-lg border border-slate-200 italic">
                    "{prescription.generalInstructions}"
                  </p>
                </div>
              )}

              {/* Attached Image */}
              {prescription.imageUrl && (
                <div className="bg-white p-3.5 rounded-xl border border-slate-300 shadow-2xs space-y-2">
                  <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Handwritten Prescription Attachment</h4>
                  <div className="bg-slate-100 p-2 rounded-xl flex items-center justify-center border border-slate-200">
                    <img
                      src={prescription.imageUrl}
                      alt="Handwritten prescription attachment"
                      className="max-w-full max-h-[400px] object-contain shadow-xs rounded bg-white"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-300 bg-slate-200/90 flex justify-between items-center">
              {!isBilled && (
                <button
                  onClick={async () => {
                    await handleSendToPharmacy();
                    setShowDetails(false);
                  }}
                  disabled={isSending}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50 ${
                    isSent 
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20' 
                      : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20'
                  }`}
                >
                  {isSending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isSent ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{isSent ? 'Sent to Pharmacy (Resend)' : 'Send Prescription'}</span>
                </button>
              )}
              {isBilled && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold">
                  <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                  Already Billed ({prescription.billNumber})
                </span>
              )}
              <button
                onClick={() => setShowDetails(false)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-300 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
