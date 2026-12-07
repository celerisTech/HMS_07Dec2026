'use client';

import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  X, 
  Check, 
  Copy, 
  Settings, 
  Key, 
  RefreshCw, 
  ArrowRight, 
  CheckCircle2, 
  ExternalLink,
  ShieldCheck,
  Stethoscope,
  Info
} from 'lucide-react';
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

interface ClinicalAIAssistModalProps {
  isOpen: boolean;
  onClose: () => void;
  fieldName: string;
  fieldType: 'CHIEF_COMPLAINT' | 'DIAGNOSIS' | 'SUMMARY' | 'GENERAL';
  initialText: string;
  patientContext?: PatientContext;
  onApply: (formattedText: string, mode: 'replace' | 'append') => void;
}

export default function ClinicalAIAssistModal({
  isOpen,
  onClose,
  fieldName,
  fieldType,
  initialText,
  patientContext,
  onApply,
}: ClinicalAIAssistModalProps) {
  const [inputText, setInputText] = useState(initialText || '');
  const [generatedText, setGeneratedText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [storedApiKey, setStoredApiKey] = useState('');
  const [engineInfo, setEngineInfo] = useState<{ mode: string; notice: string } | null>(null);

  // Load API key from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedKey = localStorage.getItem('hms_gemini_api_key') || '';
      setStoredApiKey(savedKey);
      setApiKeyInput(savedKey);
    }
  }, []);

  // Update input text when modal opens with new initialText
  useEffect(() => {
    if (isOpen) {
      setInputText(initialText || '');
      setGeneratedText('');
      setApplied(false);
      setEngineInfo(null);
    }
  }, [isOpen, initialText]);

  if (!isOpen) return null;

  const handleSaveApiKey = () => {
    const trimmed = apiKeyInput.trim();
    if (typeof window !== 'undefined') {
      if (trimmed) {
        localStorage.setItem('hms_gemini_api_key', trimmed);
        setStoredApiKey(trimmed);
        toast.success('Gemini API Key saved! Live AI is now active.');
      } else {
        localStorage.removeItem('hms_gemini_api_key');
        setStoredApiKey('');
        toast.info('API key cleared. System will use Built-in Free Clinical Engine.');
      }
    }
    setShowKeyConfig(false);
  };

  const handleGenerate = async () => {
    if (!inputText.trim()) {
      toast.error('Please enter medical keywords or shorthand to convert.');
      return;
    }

    setIsGenerating(true);
    setApplied(false);

    try {
      const response = await fetch('/api/ai/clinical-expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: inputText.trim(),
          fieldType,
          patientContext,
          customApiKey: storedApiKey || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to process medical notes');
      }

      setGeneratedText(data.data.result || '');
      setEngineInfo({
        mode: data.data.mode,
        notice: data.data.notice || '',
      });

      if (data.data.mode === 'gemini') {
        toast.success('Converted into clinical prose via Gemini AI');
      } else {
        toast.info('Expanded using Built-in Free Clinical Engine');
      }
    } catch (err: any) {
      console.error('AI expand error:', err);
      toast.error(err.message || 'Error communicating with AI service');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    if (!generatedText) return;
    navigator.clipboard.writeText(generatedText);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = (mode: 'replace' | 'append') => {
    if (!generatedText.trim()) return;
    onApply(generatedText.trim(), mode);
    setApplied(true);
    toast.success(mode === 'replace' ? 'Replaced field with approved sentence' : 'Appended to existing notes');
    setTimeout(() => {
      onClose();
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between border-b border-indigo-900/40">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center shadow-inner">
              <Sparkles className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold tracking-tight text-white">Clinical AI Sentence Generator</h3>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                  {fieldName}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Transforms shorthand medical keywords into structured clinical sentences
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowKeyConfig(!showKeyConfig)}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Configure Gemini API Key"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Engine Banner & API Key Setting Collapse */}
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {storedApiKey ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Google Gemini Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Free Built-in Clinical Engine
              </span>
            )}

            {patientContext && (
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500 font-medium border-l border-slate-300 pl-2">
                <Stethoscope className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {[
                    patientContext.gender,
                    patientContext.age ? `${patientContext.age} yrs` : null,
                    patientContext.bloodPressure ? `BP: ${patientContext.bloodPressure}` : null,
                    patientContext.saturation ? `SpO2: ${patientContext.saturation}%` : null
                  ].filter(Boolean).join(' • ')}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowKeyConfig(!showKeyConfig)}
            className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
          >
            <Key className="w-3 h-3" />
            {storedApiKey ? 'Change Gemini Key' : '+ Add Gemini Key (Free)'}
          </button>
        </div>

        {/* API Key Modal / Dropdown Box */}
        {showKeyConfig && (
          <div className="p-4 bg-indigo-50/60 border-b border-indigo-100 text-xs space-y-2 animate-in slide-in-from-top-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-indigo-600" />
                  Google Gemini API Key Setup
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Paste your free key below. It stays in your local browser and activates full Google Gemini 1.5/2.0 Flash AI.
                </p>
              </div>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline bg-white px-2 py-1 rounded border border-indigo-200"
              >
                Get Free Key <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="flex gap-2">
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="AIzaSy..."
                className="flex-1 bg-white border border-indigo-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
              />
              <button
                type="button"
                onClick={handleSaveApiKey}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg cursor-pointer text-xs"
              >
                Save Key
              </button>
              {storedApiKey && (
                <button
                  type="button"
                  onClick={() => { setApiKeyInput(''); localStorage.removeItem('hms_gemini_api_key'); setStoredApiKey(''); setShowKeyConfig(false); toast.info('Key removed. Reverted to Free Engine.'); }}
                  className="px-2 py-1.5 text-red-600 hover:bg-red-50 font-medium rounded-lg text-xs"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Input Section */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <span>1. Medical Keywords / Shorthand</span>
              </label>
              <span className="text-[11px] text-slate-400">
                Example: <code>pt 45M c/o acute chest pain 2h, rad L arm, SOB, h/o HTN DM2</code>
              </span>
            </div>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              rows={3}
              placeholder="Type shorthand keywords (e.g. fever 3d, dry cough, SOB, b/l wheezing)..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:bg-white resize-none"
            />
          </div>

          {/* Action Generate Bar */}
          <div className="flex justify-between items-center pt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Doctor Review Guarantee: Review & approve output before insertion.</span>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating || !inputText.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-500/20 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Converting Terms...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{generatedText ? 'Regenerate Sentence' : 'Convert to Medical Sentences'}</span>
                </>
              )}
            </button>
          </div>

          {/* Output / Review Section */}
          {generatedText && (
            <div className="pt-3 border-t border-slate-200 space-y-2 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>2. Review Generated Medical Sentences (Editable)</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900 font-semibold px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 cursor-pointer"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <textarea
                value={generatedText}
                onChange={(e) => setGeneratedText(e.target.value)}
                rows={4}
                className="w-full bg-emerald-50/40 border border-emerald-300 rounded-xl p-3 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:bg-white resize-y shadow-2xs leading-relaxed"
                placeholder="Doctor can review and edit text here..."
              />

              {engineInfo?.notice && (
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 italic bg-slate-50 p-2 rounded-lg border border-slate-200">
                  <Info className="w-3 h-3 text-indigo-500 shrink-0" />
                  <span>{engineInfo.notice}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {generatedText && (
              <>
                <button
                  type="button"
                  onClick={() => handleApply('append')}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs rounded-xl shadow-2xs transition-all cursor-pointer"
                  title="Appends text to the end of the existing field"
                >
                  Append to Field
                </button>
                <button
                  type="button"
                  onClick={() => handleApply('replace')}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                >
                  {applied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Applied!</span>
                    </>
                  ) : (
                    <>
                      <span>Apply & Insert</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
