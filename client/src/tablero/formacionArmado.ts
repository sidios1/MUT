import type { SlotCancha } from '@mut/shared';

/**
 * Posición porcentual (top/left, dentro de `.armado-cancha`) de cada slot de
 * cancha en una formación 4-3-3 vertical — arco propio abajo, ataque hacia
 * arriba, estilo tablero táctico EA FC/FIFA Ultimate Team (referencia libre
 * de distancias, no coordenadas copiadas). TECNICO queda afuera a propósito
 * (`SlotCancha` ya lo excluye, ver `MAPEO_SLOT_POSICION`): no es parte de la
 * línea de campo, se ubica aparte en la banca (`PantallaArmado.tsx`).
 */
export const POSICION_CANCHA: Record<SlotCancha, { top: number; left: number }> = {
  POR: { top: 90, left: 50 },
  LI: { top: 72, left: 14 },
  DFC1: { top: 77, left: 36 },
  DFC2: { top: 77, left: 64 },
  LD: { top: 72, left: 86 },
  MC1: { top: 50, left: 26 },
  MC2: { top: 50, left: 74 },
  MCO: { top: 33, left: 50 },
  EI: { top: 11, left: 16 },
  DC: { top: 7, left: 50 },
  ED: { top: 11, left: 84 },
};
