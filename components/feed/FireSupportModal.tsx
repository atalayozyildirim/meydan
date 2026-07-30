"use client";

import { useI18n } from "@/context/I18nContext";
import { Flame, Sparkles, X } from "lucide-react";

export function FireSupportModal({
  amount,
  busy = false,
  canSubmit,
  error,
  onAmountChange,
  onClose,
  onSubmit,
  presets,
  targetName,
}: {
  amount: number;
  busy?: boolean;
  canSubmit: boolean;
  error?: string;
  onAmountChange: (amount: number) => void;
  onClose: () => void;
  onSubmit: () => void;
  presets: number[];
  targetName: string;
}) {
  const { t } = useI18n();
  return (
    <div className="report-modal-backdrop" onClick={onClose}>
      <form
        className="report-modal support-modal"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="report-modal-head">
          <div>
            <span className="eyebrow">{t("fire.title")}</span>
            <h2>
              {targetName} {t("fire.send.to")}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Kapat">
            <X aria-hidden="true" />
          </button>
        </div>

        <div className="support-summary">
          <span>
            <Flame aria-hidden="true" />
          </span>
          <div>
            <strong>{amount} Fire</strong>
            <small>{t("fire.send")}</small>
          </div>
        </div>

        <div className="support-amount-grid" aria-label="Fire miktarı seç">
          {presets.map((preset) => (
            <button
              className={amount === preset ? "selected" : ""}
              type="button"
              key={preset}
              disabled={!canSubmit || busy}
              onClick={() => onAmountChange(preset)}
            >
              <Sparkles aria-hidden="true" />
              {preset}
            </button>
          ))}
        </div>

        <label className="field-label">
          Özel miktar
          <input
            type="number"
            min={1}
            max={500}
            value={amount}
            disabled={!canSubmit || busy}
            onChange={(event) => onAmountChange(Number(event.target.value) || 1)}
          />
        </label>

        {error && (
          <p className="support-modal-feedback" role="status">
            {error}
          </p>
        )}

        <button className="post-button" type="submit" disabled={!canSubmit || busy}>
          {busy ? "Gönderiliyor..." : `${amount} Fire gönder`}
        </button>
      </form>
    </div>
  );
}
