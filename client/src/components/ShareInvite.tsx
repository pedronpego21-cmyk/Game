import React, { useState } from 'react';
import { Copy, Share2 } from 'lucide-react';

interface ShareInviteProps {
  joinUrl: string;
  roomCode: string;
  /** Versão compacta (celular) ou grande (TV) */
  size?: 'compact' | 'tv';
}

export function buildInviteMessage(joinUrl: string, roomCode: string): string {
  return (
    `🕵️ Reunião da Firma — Project Assassin\n` +
    `Você foi convocado(a) para a sala ${roomCode}!\n` +
    `Entre pelo celular: ${joinUrl}`
  );
}

export function buildWhatsAppUrl(joinUrl: string, roomCode: string): string {
  return `https://wa.me/?text=${encodeURIComponent(buildInviteMessage(joinUrl, roomCode))}`;
}

/**
 * Convite fácil: WhatsApp, compartilhamento nativo do aparelho e copiar link.
 * Quem joga de longe precisa de um endereço acessível pela internet (ex.: servidor hospedado);
 * no Wi-Fi local o link só funciona para quem está na mesma rede.
 */
export const ShareInvite: React.FC<ShareInviteProps> = ({ joinUrl, roomCode, size = 'compact' }) => {
  const [copied, setCopied] = useState(false);
  const isTv = size === 'tv';
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
    } catch {
      // Fallback para navegadores/HTTP sem Clipboard API
      const ta = document.createElement('textarea');
      ta.value = joinUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const nativeShare = async () => {
    try {
      await navigator.share({
        title: 'Reunião da Firma',
        text: buildInviteMessage(joinUrl, roomCode),
        url: joinUrl,
      });
    } catch {
      // usuário cancelou o compartilhamento
    }
  };

  const btnStyle: React.CSSProperties = isTv
    ? { fontSize: 16, padding: '10px 14px', textDecoration: 'none' }
    : { fontSize: 14, padding: '10px 12px', textDecoration: 'none' };

  return (
    <div className="col-gap" style={{ width: '100%' }}>
      <a
        href={buildWhatsAppUrl(joinUrl, roomCode)}
        target="_blank"
        rel="noreferrer"
        className="btn-success"
        style={{ ...btnStyle, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
      >
        💬 Convidar pelo WhatsApp
      </a>
      <div className="row-gap" style={{ width: '100%' }}>
        <button type="button" className="btn-secondary" style={{ ...btnStyle, flex: 1 }} onClick={copyLink}>
          <Copy size={isTv ? 18 : 15} /> {copied ? 'Link copiado!' : 'Copiar link'}
        </button>
        {canNativeShare && !isTv && (
          <button type="button" className="btn-ghost" style={{ ...btnStyle, flex: 1 }} onClick={nativeShare}>
            <Share2 size={15} /> Compartilhar
          </button>
        )}
      </div>
    </div>
  );
};
