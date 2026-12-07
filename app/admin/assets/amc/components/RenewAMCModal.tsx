import { useState, useEffect } from "react";
import { Calendar, X, Package, Users, ShieldCheck, Landmark, CreditCard, CheckCircle2 } from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";

interface RenewAMCModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  asset?: any;
  assetIds?: string[];
}

export default function RenewAMCModal({ isOpen, onClose, onSuccess, asset, assetIds = [] }: RenewAMCModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [providers, setProviders] = useState<any[]>([]);
  const [isLoadingProviders, setIsLoadingProviders] = useState(false);
  
  const [errorDialog, setErrorDialog] = useState<{ isOpen: boolean; title: string; message: string }>({
    isOpen: false,
    title: "",
    message: "",
  });
  
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'Bank'>('Cash');
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [bankLedgers, setBankLedgers] = useState<any[]>([]);
  const [cashLedgers, setCashLedgers] = useState<any[]>([]);

  // Close on Escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isLoading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose, isLoading]);

  useEffect(() => {
    if (isOpen) {
      fetch('/api/cashier/payment-ledgers')
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.ledgers)) {
            const banks = data.ledgers.filter((l: any) => l.ledger_type === 'Bank' || (l.ledger_group && l.ledger_group.toLowerCase().includes('bank')));
            const cash = data.ledgers.filter((l: any) => l.ledger_type === 'Cash' || (l.ledger_group && l.ledger_group.toLowerCase().includes('cash')));
            setBankLedgers(banks);
            setCashLedgers(cash);
            if (banks.length > 0) {
              setSelectedBankId(String(banks[0].id));
            }
          }
        })
        .catch(err => console.error('Error fetching payment ledgers:', err));
    }
  }, [isOpen]);

  const [formData, setFormData] = useState({
    supplierId: asset?.supplierId || "",
    amcVendor: asset?.amcVendor || "",
    amcStartDate: asset?.amcStartDate ? new Date(asset.amcStartDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    amcExpiryDate: asset?.amcExpiryDate ? new Date(asset.amcExpiryDate).toISOString().split('T')[0] : "",
    amcCost: asset?.amcCost || "",
    amcNotes: asset?.amcNotes || "",
  });

  useEffect(() => {
    if (isOpen) {
      fetchProviders();
    }
  }, [isOpen]);

  const fetchProviders = async () => {
    setIsLoadingProviders(true);
    try {
      const response = await fetch("/api/admin/suppliers?entityType=AMC_PROVIDER");
      if (response.ok) {
        setProviders(await response.json());
      }
    } catch (error) {
      console.error("Error fetching providers:", error);
    } finally {
      setIsLoadingProviders(false);
    }
  };

  useEffect(() => {
    if (asset) {
      setFormData({
        supplierId: asset.supplierId || "",
        amcVendor: asset.amcVendor || "",
        amcStartDate: asset.amcStartDate ? new Date(asset.amcStartDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        amcExpiryDate: asset.amcExpiryDate ? new Date(asset.amcExpiryDate).toISOString().split('T')[0] : "",
        amcCost: asset.amcCost || "",
        amcNotes: asset.amcNotes || "",
      });
    }
  }, [asset, isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    
    if (name === "supplierId") {
      const provider = providers.find(p => p.id === value);
      if (provider) {
        setFormData(prev => ({ ...prev, amcVendor: provider.name }));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const idsToRenew = assetIds.length > 0 ? assetIds : (asset ? [asset.id] : []);

    try {
      const response = await fetch(`/api/admin/assets/bulk-renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetIds: idsToRenew,
          ...formData,
          paymentMode,
          paymentLedgerId: paymentMode === 'Bank' ? (selectedBankId ? Number(selectedBankId) : null) : (cashLedgers[0]?.id ? Number(cashLedgers[0].id) : null),
          amcCost: formData.amcCost ? parseFloat(formData.amcCost as string) : null
        })
      });

      if (response.ok) {
        onSuccess();
      } else {
        const data = await response.json();
        setErrorDialog({
          isOpen: true,
          title: "Renewal Failed",
          message: data.error || "Failed to renew AMC",
        });
      }
    } catch (error) {
      console.error("Error renewing AMC:", error);
      setErrorDialog({
        isOpen: true,
        title: "Error",
        message: "An unexpected error occurred while renewing the AMC.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const targetAssetCount = assetIds.length > 0 ? assetIds.length : (asset ? 1 : 0);

  return (
    <div 
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[80] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) onClose();
      }}
    >
      <div className="bg-white rounded-none shadow-2xl w-full max-w-2xl flex flex-col overflow-hidden max-h-[92vh] border border-slate-300 animate-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-300 bg-slate-100/90 flex justify-between items-center flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 text-white rounded-none shadow-sm flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  AMC Contract Renewal
                </h2>
                <span className="px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800 border border-blue-300 shadow-2xs">
                  {targetAssetCount} {targetAssetCount === 1 ? 'Asset' : 'Assets'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-semibold tracking-wide uppercase mt-0.5">
                Allocate items to provider & update terms
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            disabled={isLoading}
            className="p-1.5 hover:bg-slate-200 rounded-none transition-colors text-slate-500 hover:text-slate-800 border border-slate-300 bg-white cursor-pointer shadow-2xs"
            title="Close Modal (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-white">
          
          {/* Target Selection Summary Card */}
          <div className="bg-slate-50 border border-slate-300 p-3 sm:p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-100 text-blue-700 border border-blue-200 flex items-center justify-center flex-shrink-0 font-bold">
              <Package className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Target Selection</span>
                {asset?.assetCode && (
                  <span className="font-mono text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 px-1.5 py-0.2">
                    {asset.assetCode}
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-slate-900 truncate mt-0.5">
                {asset ? (
                  <>
                    <span>{asset.name}</span>
                    {asset.department?.name && (
                      <span className="text-slate-500 font-medium ml-1.5">({asset.department.name})</span>
                    )}
                  </>
                ) : (
                  <span>Bulk renewal for <strong>{assetIds.length}</strong> selected assets</span>
                )}
              </p>
            </div>
          </div>

          <form id="renew-amc-form" onSubmit={handleSubmit} className="space-y-4">
            
            {/* Vendor Selection */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Select AMC Provider <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5">
                  {isLoadingProviders ? "LOADING..." : "FROM LEDGER"}
                </span>
              </div>
              <div className="relative">
                <select
                  name="supplierId"
                  required
                  value={formData.supplierId}
                  onChange={handleChange}
                  className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all cursor-pointer"
                >
                  <option value="">-- Choose Provider from Ledger --</option>
                  {providers.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.accountCode ? `(${p.accountCode})` : '(No Code)'}
                    </option>
                  ))}
                </select>
                <Users className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
            
            {/* Dates Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Contract Start Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  name="amcStartDate"
                  required
                  value={formData.amcStartDate}
                  onChange={handleChange}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Contract Expiry Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  name="amcExpiryDate"
                  required
                  value={formData.amcExpiryDate}
                  onChange={handleChange}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                />
              </div>
            </div>

            {/* Renewal Cost */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Renewal Cost (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500 text-xs">₹</span>
                <input
                  type="number"
                  step="0.01"
                  name="amcCost"
                  required
                  value={formData.amcCost}
                  onChange={handleChange}
                  className="w-full pl-7 pr-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                  placeholder="0.00"
                />
              </div>
            </div>

            {/* Payment Entity Type Selection */}
            <div className="p-3 bg-slate-50 border border-slate-300 space-y-2.5">
              <div className="flex justify-between items-center">
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                  Payment Entity Type <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 border border-emerald-300">
                  BILLING ACCOUNTING
                </span>
              </div>

              {/* Cash vs Bank Toggle Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMode('Cash')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold transition-all border cursor-pointer ${
                    paymentMode === 'Cash'
                      ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode('Bank')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold transition-all border cursor-pointer ${
                    paymentMode === 'Bank'
                      ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5" />
                  Bank Account
                </button>
              </div>

              {/* If Bank Selected: List Down Banks */}
              {paymentMode === 'Bank' && (
                <div className="space-y-1 pt-1 animate-in fade-in duration-150">
                  <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    Select Bank Account <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedBankId}
                    onChange={(e) => setSelectedBankId(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all cursor-pointer"
                  >
                    <option value="">-- Choose Bank Account --</option>
                    {bankLedgers.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.ledger_name} {bank.current_balance ? `(Bal: ₹${Number(bank.current_balance).toLocaleString('en-IN')})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Contract Notes / Terms */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Contract Notes / Terms
              </label>
              <textarea
                name="amcNotes"
                value={formData.amcNotes}
                onChange={handleChange}
                rows={2}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all resize-none"
                placeholder="Specify inclusions, exclusions, service frequency, or specific terms..."
              />
            </div>
          </form>
        </div>

        {/* Modal Footer - Fixed at bottom */}
        <div className="px-5 py-3 border-t border-slate-300 bg-slate-100/90 flex flex-col-reverse sm:flex-row justify-between items-center gap-3 flex-shrink-0">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Unified Contract Management System
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 sm:flex-none px-4 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-200 border border-slate-300 rounded-none transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="renew-amc-form"
              disabled={isLoading}
              className="flex-1 sm:flex-none px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? "Processing..." : "Finalize Renewal"}
            </button>
          </div>
        </div>

      </div>

      <ConfirmDialog
        isOpen={errorDialog.isOpen}
        title={errorDialog.title}
        message={errorDialog.message}
        onConfirm={() => setErrorDialog({ ...errorDialog, isOpen: false })}
        showCancel={false}
        confirmText="OK"
        isDestructive={false}
      />
    </div>
  );
}
