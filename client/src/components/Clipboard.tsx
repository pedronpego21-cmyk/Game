import React from 'react';

interface ClipboardProps {
  title: string;
  subtitle?: string;
  stamp?: string;
  children: React.ReactNode;
  className?: string;
}

/** Prancheta de relatório: tábua de madeira + presilha metálica + folha pautada. */
export const Clipboard: React.FC<ClipboardProps> = ({ title, subtitle, stamp, children, className = '' }) => (
  <div className={`clipboard ${className}`}>
    <div className="clipboard-clip" aria-hidden="true">
      <span className="clip-hole" />
    </div>
    <div className="clipboard-paper">
      <div className="clipboard-head">
        <div>
          <div className="clipboard-kicker">FIRMA &amp; ASSOCIADOS • RELATÓRIO INTERNO</div>
          <h2 className="clipboard-title">{title}</h2>
          {subtitle && <div className="clipboard-subtitle">{subtitle}</div>}
        </div>
        {stamp && <div className="clipboard-stamp">{stamp}</div>}
      </div>
      <div className="clipboard-body">{children}</div>
    </div>
  </div>
);
