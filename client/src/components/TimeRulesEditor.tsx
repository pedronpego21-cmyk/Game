import React from 'react';
import { Clock } from 'lucide-react';
import { GameRules } from '@shared/types';

interface TimeRulesEditorProps {
  rules: GameRules;
  onUpdate: (partial: Partial<GameRules>) => void;
  compact?: boolean;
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
}) => {
  return (
    <div className="col-gap">
      <div className="row-gap" style={{ justifyContent: 'space-between' }}>
        <strong style={{ fontSize: compact ? 13 : 14 }}>
          <Clock size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Tempo das Fases (mín. 30s • selecione ou aumente)
        </strong>
      </div>

      <div className="col-gap" style={{ gap: 8 }}>
        {TIMER_FIELDS.map((field) => {
          const val = rules[field.key];
          return (
            <div
              key={field.key}
              className="dossier-card"
              style={{ padding: compact ? '8px 10px' : '10px 12px' }}
            >
              <div className="row-gap" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <strong style={{ fontSize: 13 }}>{field.label}</strong>
                <div className="row-gap" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '2px 8px', fontSize: 12 }}
                    disabled={val <= field.min}
                    onClick={() =>
                      onUpdate({ [field.key]: Math.max(field.min, val - (field.min === 15 ? 15 : 30)) })
                    }
                  >
                    -{field.min === 15 ? 15 : 30}s
                  </button>
                  <span className="pill red" style={{ minWidth: 54, justifyContent: 'center' }}>
                    {val}s
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '2px 8px', fontSize: 12 }}
                    disabled={val >= field.max}
                    onClick={() =>
                      onUpdate({ [field.key]: Math.min(field.max, val + 30) })
                    }
                  >
                    +30s
                  </button>
                </div>
              </div>

              <div className="row-wrap" style={{ gap: 5 }}>
                {field.presets.map((preset) => {
                  const active = val === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      className={active ? 'btn-primary' : 'btn-ghost'}
                      style={{ padding: '4px 9px', fontSize: 12 }}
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
