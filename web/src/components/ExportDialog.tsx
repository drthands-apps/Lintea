import { useState } from "react";
import type { ExportMode } from "../../../src/application/export-service.js";
import {
  exportModeOptions,
  exportFilenameHint,
  initialExportDialogState,
  selectedOption,
} from "../application/export-dialog-model.js";

export interface ExportDialogProps {
  open: boolean;
  projectId: string | null;
  projectTitle: string;
  onClose: () => void;
  onExport: (mode: ExportMode) => Promise<void>;
}

export function ExportDialog({ open, projectId, projectTitle, onClose, onExport }: ExportDialogProps) {
  const initial = initialExportDialogState(projectId !== null);
  const [mode, setMode] = useState<ExportMode>(initial.mode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const option = selectedOption(mode);
  const filename = projectTitle ? exportFilenameHint(projectTitle, mode, new Date()) : "";

  async function handleConfirm() {
    setBusy(true);
    setError(null);
    try {
      await onExport(mode);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="export-dialog-backdrop" role="dialog" aria-modal="true">
      <div className="export-dialog">
        <h2>Exportar proyecto</h2>
        <p className="export-dialog-project">{projectTitle}</p>

        <fieldset className="export-dialog-options">
          <legend>Formato</legend>
          {exportModeOptions.map((opt) => (
            <label key={opt.mode} className="export-option">
              <input
                type="radio"
                name="export-mode"
                value={opt.mode}
                checked={mode === opt.mode}
                onChange={() => setMode(opt.mode)}
              />
              <span>
                <strong>{opt.label}</strong>
                <small>{opt.description}</small>
              </span>
            </label>
          ))}
        </fieldset>

        <p className="export-dialog-warning">{option.warning}</p>

        {filename && (
          <p className="export-dialog-filename">
            Se guardará como <code>{filename}</code>
          </p>
        )}

        {error && <p className="export-dialog-error">{error}</p>}

        <div className="export-dialog-actions">
          <button onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button className="primary" onClick={() => void handleConfirm()} disabled={busy || projectId === null}>
            {busy ? "Exportando…" : "Exportar"}
          </button>
        </div>
      </div>
    </div>
  );
}
