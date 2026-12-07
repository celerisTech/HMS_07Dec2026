'use client';

import React, { useRef, useEffect } from 'react';
import { ChevronDown, Table } from 'lucide-react';

interface ClinicalRichTextEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  minHeight?: string;
  disabled?: boolean;
}

export default function ClinicalRichTextEditor({
  value,
  onChange,
  placeholder = 'Enter details here...',
  minHeight = '140px',
  disabled = false
}: ClinicalRichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);

  // Sync incoming value to editor content if changed externally
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      if (!editorRef.current.contains(document.activeElement)) {
        editorRef.current.innerHTML = value || '';
      }
    }
  }, [value]);

  const exec = (command: string, arg: string | undefined = undefined) => {
    if (disabled) return;
    document.execCommand(command, false, arg);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleInput = () => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const insertTable = () => {
    const tableHtml = `
      <table style="width:100%; border-collapse:collapse; margin:6px 0; font-size:12px;" border="1">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="padding:4px 8px; border:1px solid #cbd5e1;">Col 1</th>
            <th style="padding:4px 8px; border:1px solid #cbd5e1;">Col 2</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:4px 8px; border:1px solid #cbd5e1;">Data 1</td>
            <td style="padding:4px 8px; border:1px solid #cbd5e1;">Data 2</td>
          </tr>
        </tbody>
      </table><br/>
    `;
    exec('insertHTML', tableHtml);
  };

  return (
    <div className="border border-slate-300 rounded-md overflow-hidden bg-white shadow-2xs text-xs font-sans">
      {/* ── Toolbar Header (Matching Image 1) ── */}
      {!disabled && (
        <div className="bg-[#f8fafc] border-b border-slate-200 px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 select-none text-slate-700">
          {/* Font Family (Image 1: Tahoma dropdown) */}
          <div className="relative">
            <select
              onChange={(e) => exec('fontName', e.target.value)}
              defaultValue="Tahoma"
              className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded px-2.5 py-1 text-xs font-medium focus:outline-none focus:border-slate-400 cursor-pointer shadow-2xs pr-6 appearance-none"
            >
              <option value="Tahoma">Tahoma</option>
              <option value="Arial">Arial</option>
              <option value="Segoe UI">Segoe UI</option>
              <option value="Times New Roman">Times New Roman</option>
              <option value="Courier New">Courier New</option>
            </select>
            <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          </div>

          {/* Font Size (Image 1: 14 dropdown) */}
          <div className="relative">
            <select
              onChange={(e) => exec('fontSize', e.target.value)}
              defaultValue="3"
              className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded px-2.5 py-1 text-xs font-medium focus:outline-none focus:border-slate-400 cursor-pointer shadow-2xs pr-6 appearance-none"
            >
              <option value="1">10</option>
              <option value="2">12</option>
              <option value="3">14</option>
              <option value="4">16</option>
              <option value="5">18</option>
              <option value="6">24</option>
            </select>
            <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          </div>

          {/* Divider */}
          <div className="h-4 w-[1px] bg-slate-300 mx-1" />

          {/* Formatting Buttons: B / U S x² x₂ (Image 1) */}
          <button
            type="button"
            onClick={() => exec('bold')}
            title="Bold (Ctrl+B)"
            className="px-2 py-0.5 rounded text-slate-800 hover:bg-slate-200 font-extrabold text-xs transition-colors cursor-pointer"
          >
            B
          </button>
          <button
            type="button"
            onClick={() => exec('italic')}
            title="Italic (Ctrl+I)"
            className="px-2 py-0.5 rounded text-slate-800 hover:bg-slate-200 italic font-serif text-xs transition-colors cursor-pointer"
          >
            /
          </button>
          <button
            type="button"
            onClick={() => exec('underline')}
            title="Underline (Ctrl+U)"
            className="px-2 py-0.5 rounded text-slate-800 hover:bg-slate-200 underline font-semibold text-xs transition-colors cursor-pointer"
          >
            U
          </button>
          <button
            type="button"
            onClick={() => exec('strikeThrough')}
            title="Strikethrough"
            className="px-2 py-0.5 rounded text-slate-800 hover:bg-slate-200 line-through text-xs transition-colors cursor-pointer"
          >
            S
          </button>
          <button
            type="button"
            onClick={() => exec('superscript')}
            title="Superscript"
            className="px-1.5 py-0.5 rounded text-slate-800 hover:bg-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            x²
          </button>
          <button
            type="button"
            onClick={() => exec('subscript')}
            title="Subscript"
            className="px-1.5 py-0.5 rounded text-slate-800 hover:bg-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            x₂
          </button>

          {/* Divider */}
          <div className="h-4 w-[1px] bg-slate-300 mx-1" />

          {/* Color Picker: A ▾ (Image 1: Yellow highlighted badge) */}
          <label
            title="Text Color"
            className="px-2 py-0.5 bg-[#fef9c3] hover:bg-[#fef08a] text-[#854d0e] border border-[#fde047] rounded text-xs font-extrabold flex items-center gap-0.5 cursor-pointer shadow-2xs transition-colors"
          >
            <span>A</span>
            <ChevronDown size={11} className="text-[#854d0e]" />
            <input
              type="color"
              onChange={(e) => exec('foreColor', e.target.value)}
              defaultValue="#000000"
              className="sr-only"
            />
          </label>

          {/* Lists: ≡ ▾ (Image 1) */}
          <button
            type="button"
            onClick={() => exec('insertUnorderedList')}
            title="Bullet List"
            className="px-2 py-0.5 rounded text-slate-800 hover:bg-slate-200 flex items-center gap-0.5 text-xs font-bold transition-colors cursor-pointer"
          >
            <span>≡</span>
            <ChevronDown size={11} />
          </button>

          {/* Table: ⊞ (Image 1) */}
          <button
            type="button"
            onClick={insertTable}
            title="Insert Table"
            className="px-2 py-0.5 rounded text-slate-800 hover:bg-slate-200 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center"
          >
            <Table size={13} />
          </button>
        </div>
      )}

      {/* ── Content Area (Image 1) ── */}
      <div
        ref={editorRef}
        contentEditable={!disabled}
        onInput={handleInput}
        style={{ minHeight }}
        className={`p-3 text-slate-900 focus:outline-none overflow-y-auto leading-relaxed ${
          disabled ? 'bg-slate-50/70 text-slate-700 cursor-not-allowed' : 'bg-white'
        }`}
        data-placeholder={placeholder}
      />
    </div>
  );
}
