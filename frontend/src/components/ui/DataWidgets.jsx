import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Loader2, RefreshCw, X } from "lucide-react";
import "./DataWidgets.css";

export function getStatusTone(status) {
  const s = String(status || "").toUpperCase();
  if (["APPROVED", "ACTIVE", "ELIGIBLE", "VERIFIED", "COMPLETE", "PASS", "READY_FOR_VERIFICATION", "RESOLVED"].includes(s)) {
    return "success";
  }
  if (["REJECTED", "INELIGIBLE", "NOT_ELIGIBLE_SCORE", "FAIL", "URGENT", "ESCALATED", "INACTIVE"].includes(s)) {
    return "error";
  }
  if (["NEEDS_CORRECTION", "DOCUMENTS_PENDING", "INCOMPLETE", "PENDING", "OPEN"].includes(s)) {
    return "warning";
  }
  if (["SUBMITTED", "UNDER_VERIFICATION", "FIELD_VERIFICATION", "DISTRICT_REVIEW", "STATE_REVIEW", "UNDER_REVIEW", "PRIORITY"].includes(s)) {
    return "primary";
  }
  return "neutral";
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="ui-page-header">
      <div>
        {eyebrow && <span className="ui-page-header__eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="ui-page-header__actions">{actions}</div>}
    </div>
  );
}

export function KpiCard({ label, value, hint, icon: Icon, tone = "primary" }) {
  const iconToneClass =
    tone === "success"
      ? " ui-kpi-card__icon--success"
      : tone === "warning"
        ? " ui-kpi-card__icon--warning"
        : tone === "error"
          ? " ui-kpi-card__icon--error"
          : "";

  return (
    <div className="ui-kpi-card">
      <div className="ui-kpi-card__top">
        <span className="ui-kpi-card__label">{label}</span>
        {Icon && (
          <span className={`ui-kpi-card__icon${iconToneClass}`} aria-hidden="true">
            <Icon size={17} strokeWidth={2} />
          </span>
        )}
      </div>
      <div className="ui-kpi-card__value">{value}</div>
      {hint && <span className="ui-kpi-card__hint">{hint}</span>}
    </div>
  );
}

export function StatusBadge({ children, tone, status, dot = true }) {
  const resolvedTone = tone || getStatusTone(status);
  return (
    <span className={`ui-badge ui-badge--${resolvedTone}`}>
      {dot && <span className="ui-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function StateNotice({
  variant = "empty",
  title,
  message,
  onRetry,
  retryLabel = "Try again",
  action,
}) {
  const isError = variant === "error";
  const isLoading = variant === "loading";
  const Icon = isError ? AlertCircle : isLoading ? Loader2 : Inbox;

  return (
    <div
      className={`ui-state${isError ? " ui-state--error" : ""}`}
      role={isError ? "alert" : "status"}
    >
      <span className="ui-state__icon" aria-hidden="true">
        <Icon size={20} style={isLoading ? { animation: "spin 1s linear infinite" } : undefined} />
      </span>
      {title && <strong>{title}</strong>}
      {message && <p>{message}</p>}
      {onRetry && (
        <button type="button" className="ui-btn ui-btn--sm" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          {retryLabel}
        </button>
      )}
      {action}
    </div>
  );
}

export function KpiSkeletonGrid({ count = 4 }) {
  return (
    <div className="ui-skeleton-grid" aria-busy="true" aria-label="Loading metrics">
      {Array.from({ length: count }).map((_, index) => (
        <div className="ui-skeleton-card" key={index} />
      ))}
    </div>
  );
}

export function BarChartList({ items, emptyMessage = "No data available yet." }) {
  if (!items || items.length === 0) {
    return <p style={{ margin: 0, color: "var(--color-text-muted)", fontSize: "0.85rem" }}>{emptyMessage}</p>;
  }
  const maxValue = Math.max(1, ...items.map((item) => Number(item.value) || 0));

  return (
    <div className="ui-bars">
      {items.map((item) => {
        const value = Number(item.value) || 0;
        const pct = Math.max(value > 0 ? 4 : 0, Math.round((value / maxValue) * 100));
        const toneClass = item.tone ? ` ui-bar-row__fill--${item.tone}` : "";
        return (
          <div className="ui-bar-row" key={item.label}>
            <div className="ui-bar-row__meta">
              <span className="ui-bar-row__label" title={item.label}>
                {item.label}
              </span>
              <span className="ui-bar-row__value">{item.display ?? value}</span>
            </div>
            <div className="ui-bar-row__track">
              <div
                className={`ui-bar-row__fill${toneClass}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function PaginationBar({ page, totalPages, totalItems, pageSize, onPageChange }) {
  if (totalPages <= 1 && !totalItems) return null;
  const start = totalItems === 0 ? 0 : page * pageSize + 1;
  const end = Math.min(totalItems, (page + 1) * pageSize);

  return (
    <div className="ui-pagination">
      <span>
        {totalItems != null
          ? `Showing ${start}–${end} of ${totalItems}`
          : `Page ${page + 1} of ${Math.max(1, totalPages)}`}
      </span>
      {totalPages > 1 && (
        <div className="ui-pagination__controls">
          <button
            type="button"
            className="ui-btn ui-btn--sm"
            disabled={page <= 0}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft size={14} aria-hidden="true" />
            Previous
          </button>
          <span>
            {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            className="ui-btn ui-btn--sm"
            disabled={page + 1 >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "primary",
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div
      className="ui-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className="ui-modal">
        <div className="ui-modal__head">
          <h3 id="confirm-modal-title" className="ui-modal__title">
            {title}
          </h3>
          <button
            type="button"
            className="ui-modal__close"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close dialog"
          >
            <X size={17} />
          </button>
        </div>
        <p className="ui-modal__message">{message}</p>
        <div className="ui-modal__actions">
          <button
            type="button"
            className="ui-btn"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`ui-btn ${variant === "danger" ? "ui-btn--danger" : "ui-btn--primary"}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
