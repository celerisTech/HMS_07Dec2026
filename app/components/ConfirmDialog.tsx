import React from 'react';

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
        <div onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget && showCancel && handleCancel) handleCancel(); }} className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
            <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6 relative animate-in zoom-in-95 duration-200">
                <h3 className="font-bold text-lg text-gray-900 mb-2">{title}</h3>
                <p className="text-gray-600 text-sm mb-6 whitespace-pre-wrap">{message}</p>
                <div className="flex justify-end gap-3">
                    {showCancel && handleCancel && (
                        <button
                            type="button"
                            onClick={handleCancel}
                            disabled={isLoading}
                            className="px-4 py-2 border border-gray-200 text-gray-600 rounded-xl text-sm font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                            {cancelText}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={isLoading}
                        className={`px-5 py-2 rounded-xl text-sm font-semibold shadow-md flex items-center gap-2 disabled:opacity-50 transition-all active:scale-95 cursor-pointer ${isDanger
                                ? 'bg-red-600 text-white hover:bg-red-700'
                                : 'btn-gradient-primary text-white'
                            }`}
                    >
                        {isLoading && (
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        )}
                        {isLoading ? 'Processing...' : confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}
