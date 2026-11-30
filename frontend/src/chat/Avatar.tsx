/**
 * Avatar do Gepe, o gerente de projetos digital: um robô simpático com headset e
 * prancheta, desenhado em SVG para funcionar em qualquer tamanho e nos dois temas.
 */
import { useId } from 'react';

export function Avatar({ size = 40, online = false, label }: { size?: number; online?: boolean; label?: string }) {
  const clip = `gepe-${useId().replace(/:/g, '')}`;
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <defs>
          <clipPath id={clip}>
            <circle cx="32" cy="32" r="32" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
        <circle cx="32" cy="32" r="32" fill="#1D4ED8" />
        <circle cx="32" cy="32" r="29" fill="#2B5FEA" />
        {/* antena */}
        <line x1="32" y1="9" x2="32" y2="15" stroke="#DCE6FF" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="32" cy="8" r="3" fill="#F4B740" />
        {/* cabeça */}
        <rect x="15" y="15" width="34" height="27" rx="11" fill="#F5F7FB" />
        {/* visor */}
        <rect x="19" y="21" width="26" height="14" rx="7" fill="#14213D" />
        <circle cx="26.5" cy="28" r="3" fill="#7EE0C3" />
        <circle cx="37.5" cy="28" r="3" fill="#7EE0C3" />
        <path d="M28.5 32.2c1.9 1.3 5.1 1.3 7 0" stroke="#7EE0C3" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {/* headset */}
        <path d="M13 30a19 19 0 0 1 38 0" stroke="#14213D" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <rect x="10.5" y="26" width="6" height="10" rx="3" fill="#14213D" />
        <rect x="47.5" y="26" width="6" height="10" rx="3" fill="#14213D" />
        <path d="M50.5 36c0 4.5-3.5 7-8 7" stroke="#14213D" strokeWidth="2" fill="none" strokeLinecap="round" />
        <circle cx="41.5" cy="43" r="2" fill="#F4B740" />
        {/* corpo e prancheta */}
        <path d="M18 64c0-10 6-17 14-17s14 7 14 17z" fill="#F5F7FB" />
        <rect x="25" y="49" width="14" height="13" rx="2" fill="#F4B740" />
        <rect x="29" y="47.5" width="6" height="3" rx="1.5" fill="#14213D" />
        <path d="M27.5 54.5h9M27.5 58h6" stroke="#14213D" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      </svg>
      {online && <span className="avatar-status" aria-hidden="true" />}
    </span>
  );
}
