import { useEffect, useRef, useState } from 'react';
import type { EntradaMiClub } from '@mut/shared';
import { Carta } from './Carta.js';

/**
 * Offsets absolutos (ms) desde el disparo, portados de `abrirSobre` en
 * Animaciones.dc.html (referencia de timing, no código copiable — ese
 * archivo corre contra un runtime propio DCLogic):
 *   0    sacudida del sobre (mut-sacudir)
 *   420  la tira se despega
 *   740  el sobre se desliza + destello (mut-destello) + la carta aparece chica, boca abajo
 *   1260 la carta llega a su posición final, todavía boca abajo
 *   1940 arranca el flip a cara arriba (.62s de transición)
 */
const OFFSET_SACUDIDA = 0;
const OFFSET_TIRA = 420;
const OFFSET_DESTELLO = 740;
const OFFSET_POSICION_FINAL = 1260;
const OFFSET_GIRO = 1940;
const DURACION_GIRO_MS = 620;
const ESPERA_LECTURA_MS = 1800;

interface Props {
  entrada: EntradaMiClub;
  /** Color de flash/glow — liga de origen, oro para técnicos, violeta para Resto del Mundo. */
  acento: string;
  /** Escala del componente completo (carriles compactos con varias revelaciones a la vez). */
  escala?: number;
  destacado?: boolean;
  onTerminada: () => void;
}

function transformEnvoltorio(paso: number): { transform: string; opacity: number } {
  if (paso >= 4) return { transform: 'translate(170px, 0) scale(1)', opacity: 1 };
  if (paso === 3) return { transform: 'translate(60px, -40px) scale(0.86)', opacity: 1 };
  return { transform: 'translate(0, 60px) scale(0.7)', opacity: 0 };
}

/**
 * Apertura de sobre reimplementada desde cero en React (useState +
 * useEffect + setTimeout, mismo patrón de limpieza por ref que
 * client/src/components/tablero/Ficha.tsx). Se espera que el padre la
 * remonte con un `key` distinto por cada carta nueva — a diferencia de
 * Ficha.tsx (que persiste montada y resetea vía dependencias del efecto),
 * acá `entrada` nunca cambia durante la vida de una instancia, así que un
 * efecto de una sola corrida (deps `[]`) alcanza y evita reiniciar el
 * timeline si el padre re-renderiza por otro motivo.
 */
export function AperturaSobre({
  entrada,
  acento,
  escala = 1,
  destacado = false,
  onTerminada,
}: Props) {
  const [paso, setPaso] = useState(0);
  const [cartaBocaAbajo, setCartaBocaAbajo] = useState(true);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    const en = (ms: number, fn: () => void): void => {
      timeouts.push(setTimeout(fn, ms));
    };

    en(OFFSET_SACUDIDA, () => setPaso(1));
    en(OFFSET_TIRA, () => setPaso(2));
    en(OFFSET_DESTELLO, () => setPaso(3));
    en(OFFSET_POSICION_FINAL, () => setPaso(4));
    en(OFFSET_GIRO, () => setPaso(5));
    // La carta se revela a mitad del giro (cuando está "de canto", ~invisible).
    en(OFFSET_GIRO + DURACION_GIRO_MS / 2, () => setCartaBocaAbajo(false));
    en(OFFSET_GIRO + DURACION_GIRO_MS + ESPERA_LECTURA_MS, onTerminada);

    timeoutsRef.current = timeouts;
    return () => {
      for (const t of timeoutsRef.current) clearTimeout(t);
    };
    // Deps vacías a propósito: esta instancia corre el timeline una sola
    // vez (ver JSDoc — se remonta vía `key` del padre por cada carta
    // nueva), no debe reiniciarse si `onTerminada` cambia de identidad en
    // un re-render del padre no relacionado con esta revelación.
  }, []);

  const envoltorio = transformEnvoltorio(paso);

  return (
    <div
      className={`sobre-escena${destacado ? ' sobre-escena--destacada' : ''}`}
      style={{ transform: escala !== 1 ? `scale(${escala})` : undefined }}
    >
      <div
        className={`sobre-envelope${paso === 1 ? ' sobre-envelope--sacudida' : ''}`}
        style={{
          transform: paso >= 3 ? 'translateX(-170px) rotate(-5deg)' : 'translateX(0) rotate(0)',
        }}
      >
        <div
          className="sobre-tira"
          style={{
            transform: paso >= 2 ? 'translate(320px, -26px) rotate(10deg)' : 'translate(0, 0)',
            opacity: paso >= 2 ? 0 : 1,
          }}
        />
      </div>

      <div
        className={`sobre-resplandor${paso >= 3 ? ' sobre-resplandor--activo' : ''}`}
        style={{ background: `radial-gradient(circle, ${acento}55, transparent 62%)` }}
      />

      <div
        className="sobre-carta-envoltorio"
        style={{ transform: envoltorio.transform, opacity: envoltorio.opacity }}
      >
        <div
          className="sobre-carta-giro"
          style={{ transform: paso >= 5 ? 'rotateY(0deg)' : 'rotateY(180deg)' }}
        >
          <Carta entrada={entrada} bocaAbajo={cartaBocaAbajo} />
        </div>
      </div>
    </div>
  );
}
