import React from 'react';
import { X } from 'lucide-react';
import { updateSettings, useSettings } from '../audio/settings';
import { soundFx } from '../audio/soundFx';

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
  /** A trilha ambiente só toca na TV. */
  showMusic?: boolean;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ open, onClose, showMusic = false }) => {
  const s = useSettings();
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div className="cartoon-box col-gap settings-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Configurações">
        <div className="row-gap" style={{ justifyContent: 'space-between' }}>
          <h3>⚙️ Ajustes</h3>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        {showMusic && (
          <label className="settings-row">
            <span>🎵 Volume da música</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(s.musicVolume * 100)}
              onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) / 100 })}
            />
            <strong>{Math.round(s.musicVolume * 100)}%</strong>
          </label>
        )}

        <label className="settings-row">
          <span>🔔 Volume dos efeitos</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(s.sfxVolume * 100)}
            onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) / 100 })}
            onPointerUp={() => soundFx.success()}
          />
          <strong>{Math.round(s.sfxVolume * 100)}%</strong>
        </label>

        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={s.colorblind}
            onChange={(e) => updateSettings({ colorblind: e.target.checked })}
          />
          <span>
            <strong>Modo daltônico</strong>
            <small>Troca vermelho/verde por laranja/azul e adiciona símbolos (✔ ✖ ▲) nos estados.</small>
          </span>
        </label>

        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={s.readableFont}
            onChange={(e) => updateSettings({ readableFont: e.target.checked })}
          />
          <span>
            <strong>Fonte fácil de ler</strong>
            <small>Usa uma fonte sem serifa, mais legível que a de máquina de escrever.</small>
          </span>
        </label>
      </div>
    </div>
  );
};
