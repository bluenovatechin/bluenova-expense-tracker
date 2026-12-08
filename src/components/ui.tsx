'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Clock, Copy, Eye, EyeOff, Undo2, X } from 'lucide-react';
import { BrandLoader } from './BrandLoader';

// ------------------------------------------------------------------ Toasts & Undo
interface ToastAction {
  label: string;
  onClick: () => void;
}
interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info' | 'warn' | 'undo';
  text: string;
  ms?: number;
  action?: ToastAction;
  dismiss?: boolean;
}

const listeners = new Set<(item: ToastItem) => void>();
let nextId = 1;

function emit(type: ToastItem['type'], text: string, extra: Partial<ToastItem> = {}) {
  const t: ToastItem = { id: nextId++, type, text: String(text || ''), ...extra };
  listeners.forEach((fn) => fn(t));
  return t.id;
}
function dismiss(id: number) {
  listeners.forEach((fn) => fn({ id, type: 'info', text: '', dismiss: true }));
}

export const toast = {
  success: (text: string) => emit('success', text),
  error: (text: string) => emit('error', text),
  info: (text: string) => emit('info', text),
  warn: (text: string) => emit('warn', text, { ms: 9000 }),
};

/**
 * Delays a destructive action for `ms` milliseconds while offering an Undo button.
 * Flushes immediately if the user navigates away (`pagehide`).
 */
export function undoable(text: string, run: () => void, ms = 6000, onUndo?: () => void) {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    window.removeEventListener('pagehide', go);
    dismiss(id);
    run();
  };
  const id = emit('undo', text, {
    ms,
    action: {
      label: 'Undo',
      onClick: () => {
        done = true;
        window.removeEventListener('pagehide', go);
        dismiss(id);
        onUndo?.();
        emit('info', 'Undone — nothing was changed');
      },
    },
  });
  window.addEventListener('pagehide', go);
  setTimeout(go, ms);
}

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const fn = (t: ToastItem) => {
      if (t.dismiss) {
        setItems((prev) => prev.filter((x) => x.id !== t.id));
        return;
      }
      setItems((prev) => [...prev, t]);
      setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== t.id)), t.ms || (t.type === 'error' ? 7000 : 3500));
    };
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div aria-live="polite" role="status" className="fixed bottom-20 lg:bottom-5 right-4 z-[60] flex flex-col gap-2 max-w-md pointer-events-none">
      {items.map((t) => (
        <div
          key={t.id}
          onClick={() => !t.action && setItems((prev) => prev.filter((x) => x.id !== t.id))}
          className="pointer-events-auto animate-fade-in flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl shadow-lg text-sm font-medium cursor-pointer"
          style={{
            backgroundColor: t.type === 'error' || t.type === 'warn' ? 'var(--danger)' : 'var(--text-heading)',
            color: '#ffffff',
          }}
        >
          {t.type === 'error' || t.type === 'warn' ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : t.type === 'undo' ? (
            <Clock className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{t.text}</span>
          {t.action && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                t.action!.onClick();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/20 hover:bg-white/30 transition-colors"
            >
              <Undo2 className="h-3.5 w-3.5" /> {t.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setItems((prev) => prev.filter((x) => x.id !== t.id));
            }}
            className="opacity-70 hover:opacity-100"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Section-level loaders & skeletons
/** Compact BlueNova loader scoped to a single card, modal, or section. */
export function SectionLoader({ label = 'Loading section…', size = 'sm' }: { label?: string; size?: 'sm' | 'md' }) {
  return (
    <div className="bn-card w-full flex items-center justify-center min-h-[160px]">
      <BrandLoader inline fullScreen={false} size={size} label={label} />
    </div>
  );
}

/** Table skeleton rows matching Billing System's SkeletonRows. */
export function SkeletonRows({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <tbody>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r}>
          {Array.from({ length: cols }, (__, c) => (
            <td key={c} className="px-3 py-3">
              <span className="skeleton" style={{ width: c === 0 ? '70%' : '55%' }} />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

// ------------------------------------------------------------------ Editorial PageHead & Segmented Toggle
export function PageHead({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div>
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--text-heading)' }}>
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Seg<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  label?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex p-1 rounded-lg gap-1"
      style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className="px-3 py-1 rounded-md text-xs font-semibold transition-colors"
            style={{
              backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
              color: active ? 'var(--primary)' : 'var(--text-secondary)',
              boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ CopyButton & PasswordInput
export function CopyButton({ text, title = 'Copy' }: { text: string; title?: string }) {
  const [done, setDone] = useState(false);
  if (!text) return null;

  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1200);
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={done ? 'Copied' : title}
      aria-label={done ? 'Copied' : title}
      className="inline-flex items-center justify-center p-1.5 rounded-md transition-colors hover:opacity-80"
      style={{ color: done ? 'var(--success)' : 'var(--text-muted)' }}
    >
      {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

export function passwordStrength(pw: string) {
  const s = String(pw || '');
  if (!s) return { score: 0, label: '' };
  let score = 0;
  if (s.length >= 8) score++;
  if (s.length >= 12) score++;
  if (/[a-z]/.test(s) && /[A-Z]/.test(s)) score++;
  if (/\d/.test(s)) score++;
  if (/[^A-Za-z0-9]/.test(s)) score++;
  if (/^(.)\1+$/.test(s) || /^(password|12345678|qwerty|123456789|11111111|abcd1234)/i.test(s)) score = 0;
  if (s.length < 8) score = Math.min(score, 1);
  score = Math.min(4, score);
  return { score, label: ['Too short / weak', 'Weak', 'Fair', 'Good', 'Strong'][score] };
}

export function PasswordInput({
  value,
  onChange,
  showStrength = false,
  className = '',
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { showStrength?: boolean }) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const checkCaps = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.getModifierState) setCaps(e.getModifierState('CapsLock'));
  };
  const st = showStrength && typeof value === 'string' && value ? passwordStrength(value) : null;
  const colors = ['#dc2626', '#dc2626', '#d97706', '#16a34a', '#15803d'];

  return (
    <div>
      <div className="relative">
        <input
          {...rest}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onKeyUp={checkCaps}
          onKeyDown={checkCaps}
          onBlur={() => setCaps(false)}
          className={`w-full pr-10 ${className}`}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setShow((s) => !s)}
          title={show ? 'Hide' : 'Show'}
          aria-label={show ? 'Hide' : 'Show'}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1"
          style={{ color: 'var(--text-muted)' }}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {caps && (
        <p className="text-xs mt-1 font-medium" style={{ color: 'var(--warning)' }}>
          Caps Lock is on
        </p>
      )}
      {st && (
        <div className="mt-1.5 flex items-center gap-2" aria-live="polite">
          <div className="flex gap-1 flex-1">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="h-1 flex-1 rounded-full"
                style={{ backgroundColor: i < Math.max(1, st.score) ? colors[st.score] : 'var(--border-subtle)' }}
              />
            ))}
          </div>
          <span className="text-[11px] font-medium" style={{ color: colors[st.score] }}>
            {st.label}
          </span>
        </div>
      )}
    </div>
  );
}
