import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

interface ConfirmDialogProps {
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    onCancel?: () => void;
    onClose?: () => void;
    isDestructive?: boolean;
    variant?: 'danger' | 'warning' | 'info' | 'destructive' | string;
    isLoading?: boolean;
    confirmText?: string;
    cancelText?: string;
    showCancel?: boolean;
}

export default function ConfirmDialog({
    isOpen,
    title,
    message,
    onConfirm,
    onCancel,
    onClose,
    isDestructive = true,
    variant,
    isLoading = false,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    showCancel = true
}: ConfirmDialogProps) {
    const handleCancel = onCancel || onClose;
    const isDanger = variant ? (variant === 'danger' || variant === 'destructive') : isDestructive;
    const isWarning = variant === 'warning';
    React.useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showCancel && handleCancel) {
                    handleCancel();
                } else {
                    onConfirm();
                }
            }
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, handleCancel, onConfirm, showCancel]);

    if (!isOpen) return null;

    return (
        <div
            onClick={(e) => {
                e.stopPropagation();
                if (e.target === e.currentTarget && showCancel && handleCancel) handleCancel();
            }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center z-[100] p-4 animate-in fade-in duration-150 font-sans"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded border border-slate-300 w-full max-w-md shadow-2xl overflow-hidden relative animate-in zoom-in-95 duration-150"
            >
                {/* Header */}
                <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <span
                            className={`p-1 rounded border shrink-0 ${
                                isDanger
                                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                                    : isWarning
                                        ? 'bg-amber-50 border-amber-200 text-amber-700'
                                        : 'bg-teal-50 border-teal-200 text-teal-700'
                            }`}
                        >
                            {isDanger || isWarning ? (
                                <AlertTriangle size={14} strokeWidth={2.5} />
                            ) : variant === 'info' ? (
                                <Info size={14} strokeWidth={2.5} />
                            ) : (
                                <CheckCircle2 size={14} strokeWidth={2.5} />
                            )}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900 truncate">{title}</h3>
                    </div>
                    {showCancel && handleCancel && (
                        <button
                            type="button"
                            onClick={handleCancel}
                            disabled={isLoading}
                            className="text-slate-400 hover:text-slate-700 p-1 hover:bg-slate-200/70 rounded cursor-pointer transition-colors"
                            title="Close (Esc)"
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>

                {/* Body */}
                <div className="px-4 py-4">
                    <p className="text-slate-600 text-xs leading-relaxed whitespace-pre-wrap">{message}</p>
                </div>

                {/* Footer */}
                <div className="bg-slate-50 border-t border-slate-200 px-4 py-2.5 flex justify-end gap-2">
                    {showCancel && handleCancel && (
                        <button
                            type="button"
                            onClick={handleCancel}
                            disabled={isLoading}
                            className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 rounded text-xs font-semibold hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                            {cancelText}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={isLoading}
                        className={`px-4 py-1.5 rounded text-xs font-bold text-white shadow-2xs flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer ${
                            isDanger
                                ? 'bg-rose-600 hover:bg-rose-700'
                                : isWarning
                                    ? 'bg-amber-600 hover:bg-amber-700'
                                    : 'bg-teal-700 hover:bg-teal-800'
                        }`}
                    >
                        {isLoading && (
                            <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        )}
                        {isLoading ? 'Processing...' : confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}
