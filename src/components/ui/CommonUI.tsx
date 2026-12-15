import React, { useState } from 'react';
import { X, AlertCircle, Heart } from 'lucide-react';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6DDD1]">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#2C2623] tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#6B6058]">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2.5 shrink-0">{action}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-white border border-[#E6DDD1] rounded-2xl px-6 py-12 text-center">
      <p className="font-serif text-lg font-medium text-[#2C2623]">{title}</p>
      <p className="mt-1.5 text-sm text-[#6B6058] max-w-md mx-auto leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#964B5B] text-white text-sm font-medium hover:bg-[#7F3D4B] transition-colors min-h-[44px] whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-4 animate-pulse" aria-label="กำลังโหลดข้อมูล">
      <div className="h-8 w-56 bg-[#EDE6DC] rounded-lg" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 bg-[#F3EDE3] rounded-2xl border border-[#E6DDD1]" />
        ))}
      </div>
      <div className="space-y-2.5 pt-2">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-16 bg-white rounded-xl border border-[#E6DDD1]" />
        ))}
      </div>
    </div>
  );
}

export function InlineAlert({
  tone = 'error',
  message,
  onDismiss,
}: {
  tone?: 'error' | 'warning' | 'success';
  message: string;
  onDismiss?: () => void;
}) {
  const styles = {
    error: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
    warning: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
    success: 'bg-[#EEF3EE] border-[#C9DBC9] text-[#2F4F32]',
  }[tone];

  return (
    <div role="alert" className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${styles}`}>
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="ปิดข้อความแจ้งเตือน"
          className="p-1 rounded-lg hover:bg-black/5 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function ModalDialog({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2C2623]/45 backdrop-blur-[2px] p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} bg-[#FAF7F2] sm:rounded-2xl rounded-t-3xl border border-[#E6DDD1] max-h-[90vh] flex flex-col shadow-xl`}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E6DDD1] shrink-0">
          <h2 className="font-serif text-lg font-semibold text-[#2C2623] truncate">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`ปิดหน้าต่าง ${title}`}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6B6058] hover:bg-[#EDE6DC] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`bg-gradient-to-br from-[#F3EDE3] via-[#FAF7F2] to-[#EBDDE0] flex flex-col items-center justify-center text-[#8B6A71] p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Heart className="w-7 h-7 opacity-60 mb-2" aria-hidden="true" />
        {fallbackTitle && <span className="font-serif text-sm text-[#6B6058] text-center">{fallbackTitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export const INPUT_CLASS =
  'w-full rounded-xl border border-[#DDD3C5] bg-white px-3.5 py-2.5 text-sm text-[#2C2623] placeholder:text-[#9E9287] focus:border-[#964B5B] focus:outline-none focus:ring-2 focus:ring-[#964B5B]/20 min-h-[44px]';

export const LABEL_CLASS = 'block text-sm font-medium text-[#3E3632] mb-1.5';

export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#964B5B] text-white text-sm font-medium hover:bg-[#7F3D4B] disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[44px] whitespace-nowrap shrink-0';

export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#D8CEC0] bg-white text-[#2C2623] text-sm font-medium hover:bg-[#F3EDE3] disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[44px] whitespace-nowrap shrink-0';

export const BTN_GHOST_DANGER =
  'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[#991B1B] text-sm font-medium hover:bg-[#FEF2F2] transition-colors min-h-[44px] whitespace-nowrap shrink-0';
