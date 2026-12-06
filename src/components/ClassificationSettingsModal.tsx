import React, { useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import type { ClassificationConfigItem, ClassificationConfigMap } from '../types/chess';
import { CLASSIFICATION_ORDER, DEFAULT_CLASSIFICATIONS } from '../chess/classifications';
import { ClassificationBadge } from './ClassificationBadge';

interface ClassificationSettingsModalProps {
  open: boolean;
  config: ClassificationConfigMap;
  onSave: (next: ClassificationConfigMap) => void;
  onClose: () => void;
}

export const ClassificationSettingsModal: React.FC<ClassificationSettingsModalProps> = ({
  open,
  config,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<ClassificationConfigMap>(config);
  const [jsonError, setJsonError] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setDraft(config);
      setJsonError(null);
    }
  }, [open, config]);

  if (!open) return null;

  const updateItem = (
    key: keyof ClassificationConfigMap,
    patch: Partial<ClassificationConfigItem>
  ) => {
    setDraft((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'monarch-classifications.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ClassificationConfigMap>;
      const merged: ClassificationConfigMap = { ...DEFAULT_CLASSIFICATIONS };
      for (const k of CLASSIFICATION_ORDER) {
        if (parsed[k]) {
          merged[k] = { ...DEFAULT_CLASSIFICATIONS[k], ...parsed[k], key: k };
        }
      }
      setDraft(merged);
      setJsonError(null);
    } catch {
      setJsonError('Invalid JSON classification file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/10 dark:border-white/10">
          <div>
            <h2 className="font-display font-bold text-lg text-[#1c1b18] dark:text-white">
              Move Classification Mapping
            </h2>
            <p className="text-xs text-[#69655f] dark:text-[#a6a29a] mt-0.5">
              Customize symbols, colors, labels, and centipawn loss thresholds. Changes re-classify existing reviews instantly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#69655f] dark:text-[#a6a29a] hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        {/* Rows */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {jsonError && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-600 dark:text-red-300">
              {jsonError}
            </div>
          )}

          <div className="grid grid-cols-[44px_1fr_76px_74px_92px_58px] gap-2 px-2 pb-1 text-[11px] font-semibold text-[#69655f] dark:text-[#9c9890]">
            <span>Badge</span>
            <span>Label & Meaning</span>
            <span>Symbol</span>
            <span>Color</span>
            <span>Max CP Loss</span>
            <span className="text-center">Active</span>
          </div>

          {CLASSIFICATION_ORDER.map((key) => {
            const item = draft[key];
            return (
              <div
                key={key}
                className="grid grid-cols-[44px_1fr_76px_74px_92px_58px] items-center gap-2 p-2.5 rounded-xl bg-[#f6f6f3] dark:bg-[#15181e] border border-black/[0.06] dark:border-white/[0.07]"
              >
                <div className="flex justify-center">
                  <ClassificationBadge item={item} size="md" />
                </div>

                <div className="min-w-0 space-y-1">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => updateItem(key, { label: e.target.value })}
                    className="w-full bg-white dark:bg-[#2c2a26] border border-black/10 dark:border-white/12 rounded px-2 py-1 text-xs font-semibold text-[#1c1b18] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#81b64c]"
                  />
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateItem(key, { description: e.target.value })}
                    className="w-full bg-transparent text-[11px] text-[#69655f] dark:text-[#9c9890] focus:outline-none focus:text-[#1c1b18] dark:focus:text-white"
                  />
                </div>

                <input
                  type="text"
                  maxLength={4}
                  value={item.symbol}
                  onChange={(e) => updateItem(key, { symbol: e.target.value })}
                  className="w-full bg-white dark:bg-[#2c2a26] border border-black/10 dark:border-white/12 rounded px-2 py-1 text-xs font-mono text-center text-[#1c1b18] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#81b64c]"
                  title="Badge symbol (e.g. !!, !, ★, ?!, ?, ??, ✕)"
                />

                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={item.color}
                    onChange={(e) => updateItem(key, { color: e.target.value })}
                    className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                    aria-label={`${item.label} badge color`}
                  />
                  <span className="font-mono text-[10px] text-[#75716b] dark:text-[#9c9890] hidden sm:inline">
                    {item.color.slice(1, 5)}
                  </span>
                </div>

                <div>
                  {typeof item.maxCpLoss === 'number' ? (
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      step={5}
                      value={item.maxCpLoss}
                      onChange={(e) =>
                        updateItem(key, { maxCpLoss: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full bg-white dark:bg-[#2c2a26] border border-black/10 dark:border-white/12 rounded px-2 py-1 text-xs font-mono tabular-nums text-[#1c1b18] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#81b64c]"
                    />
                  ) : (
                    <span className="text-[11px] text-[#8a867e] dark:text-[#7a766e] px-2">Auto</span>
                  )}
                </div>

                <div className="flex justify-center">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    disabled={key === 'blunder'}
                    onChange={(e) => updateItem(key, { enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#81b64c] cursor-pointer"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-black/[0.07] dark:border-white/[0.08] bg-[#f6f6f3] dark:bg-[#171a21]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_CLASSIFICATIONS)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#35332f] dark:text-[#d5d2cb] hover:bg-black/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#35332f] dark:text-[#d5d2cb] hover:bg-black/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Download size={13} />
              Export JSON
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#35332f] dark:text-[#d5d2cb] hover:bg-black/6 dark:hover:bg-white/10 transition-colors cursor-pointer">
              <Upload size={13} />
              Import JSON
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportJson}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[#5c5955] dark:text-[#b8b4ad] hover:bg-black/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="btn-chess-primary px-5 py-2 rounded-lg text-xs font-display font-bold text-white cursor-pointer"
            >
              Apply Mapping
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
