import React from 'react';
import { Clock } from 'lucide-react';
import { GameRules } from '@shared/types';

interface TimeRulesEditorProps {
  rules: GameRules;
  onUpdate: (partial: Partial<GameRules>) => void;
  compact?: boolean;
  tvScale?: boolean;
}

interface TimerFieldConfig {
  key: keyof Pick<
    GameRules,
    'expedienteSeconds' | 'ataqueSeconds' | 'alibiSeconds' | 'reuniaoSeconds' | 'votacaoSeconds'
  >;
  label: string;
  min: number;
  max: number;
  presets: number[];
}

const TIMER_FIELDS: TimerFieldConfig[] = [
  {
    key: 'expedienteSeconds',
    label: 'Expediente',
    min: 30,
    max: 600,
    presets: [30, 60, 90, 120, 180],
  },
  {
    key: 'alibiSeconds',
    label: 'Álibi',
    min: 30,
    max: 300,
    presets: [30, 60, 90, 120],
  },
  {
    key: 'reuniaoSeconds',
    label: 'Reunião',
    min: 30,
    max: 600,
    presets: [30, 60, 90, 120, 180, 300],
  },
  {
    key: 'votacaoSeconds',
    label: 'Votação',
    min: 30,
    max: 300,
    presets: [30, 60, 90, 120],
  },
  {
    key: 'ataqueSeconds',
    label: 'Ataque',
    min: 15,
    max: 120,
    presets: [15, 30, 45, 60],
  },
];

export const TimeRulesEditor: React.FC<TimeRulesEditorProps> = ({
  rules,
  onUpdate,
  compact = false,
  tvScale = false,
}) => {
  return (
    <div className="col-gap">
      <div className="row-gap" style={{ justifyContent: 'space-between' }}>
        <strong style={{ fontSize: tvScale ? 18 : compact ? 13 : 14 }}>
          <Clock size={tvScale ? 18 : 14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Tempo das Fases (mín. 30s • selecione ou aumente)
        </strong>
      </div>

      <div className="col-gap" style={{ gap: tvScale ? 10 : 8 }}>
        {TIMER_FIELDS.map((field) => {
          const val = rules[field.key];
          return (
            <div
              key={field.key}
              className="dossier-card"
              style={{ padding: tvScale ? '12px 14px' : compact ? '8px 10px' : '10px 12px' }}
            >
              <div className="row-gap" style={{ justifyContent: 'space-between', marginBottom: tvScale ? 8 : 6 }}>
                <strong style={{ fontSize: tvScale ? 17.5 : 13 }}>{field.label}</strong>
                <div className="row-gap" style={{ gap: tvScale ? 8 : 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: tvScale ? '5px 12px' : '2px 8px', fontSize: tvScale ? 15 : 12 }}
                    disabled={val <= field.min}
                    onClick={() =>
                      onUpdate({ [field.key]: Math.max(field.min, val - (field.min === 15 ? 15 : 30)) })
                    }
                  >
                    -{field.min === 15 ? 15 : 30}s
                  </button>
                  <span
                    className="pill red"
                    style={{
                      minWidth: tvScale ? 66 : 54,
                      justifyContent: 'center',
                      fontSize: tvScale ? 16 : 12,
                      padding: tvScale ? '5px 12px' : '4px 10px',
                    }}
                  >
                    {val}s
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: tvScale ? '5px 12px' : '2px 8px', fontSize: tvScale ? 15 : 12 }}
                    disabled={val >= field.max}
                    onClick={() =>
                      onUpdate({ [field.key]: Math.min(field.max, val + 30) })
                    }
                  >
                    +30s
                  </button>
                </div>
              </div>

              <div className="row-wrap" style={{ gap: tvScale ? 8 : 5 }}>
                {field.presets.map((preset) => {
                  const active = val === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      className={active ? 'btn-primary' : 'btn-ghost'}
                      style={{ padding: tvScale ? '6px 12px' : '4px 9px', fontSize: tvScale ? 15 : 12 }}
                      onClick={() => onUpdate({ [field.key]: preset })}
                    >
                      {preset >= 60 && preset % 60 === 0
                        ? `${preset}s (${preset / 60}m)`
                        : `${preset}s`}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
