'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { RotateCcw, X } from 'lucide-react';
import { authService } from '@/lib/services/auth.service';

const DRAFT_PREFIX = 'hms_form_draft_v1:';
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const IGNORED_PATHS = new Set(['/', '/login', '/unauthorized']);

interface SavedFieldEntry {
    tag: string;
    type: string;
    value: string;
    checked?: boolean;
}

interface SavedDraftPayload {
    updatedAt: number;
    fields: Record<string, SavedFieldEntry>;
}

function getStorageKey(pathname: string): string {
    let userKey = 'anon';
    try {
        const user = authService.getCurrentUser();
        if (user?.id) userKey = String(user.id);
        else if (user?.username) userKey = String(user.username);
    } catch {
        // ignore
    }
    return `${DRAFT_PREFIX}${userKey}:${pathname}`;
}

function shouldIgnoreElement(el: HTMLElement): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
    const tag = el.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return false;
    if (el.hasAttribute('data-no-autosave')) return false;

    const inputEl = el as HTMLInputElement;
    if (inputEl.disabled || inputEl.readOnly) return false;

    if (tag === 'INPUT') {
        const t = (inputEl.type || 'text').toLowerCase();
        if (t === 'password' || t === 'file' || t === 'hidden' || t === 'submit' || t === 'button' || t === 'reset' || t === 'search') {
            return false;
        }
    }

    const placeholder = (el.getAttribute('placeholder') || '').toLowerCase();
    const ariaLabel = (el.getAttribute('aria-label') || '').toLowerCase();
    if (
        (placeholder.includes('search') || placeholder.includes('filter') || ariaLabel.includes('search')) &&
        !el.closest('form')
    ) {
        return false;
    }

    return true;
}

const fieldKeyCache = new WeakMap<HTMLElement, string>();

function getFieldKey(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): string {
    const cached = fieldKeyCache.get(el);
    if (cached) return cached;

    const tag = el.tagName.toLowerCase();
    const type = tag === 'input' ? (el as HTMLInputElement).type.toLowerCase() || 'text' : tag;
    const scopeRoot: ParentNode = el.closest('form') || document;

    let key: string;
    if (el.id) {
        key = `id:${el.id}`;
    } else if (el.name) {
        if (type === 'radio') {
            key = `name:${el.name}:radio`;
        } else {
            const sameName = scopeRoot.querySelectorAll(`[name="${CSS.escape(el.name)}"]`);
            let idx = 0;
            for (let i = 0; i < sameName.length; i++) {
                if (sameName[i] === el) { idx = i; break; }
            }
            key = `name:${el.name}:${idx}`;
        }
    } else {
        const placeholder = el.getAttribute('placeholder') || '';
        const allSameTag = scopeRoot.querySelectorAll(tag);
        let idx = 0;
        for (let i = 0; i < allSameTag.length; i++) {
            if (allSameTag[i] === el) { idx = i; break; }
        }
        key = `pos:${tag}:${type}:${placeholder.slice(0, 24)}:${idx}`;
    }

    fieldKeyCache.set(el, key);
    return key;
}

function setNativeValue(
    el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
    entry: SavedFieldEntry
) {
    if (el.tagName === 'INPUT') {
        const inputEl = el as HTMLInputElement;
        const t = (inputEl.type || 'text').toLowerCase();
        if (t === 'checkbox') {
            const targetChecked = Boolean(entry.checked);
            if (inputEl.checked === targetChecked) return false;
            const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked');
            desc?.set?.call(inputEl, targetChecked);
            inputEl.dispatchEvent(new Event('click', { bubbles: true }));
            inputEl.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
        }
        if (t === 'radio') {
            if (inputEl.value !== entry.value || inputEl.checked) return false;
            const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked');
            desc?.set?.call(inputEl, true);
            inputEl.dispatchEvent(new Event('click', { bubbles: true }));
            inputEl.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
        }
        if (inputEl.value === entry.value) return false;
        const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        desc?.set?.call(inputEl, entry.value);
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }

    if (el.tagName === 'TEXTAREA') {
        const ta = el as HTMLTextAreaElement;
        if (ta.value === entry.value) return false;
        const desc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
        desc?.set?.call(ta, entry.value);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }

    if (el.tagName === 'SELECT') {
        const sel = el as HTMLSelectElement;
        if (sel.value === entry.value) return false;
        const hasOption = Array.from(sel.options).some(o => o.value === entry.value);
        if (!hasOption) return false;
        const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
        desc?.set?.call(sel, entry.value);
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }

    return false;
}

