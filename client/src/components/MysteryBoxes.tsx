import React from 'react';
import type { WitnessClue } from '@shared/types';
import { AvatarBadge } from './AvatarBadge';

/** Modo Mistério: segredo pessoal, visível só no celular do dono. */
export function MysterySecretBox({ secret }: { secret: string }) {
  return (
    <div className="cartoon-box col-gap" style={{ background: '#1f1517', borderColor: '#a78bfa' }}>
      <h3>🤫 SEU SEGREDO (SÓ VOCÊ VÊ)</h3>
      <p style={{ margin: 0, fontWeight: 700, lineHeight: 1.4 }}>{secret}</p>
      <small style={{ color: '#b8a68a', fontWeight: 700 }}>
        Todo mundo aqui tem algo a esconder. Se alguém desconfiar de você, decida se vale a pena contar.
      </small>
    </div>
  );
}

/** Modo Mistério: lista privada de 3 suspeitos. Compare com os colegas, mas cuidado: alguém pode mentir. */
export function MysteryClueBox({ clue, isAssassin }: { clue: WitnessClue; isAssassin: boolean }) {
  return (
    <div className="cartoon-box col-gap" style={{ background: '#261d12', borderColor: '#e6d5b8' }}>
      <h3>🕵️ SUA PISTA (SECRETA)</h3>
      <p style={{ margin: 0, fontWeight: 700 }}>
        {isAssassin
          ? 'Você recebeu uma lista de suspeitos, mas ela é falsa: você sabe quem fez isso. Use-a para blefar.'
          : 'O assassino está entre estes suspeitos. Compare sua lista com a dos colegas, mas lembre que o assassino também recebeu uma lista (falsa) e pode mentir.'}
      </p>
      <div className="grid-2">
        {clue.suspects.map((s) => (
          <div
            key={s.id}
            className="cartoon-box row-gap"
            style={{ padding: 10, background: '#110d0e', borderColor: '#dc2626' }}
          >
            <AvatarBadge avatar={s.avatar} size={56} />
            <strong style={{ fontSize: 15.5 }}>{s.name}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
