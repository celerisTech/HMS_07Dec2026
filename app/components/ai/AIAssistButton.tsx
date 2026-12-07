'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, RefreshCw, Undo2, Key, Check, ExternalLink, X } from 'lucide-react';
import { toast } from 'sonner';

export interface PatientContext {
  age?: string | number;
  gender?: string;
  patientId?: string;
  weight?: string | number;
  bloodPressure?: string;
  saturation?: string | number;
  temperature?: string | number;
}

interface AIAssistButtonProps {
  fieldName: string;
  fieldType: 'CHIEF_COMPLAINT' | 'DIAGNOSIS' | 'SUMMARY' | 'GENERAL';
  currentValue: string;
  patientContext?: PatientContext;
  onApply: (updatedValue: string) => void;
  className?: string;
  compact?: boolean;
}

export default function AIAssistButton({
  fieldName,
  fieldType,
  currentValue,
  patientContext,
  onApply,
  className = '',
  compact = false,
}: AIAssistButtonProps) {
  const [isExpanding, setIsExpanding] = useState(false);
  const [previousValue, setPreviousValue] = useState<string | null>(null);
  const [showKeyPopover, setShowKeyPopover] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Check stored API key on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('hms_gemini_api_key') || '';
      setHasApiKey(Boolean(stored && stored.trim().length > 10));
      setApiKeyInput(stored);
    }
  }, []);

  // Close popover when clicked outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setShowKeyPopover(false);
      }
    };
    if (showKeyPopover) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showKeyPopover]);

  const handleSaveKey = () => {
    const trimmed = apiKeyInput.trim();
    if (typeof window !== 'undefined') {
      if (trimmed) {
        localStorage.setItem('hms_gemini_api_key', trimmed);
        setHasApiKey(true);
        toast.success('Gemini API Key saved! Live AI activated.');
      } else {
        localStorage.removeItem('hms_gemini_api_key');
        setHasApiKey(false);
        toast.info('API Key removed. Reverted to Built-in Engine.');
      }
    }
    setShowKeyPopover(false);
  };

  const handleMakeSentence = async () => {
    const textToExpand = (currentValue || '').trim();
    if (!textToExpand) {
      toast.info(`Please type keywords in ${fieldName} first (e.g. fever 3d, cough, normal bp, tablet prescribed)`);
      return;
    }

    setIsExpanding(true);
    const original = currentValue;

    try {
      const customApiKey = typeof window !== 'undefined' ? localStorage.getItem('hms_gemini_api_key') || undefined : undefined;

      const response = await fetch('/api/ai/clinical-expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToExpand,
          fieldType,
          patientContext,
          customApiKey,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to expand text');
      }

      const generated = (data.data.result || '').trim();
      if (!generated) {
        throw new Error('No expansion generated');
      }

      // Save for Undo
      setPreviousValue(original);

      // Directly update the regular text field!
      onApply(generated);

      if (data.data.mode === 'gemini') {
        toast.success('Expanded to medical sentence (Gemini AI)');
      } else {
        toast.success('Expanded to medical sentence (Built-in Engine)');
      }
    } catch (err: any) {
      console.error('Error expanding sentence:', err);
      toast.error(err.message || 'Failed to expand sentence');
    } finally {
      setIsExpanding(false);
    }
  };

  const handleUndo = () => {
    if (previousValue !== null) {
      onApply(previousValue);
      setPreviousValue(null);
      toast.info('Reverted to original keywords');
    }
  };

  return (
    <div className={`relative inline-flex items-center gap-1.5 ${className}`}>
      {/* Undo Button (Visible if expanded) */}
      {previousValue !== null && (
        <button
          type="button"
          onClick={handleUndo}
          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-all cursor-pointer shadow-2xs"
          title="Revert back to shorthand keywords"
        >
          <Undo2 className="w-3 h-3" />
          <span>Undo</span>
        </button>
      )}

      {/* Main Make Sentence Button (Expands directly inside regular text field) */}
      <button
        type="button"
        onClick={handleMakeSentence}
        disabled={isExpanding}
        className={`group inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer shadow-2xs border ${
          isExpanding
            ? 'bg-indigo-100 text-indigo-500 border-indigo-200 cursor-wait'
            : 'bg-gradient-to-r from-indigo-50 to-purple-50 hover:from-indigo-100 hover:to-purple-100 text-indigo-700 border-indigo-200 hover:border-indigo-300 hover:shadow-xs active:scale-95'
        }`}
        title={`Expand keywords in ${fieldName} into a complete clinical sentence`}
      >
        {isExpanding ? (
          <>
            <RefreshCw className="w-3 h-3 text-indigo-600 animate-spin" />
            <span>Expanding...</span>
          </>
        ) : (
          <>
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 transition-transform group-hover:rotate-12 group-hover:scale-110" />
            <span>Make Sentence</span>
          </>
        )}
      </button>

      {/* Small Key / Settings Icon */}
      <button
        type="button"
        onClick={() => setShowKeyPopover(!showKeyPopover)}
        className={`p-1 rounded-md text-[10px] transition-colors cursor-pointer border ${
          hasApiKey
            ? 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
            : 'text-slate-400 bg-slate-50 border-slate-200 hover:text-slate-700 hover:bg-slate-100'
        }`}
        title={hasApiKey ? 'Google Gemini AI active (click to manage key)' : 'Built-in Engine active (click to add free Gemini key)'}
      >
        <Key className="w-3 h-3" />
      </button>

      {/* Inline Key Setup Popover */}
      {showKeyPopover && (
        <div
          ref={popoverRef}
          className="absolute right-0 top-full mt-1.5 z-50 w-72 p-3 bg-white border border-slate-200 rounded-xl shadow-xl text-xs space-y-2 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Key className="w-3 h-3 text-indigo-600" />
              Gemini API Key (Optional)
            </span>
            <button
              type="button"
              onClick={() => setShowKeyPopover(false)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[11px] text-slate-500 leading-snug">
            Default uses the free built-in engine. Add your free key to use Google Gemini 1.5/2.0 Flash AI.
          </p>

          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="AIzaSy..."
            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-mono focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          />

          <div className="flex items-center justify-between pt-1">
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-[10px] text-indigo-600 hover:underline flex items-center gap-0.5 font-semibold"
            >
              Get Free Key <ExternalLink className="w-2.5 h-2.5" />
            </a>

            <button
              type="button"
              onClick={handleSaveKey}
              className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
            >
              Save Key
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