export default function GlobalFormAutoSave() {
    const pathname = usePathname() || '/';
    const isRestoringRef = useRef(false);
    const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const draftRef = useRef<SavedDraftPayload>({ updatedAt: Date.now(), fields: {} });
    const [restoredCount, setRestoredCount] = useState(0);

    // Clean up expired drafts once on mount
    useEffect(() => {
        try {
            const now = Date.now();
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (!k || !k.startsWith(DRAFT_PREFIX)) continue;
                try {
                    const parsed = JSON.parse(localStorage.getItem(k) || '{}') as SavedDraftPayload;
                    if (!parsed.updatedAt || now - parsed.updatedAt > DRAFT_TTL_MS) {
                        localStorage.removeItem(k);
                    }
                } catch {
                    localStorage.removeItem(k);
                }
            }
        } catch {
            // ignore
        }
    }, []);

    // Restore saved draft for the active pathname & listen to input/change/submit
    useEffect(() => {
        setRestoredCount(0);
        if (!pathname || IGNORED_PATHS.has(pathname)) {
            draftRef.current = { updatedAt: Date.now(), fields: {} };
            return;
        }

        const storageKey = getStorageKey(pathname);
        let initialDraft: SavedDraftPayload = { updatedAt: Date.now(), fields: {} };

        try {
            const raw = localStorage.getItem(storageKey);
            if (raw) {
                const parsed = JSON.parse(raw) as SavedDraftPayload;
                if (parsed && parsed.fields && Date.now() - (parsed.updatedAt || 0) <= DRAFT_TTL_MS) {
                    initialDraft = parsed;
                }
            }
        } catch {
            // ignore
        }

        draftRef.current = initialDraft;

        const appliedKeys = new Set<string>();
        const tryRestore = () => {
            const entries = Object.entries(initialDraft.fields || {});
            if (entries.length === 0) return;

            isRestoringRef.current = true;
            let countThisPass = 0;
            try {
                const allNodes = Array.from(document.querySelectorAll('input, textarea, select'));
                const nameCounter = new Map<string, number>();
                const tagCounter = new Map<string, number>();

                for (const node of allNodes) {
                    const htmlEl = node as HTMLElement;
                    if (!shouldIgnoreElement(htmlEl)) continue;

                    const tag = htmlEl.tagName.toLowerCase();
                    const type = tag === 'input' ? ((htmlEl as HTMLInputElement).type || 'text').toLowerCase() : tag;

                    let key: string;
                    if (htmlEl.id) {
                        key = `id:${htmlEl.id}`;
                    } else if (htmlEl.name) {
                        if (type === 'radio') {
                            key = `name:${htmlEl.name}:radio`;
                        } else {
                            const idx = nameCounter.get(htmlEl.name) || 0;
                            nameCounter.set(htmlEl.name, idx + 1);
                            key = `name:${htmlEl.name}:${idx}`;
                        }
                    } else {
                        const placeholder = htmlEl.getAttribute('placeholder') || '';
                        const idx = tagCounter.get(tag) || 0;
                        tagCounter.set(tag, idx + 1);
                        key = `pos:${tag}:${type}:${placeholder.slice(0, 24)}:${idx}`;
                    }

                    if (appliedKeys.has(key)) continue;
                    const saved = initialDraft.fields[key];
                    if (!saved) continue;

                    // For radio groups, only apply to the matching value option
                    if (htmlEl.tagName === 'INPUT' && (htmlEl as HTMLInputElement).type.toLowerCase() === 'radio') {
                        if ((htmlEl as HTMLInputElement).value !== saved.value) continue;
                    }

                    if (setNativeValue(htmlEl, saved)) {
                        countThisPass++;
                    }
                    appliedKeys.add(key);
                }
            } finally {
                setTimeout(() => {
                    isRestoringRef.current = false;
                }, 50);
            }

            if (countThisPass > 0) {
                setRestoredCount((prev) => prev + countThisPass);
            }
        };

        const hasDraftFields = Object.keys(initialDraft.fields || {}).length > 0;
        // Run restore passes only when a draft actually exists for this route
        const t1 = hasDraftFields ? setTimeout(tryRestore, 120) : null;
        const t2 = hasDraftFields ? setTimeout(tryRestore, 550) : null;
        const t3 = hasDraftFields ? setTimeout(tryRestore, 1200) : null;

        const flushSave = () => {
            try {
                if (Object.keys(draftRef.current.fields).length === 0) return;
                draftRef.current.updatedAt = Date.now();
                localStorage.setItem(storageKey, JSON.stringify(draftRef.current));
            } catch {
                // ignore storage quota errors
            }
        };

        const handleFieldEvent = (e: Event) => {
            if (isRestoringRef.current) return;
            const target = e.target as HTMLElement | null;
            if (!target || !shouldIgnoreElement(target)) return;

            const key = getFieldKey(target);
            const tag = target.tagName.toLowerCase();
            const type = tag === 'input' ? (target as HTMLInputElement).type.toLowerCase() || 'text' : tag;

            const entry: SavedFieldEntry = {
                tag,
                type,
                value: target.value,
                checked: tag === 'input' ? (target as HTMLInputElement).checked : undefined,
            };

            draftRef.current.fields[key] = entry;
            draftRef.current.updatedAt = Date.now();

            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
            saveTimerRef.current = setTimeout(flushSave, 200);
        };

        const handleFormSubmit = () => {
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
            draftRef.current = { updatedAt: Date.now(), fields: {} };
            try {
                localStorage.removeItem(storageKey);
            } catch {
                // ignore
            }
            setRestoredCount(0);
        };

        const handleVisibilityOrUnload = () => {
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
            flushSave();
        };

        document.addEventListener('input', handleFieldEvent, true);
        document.addEventListener('change', handleFieldEvent, true);
        document.addEventListener('submit', handleFormSubmit, true);
        window.addEventListener('beforeunload', handleVisibilityOrUnload);
        document.addEventListener('visibilitychange', handleVisibilityOrUnload);

        return () => {
            if (t1) clearTimeout(t1);
            if (t2) clearTimeout(t2);
            if (t3) clearTimeout(t3);
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
            flushSave();
            document.removeEventListener('input', handleFieldEvent, true);
            document.removeEventListener('change', handleFieldEvent, true);
            document.removeEventListener('submit', handleFormSubmit, true);
            window.removeEventListener('beforeunload', handleVisibilityOrUnload);
            document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
        };
    }, [pathname]);

    // Auto-hide the subtle restored indicator after 5s
    useEffect(() => {
        if (restoredCount <= 0) return;
        const timer = setTimeout(() => setRestoredCount(0), 5000);
        return () => clearTimeout(timer);
    }, [restoredCount]);

    const handleDiscardDraft = () => {
        try {
            localStorage.removeItem(getStorageKey(pathname));
        } catch {
            // ignore
        }
        draftRef.current = { updatedAt: Date.now(), fields: {} };
        setRestoredCount(0);
        window.location.reload();
    };

    if (restoredCount <= 0) return null;

    return (
        <div className="fixed bottom-4 left-4 z-[90] bg-slate-900 text-white text-xs px-3 py-2 rounded-lg shadow-lg border border-slate-700 flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-150 print:hidden">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <span className="font-medium">
                Unsaved draft restored ({restoredCount} {restoredCount === 1 ? 'field' : 'fields'})
            </span>
            <button
                type="button"
                onClick={handleDiscardDraft}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white/10 hover:bg-white/20 rounded text-[11px] font-bold text-amber-300 cursor-pointer transition-colors"
                title="Clear saved draft and reset form"
            >
                <RotateCcw size={11} />
                <span>Discard</span>
            </button>
            <button
                type="button"
                onClick={() => setRestoredCount(0)}
                className="text-slate-400 hover:text-white cursor-pointer"
                title="Dismiss"
            >
                <X size={13} />
            </button>
        </div>
    );
}
