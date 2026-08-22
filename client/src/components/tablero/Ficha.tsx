import { useEffect, useRef, useState } from 'react';
import { centroPixeles } from '../../tablero/geometriaTablero.js';

const MS_POR_CELDA = 300;

interface Props {
  jugadorId: string;
  nombre: string;
  /** Anillo de color — sigue distinguiendo jugadores de un vistazo cuando dos escudos lucen parecidos. */
  color: string;
  /** `imagenClaraUrl` del club elegido en `faseGlobal:'seleccionClub'` (sección 8 gap #1). */
  escudoUrl: string;
  /** Posición final real (la que ya tiene el GameState). */
  posicionTablero: number;
  /** Cuántas celdas animar antes de llegar a `posicionTablero` (0 = sin animación, salto directo). */
  pasosPendientes: number;
  offsetIndex: number;
  offsetTotal: number;
}

/**
 * Token de un jugador. Anima el recorrido celda por celda cuando
 * `pasosPendientes > 0` (ver PantallaTablero.tsx, que calcula los pasos por
 * diffing de `posicionTablero` entre el GameState anterior y el nuevo) —
 * 300ms de traslado por celda + un "salto" corto, timings de
 * Animaciones.dc.html.
 */
export function Ficha({
  jugadorId,
  nombre,
  color,
  escudoUrl,
  posicionTablero,
  pasosPendientes,
  offsetIndex,
  offsetTotal,
}: Props) {
  const [posicionMostrada, setPosicionMostrada] = useState(posicionTablero);
  const [saltando, setSaltando] = useState(false);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    for (const t of timeoutsRef.current) clearTimeout(t);
    timeoutsRef.current = [];

    if (pasosPendientes <= 0) {
      setPosicionMostrada(posicionTablero);
      return;
    }

    const posicionInicial = (((posicionTablero - pasosPendientes) % 40) + 40) % 40;
    let acumulado = 0;
    for (let paso = 1; paso <= pasosPendientes; paso++) {
      const destino = (posicionInicial + paso) % 40;
      const t1 = setTimeout(() => {
        setSaltando(true);
        setPosicionMostrada(destino);
      }, acumulado);
      const t2 = setTimeout(() => setSaltando(false), acumulado + MS_POR_CELDA);
      timeoutsRef.current.push(t1, t2);
      acumulado += MS_POR_CELDA;
    }

    return () => {
      for (const t of timeoutsRef.current) clearTimeout(t);
    };
  }, [posicionTablero, pasosPendientes]);

  const { x, y } = centroPixeles(posicionMostrada);
  const columnas = Math.ceil(Math.sqrt(offsetTotal));
  const dx = (offsetIndex % columnas) * 18 - ((columnas - 1) * 18) / 2;
  const dy = Math.floor(offsetIndex / columnas) * 18;

  return (
    <div
      className={`tablero-ficha${saltando ? ' tablero-ficha--saltando' : ''}`}
      style={{
        position: 'absolute',
        left: x + dx - 8,
        top: y + dy - 8,
        borderColor: color,
      }}
      title={nombre}
      data-jugador-id={jugadorId}
    >
      <img className="tablero-ficha-escudo" src={escudoUrl} alt="" />
    </div>
  );
}
