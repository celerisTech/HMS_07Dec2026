'use client';

import React, { useRef, useEffect, useState } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Superscript,
  Subscript,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Table,
  Palette,
  ChevronDown,
  Type,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minHeight?: string;
  className?: string;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write clinical instructions or notes...',
  disabled = false,
  minHeight = '90px',
  className = '',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [selectedFont, setSelectedFont] = useState('Tahoma');
  const [selectedSize, setSelectedSize] = useState('14');
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showAlignMenu, setShowAlignMenu] = useState(false);
  const [alignment, setAlignment] = useState<'left' | 'center' | 'right' | 'justify'>('left');
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const alignMenuRef = useRef<HTMLDivElement>(null);

  // Sync incoming value to editor content if changed externally
  useEffect(() => {
    if (editorRef.current) {
      if (editorRef.current.innerHTML !== (value || '')) {
        editorRef.current.innerHTML = value || '';
      }
    }
  }, [value]);

  // Click outside listener for popover menus
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (colorPickerRef.current && !colorPickerRef.current.contains(e.target as Node)) {
        setShowColorPicker(false);
      }
      if (alignMenuRef.current && !alignMenuRef.current.contains(e.target as Node)) {
        setShowAlignMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInput = () => {
    if (editorRef.current) {
      const html = editorRef.current.innerHTML;
      // If it's just an empty break tag, treat as empty
      if (html === '<br>' || html === '<p><br></p>' || html.trim() === '') {
        onChange('');
      } else {
        onChange(html);
      }
    }
  };

  const exec = (command: string, arg?: string) => {
    if (disabled) return;
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    handleInput();
  };

  const handleFontChange = (font: string) => {
    setSelectedFont(font);
    exec('fontName', font);
  };

  const handleSizeChange = (size: string) => {
    setSelectedSize(size);
    // Maps size roughly to execCommand fontSize (1-7) or wraps in span
    const sizeMap: Record<string, string> = {
      '10': '1',
      '12': '2',
      '14': '3',
      '16': '4',
      '18': '5',
      '20': '6',
      '24': '7',
    };
    exec('fontSize', sizeMap[size] || '3');
  };

  const handleColorPick = (color: string) => {
    exec('foreColor', color);
    setShowColorPicker(false);
  };

  const handleHighlightPick = (color: string) => {
    exec('hiliteColor', color);
    setShowColorPicker(false);
  };

  const handleAlign = (align: 'left' | 'center' | 'right' | 'justify') => {
    setAlignment(align);
    if (align === 'left') exec('justifyLeft');
    if (align === 'center') exec('justifyCenter');
    if (align === 'right') exec('justifyRight');
    if (align === 'justify') exec('justifyFull');
    setShowAlignMenu(false);
  };

  const insertTable = () => {
    if (disabled) return;
    editorRef.current?.focus();
    const tableHtml = `
      <table style="width: 100%; border-collapse: collapse; margin: 8px 0; border: 1px solid #cbd5e1; font-size: 11px;">
        <thead>
          <tr style="background-color: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
            <th style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-weight: bold; color: #1e293b;">Parameter / Test</th>
            <th style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-weight: bold; color: #1e293b;">Clinical Instruction / Target</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border: 1px solid #cbd5e1; padding: 5px 8px; color: #334155;">Test Name</td>
            <td style="border: 1px solid #cbd5e1; padding: 5px 8px; color: #334155;">Fasting 8-10 hrs / Normal</td>
          </tr>
          <tr>
            <td style="border: 1px solid #cbd5e1; padding: 5px 8px; color: #334155;">Special Note</td>
            <td style="border: 1px solid #cbd5e1; padding: 5px 8px; color: #334155;">Priority STAT</td>
          </tr>
        </tbody>
      </table>
      <p><br></p>
    `;
    document.execCommand('insertHTML', false, tableHtml);
    handleInput();
  };

  const fontOptions = ['Tahoma', 'Arial', 'Times New Roman', 'Courier New', 'Segoe UI', 'Verdana', 'Georgia'];
  const sizeOptions = ['10', '12', '14', '16', '18', '20', '24'];
  const colors = [
    { label: 'Black', value: '#0f172a' },
    { label: 'Red', value: '#dc2626' },
    { label: 'Amber', value: '#d97706' },
    { label: 'Green', value: '#16a34a' },
    { label: 'Blue', value: '#2563eb' },
    { label: 'Purple', value: '#7c3aed' },
    { label: 'Teal', value: '#0d9488' },
  ];
  const highlights = [
    { label: 'Yellow', value: '#fef08a' },
    { label: 'Green', value: '#bbf7d0' },
    { label: 'Cyan', value: '#a5f3fc' },
    { label: 'Pink', value: '#fbcfe8' },
    { label: 'None', value: 'transparent' },
  ];

  return (
    <div className={`rich-text-editor border border-slate-300 rounded overflow-hidden bg-white shadow-2xs ${className}`}>
      {/* ── Toolbar matching Image 1 ── */}
      <div className="bg-slate-100 border-b border-slate-300 p-1 flex items-center gap-1 flex-wrap text-slate-700 text-xs select-none">
        {/* Font Family selector */}
        <div className="relative">
          <select
            value={selectedFont}
            onChange={(e) => handleFontChange(e.target.value)}
            disabled={disabled}
            className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] font-medium text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer disabled:opacity-50"
            title="Font Family"
          >
            {fontOptions.map((f) => (
              <option key={f} value={f} style={{ fontFamily: f }}>
                {f}
              </option>
            ))}
          </select>
        </div>

        {/* Font Size selector */}
        <div className="relative">
          <select
            value={selectedSize}
            onChange={(e) => handleSizeChange(e.target.value)}
            disabled={disabled}
            className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] font-medium text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer disabled:opacity-50"
            title="Font Size"
          >
            {sizeOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="h-4 w-[1px] bg-slate-300 mx-1" />

        {/* Bold */}
        <button
          type="button"
          onClick={() => exec('bold')}
          disabled={disabled}
          className="px-2 py-0.5 font-bold hover:bg-slate-200 active:bg-slate-300 rounded text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          title="Bold (Ctrl+B)"
        >
          B
        </button>

        {/* Italic */}
        <button
          type="button"
          onClick={() => exec('italic')}
          disabled={disabled}
          className="px-2 py-0.5 italic hover:bg-slate-200 active:bg-slate-300 rounded text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          title="Italic (Ctrl+I)"
        >
          I
        </button>

        {/* Underline */}
        <button
          type="button"
          onClick={() => exec('underline')}
          disabled={disabled}
          className="px-2 py-0.5 underline hover:bg-slate-200 active:bg-slate-300 rounded text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          title="Underline (Ctrl+U)"
        >
          U
        </button>

        {/* Strikethrough */}
        <button
          type="button"
          onClick={() => exec('strikeThrough')}
          disabled={disabled}
          className="px-2 py-0.5 line-through hover:bg-slate-200 active:bg-slate-300 rounded text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          title="Strikethrough"
        >
          S
        </button>

        {/* Superscript */}
        <button
          type="button"
          onClick={() => exec('superscript')}
          disabled={disabled}
          className="px-2 py-0.5 text-[10px] font-semibold hover:bg-slate-200 active:bg-slate-300 rounded text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          title="Superscript (X²)"
        >
          X²
        </button>

        {/* Subscript */}
        <button
          type="button"
          onClick={() => exec('subscript')}
          disabled={disabled}
          className="px-2 py-0.5 text-[10px] font-semibold hover:bg-slate-200 active:bg-slate-300 rounded text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          title="Subscript (X₂)"
        >
          X₂
        </button>

        <div className="h-4 w-[1px] bg-slate-300 mx-1" />

        {/* Text Color & Highlight Popover */}
        <div className="relative" ref={colorPickerRef}>
          <button
            type="button"
            onClick={() => setShowColorPicker(!showColorPicker)}
            disabled={disabled}
            className="px-1.5 py-0.5 font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded text-[11px] flex items-center gap-0.5 cursor-pointer disabled:opacity-50"
            title="Text Color & Highlight"
          >
            <span>A</span>
            <ChevronDown size={10} />
          </button>

          {showColorPicker && (
            <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-slate-300 rounded shadow-xl p-2.5 w-48 text-xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1.5">Text Color</span>
              <div className="flex items-center gap-1.5 flex-wrap mb-2.5">
                {colors.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => handleColorPick(c.value)}
                    className="w-5 h-5 rounded-full border border-slate-300 hover:scale-110 transition-transform cursor-pointer"
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>

              <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1.5">Highlight Background</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {highlights.map((h) => (
                  <button
                    key={h.value}
                    type="button"
                    onClick={() => handleHighlightPick(h.value)}
                    className="w-5 h-5 rounded border border-slate-300 hover:scale-110 transition-transform cursor-pointer text-[9px] flex items-center justify-center font-bold text-slate-700"
                    style={{ backgroundColor: h.value }}
                    title={h.label}
                  >
                    {h.value === 'transparent' ? '✕' : ''}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Text Alignment */}
        <div className="relative" ref={alignMenuRef}>
          <button
            type="button"
            onClick={() => setShowAlignMenu(!showAlignMenu)}
            disabled={disabled}
            className="px-1.5 py-0.5 hover:bg-slate-200 active:bg-slate-300 rounded text-slate-700 flex items-center gap-0.5 cursor-pointer disabled:opacity-50 text-[11px]"
            title="Text Alignment"
          >
            <span>≡</span>
            <ChevronDown size={10} />
          </button>

          {showAlignMenu && (
            <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-slate-300 rounded shadow-lg py-1 w-28 text-xs">
              <button
                type="button"
                onClick={() => handleAlign('left')}
                className={`w-full px-2.5 py-1 flex items-center gap-2 hover:bg-slate-100 text-left ${alignment === 'left' ? 'font-bold text-teal-700 bg-teal-50' : 'text-slate-700'}`}
              >
                <AlignLeft size={12} /> Left
              </button>
              <button
                type="button"
                onClick={() => handleAlign('center')}
                className={`w-full px-2.5 py-1 flex items-center gap-2 hover:bg-slate-100 text-left ${alignment === 'center' ? 'font-bold text-teal-700 bg-teal-50' : 'text-slate-700'}`}
              >
                <AlignCenter size={12} /> Center
              </button>
              <button
                type="button"
                onClick={() => handleAlign('right')}
                className={`w-full px-2.5 py-1 flex items-center gap-2 hover:bg-slate-100 text-left ${alignment === 'right' ? 'font-bold text-teal-700 bg-teal-50' : 'text-slate-700'}`}
              >
                <AlignRight size={12} /> Right
              </button>
              <button
                type="button"
                onClick={() => handleAlign('justify')}
                className={`w-full px-2.5 py-1 flex items-center gap-2 hover:bg-slate-100 text-left ${alignment === 'justify' ? 'font-bold text-teal-700 bg-teal-50' : 'text-slate-700'}`}
              >
                <AlignJustify size={12} /> Justify
              </button>
            </div>
          )}
        </div>

        {/* Insert Clinical Table */}
        <button
          type="button"
          onClick={insertTable}
          disabled={disabled}
          className="px-1.5 py-0.5 hover:bg-amber-100 active:bg-amber-200 border border-transparent hover:border-amber-400 rounded text-slate-800 transition-colors cursor-pointer disabled:opacity-50 text-[11px] font-bold"
          title="Insert Clinical Table (⊞)"
        >
          ⊞
        </button>
      </div>

      {/* ── ContentEditable Area ── */}
      <div className="relative">
        <div
          ref={editorRef}
          contentEditable={!disabled}
          onInput={handleInput}
          onBlur={handleInput}
          style={{ minHeight, fontFamily: selectedFont }}
          className={`p-3 text-xs text-slate-900 focus:outline-none overflow-y-auto leading-relaxed ${
            disabled ? 'bg-slate-50 cursor-not-allowed opacity-75' : 'bg-white'
          }`}
          data-placeholder={placeholder}
        />
        {/* CSS for empty placeholder */}
        <style dangerouslySetInnerHTML={{
          __html: `
            .rich-text-editor [contenteditable]:empty:before {
              content: attr(data-placeholder);
              color: #94a3b8;
              pointer-events: none;
              display: block;
            }
          `
        }} />
      </div>
    </div>
  );
}

