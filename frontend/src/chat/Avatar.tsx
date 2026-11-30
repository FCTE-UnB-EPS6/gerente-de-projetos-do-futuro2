/**
 * Avatar do Gerf, o gerente do futuro: retrato com headset e visor de realidade aumentada.
 * A imagem é um asset local (gerado uma vez a partir da foto), para não depender de rede.
 */
import avatarUrl from '../assets/gerf-avatar.webp';
import { ASSISTANT_NAME } from './ChatProvider';

export function Avatar({ size = 40, online = false, label }: { size?: number; online?: boolean; label?: string }) {
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      <img src={avatarUrl} width={size} height={size} alt={label ?? ''} aria-hidden={label ? undefined : true} title={label ? undefined : ASSISTANT_NAME} decoding="async" />
      {online && <span className="avatar-status" aria-hidden="true" />}
    </span>
  );
}
