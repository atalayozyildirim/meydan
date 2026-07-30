"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export type FeedbackTone = "success" | "error" | "info";

type FeedbackModalProps = {
  open: boolean;
  title: string;
  message: string;
  tone?: FeedbackTone;
  actionLabel?: string;
  onClose: () => void;
};

const toneIcon = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
} satisfies Record<FeedbackTone, typeof CheckCircle2>;

export default function FeedbackModal({
  open,
  title,
  message,
  tone = "success",
  actionLabel = "OK",
  onClose,
}: FeedbackModalProps) {
  if (!open) return null;
  const Icon = toneIcon[tone];

  return (
    <div className="report-modal-backdrop feedback-modal-backdrop" onClick={onClose}>
      <section
        className={`report-modal feedback-modal feedback-modal-${tone}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="report-modal-head">
          <div>
            <p className="eyebrow">Notification</p>
            <h2>{title}</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose}>
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="feedback-modal-body">
          <Icon aria-hidden="true" />
          <p>{message}</p>
        </div>
        <div className="report-modal-actions">
          <span />
          <button className="post-button" type="button" onClick={onClose}>
            {actionLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
