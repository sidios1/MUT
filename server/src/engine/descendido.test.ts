import { describe, expect, it } from 'vitest';
import { pagarFianzaDescendido, tirarDados } from './turnos.js';
import { crearRngSemilla } from './rng.js';
import { crearJugadorDePrueba } from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';

function estadoEnDescendido(
  overrides: Partial<ReturnType<typeof crearJugadorEnPartidaDePrueba>> = {},
) {
  return crearEstadoDePrueba({
    rondaActual: 2,
    jugadores: [
      crearJugadorEnPartidaDePrueba({
        id: 'j1',
        enDescendido: true,
        intentosDescendidoUsados: 0,
        ...overrides,
      }),
      crearJugadorEnPartidaDePrueba({ id: 'j2' }),
    ],
    ordenAsientos: ['j1', 'j2'],
  });
}

function buscarSemillaSinDoble(): number {
  for (let semilla = 1; semilla < 500; semilla++) {
    const rng = crearRngSemilla(semilla);
    const estado = estadoEnDescendido();
    tirarDados(estado, 'j1', rng);
    if (estado.jugadores[0]?.enDescendido) return semilla;
  }
  throw new Error('No se encontró semilla sin dobles');
}

function buscarSemillaConDoble(): number {
  for (let semilla = 1; semilla < 500; semilla++) {
    const rng = crearRngSemilla(semilla);
    const estado = estadoEnDescendido();
    tirarDados(estado, 'j1', rng);
    if (!estado.jugadores[0]?.enDescendido) return semilla;
  }
  throw new Error('No se encontró semilla con dobles');
}

describe('Descendido — no tira ni mueve mientras esté adentro', () => {
  it('una tirada fallida (sin dobles) cuenta como intento usado y no mueve al jugador', () => {
    const semilla = buscarSemillaSinDoble();
    const estado = estadoEnDescendido();
    const posicionAntes = estado.jugadores[0]!.posicionTablero;
    tirarDados(estado, 'j1', crearRngSemilla(semilla));
    expect(estado.jugadores[0]?.enDescendido).toBe(true);
    expect(estado.jugadores[0]?.intentosDescendidoUsados).toBe(1);
    expect(estado.jugadores[0]?.posicionTablero).toBe(posicionAntes);
    expect(estado.pendienteAvanzarTurno).toBe(true);
  });
});

describe('Descendido — salida por dobles', () => {
  it('sacar dobles saca de Descendido y mueve normalmente', () => {
    const semilla = buscarSemillaConDoble();
    const estado = estadoEnDescendido();
    tirarDados(estado, 'j1', crearRngSemilla(semilla));
    expect(estado.jugadores[0]?.enDescendido).toBe(false);
    expect(estado.jugadores[0]?.intentosDescendidoUsados).toBe(0);
    expect(estado.pendienteAvanzarTurno).toBe(true); // salir por dobles no da turno extra
  });
});

describe('Descendido — pagar la fianza', () => {
  it('cobra $25M, sale de Descendido y permite tirar y mover ese mismo turno', () => {
    const estado = estadoEnDescendido();
    const error = pagarFianzaDescendido(estado, 'j1');
    expect(error).toBeNull();
    expect(estado.jugadores[0]?.presupuesto).toBe(975);
    expect(estado.jugadores[0]?.enDescendido).toBe(false);
    expect(estado.pendienteAvanzarTurno).toBe(false); // sigue siendo su turno

    const posicionAntes = estado.jugadores[0]!.posicionTablero;
    tirarDados(estado, 'j1', crearRngSemilla(1));
    const pasos = (estado.jugadores[0]!.posicionTablero - posicionAntes + 40) % 40;
    expect(pasos).toBeGreaterThanOrEqual(2); // efectivamente se movió
  });

  it('si la fianza deja presupuesto <= 0, dispara quiebra', () => {
    const estado = estadoEnDescendido({ presupuesto: 20 });
    const error = pagarFianzaDescendido(estado, 'j1');
    expect(error).toBeNull();
    expect(estado.jugadores[0]?.quebrado).toBe(true);
    expect(estado.pendienteAvanzarTurno).toBe(true);
  });
});

describe('Descendido — 3er intento fallido', () => {
  it('pierde un jugador aleatorio y sale de Descendido sin tirar/mover ese turno', () => {
    const jugadorCarta = crearJugadorDePrueba();
    let semilla = 1;
    let logrado = false;
    let estadoFinal: ReturnType<typeof estadoEnDescendido> | null = null;
    for (; semilla < 300; semilla++) {
      const estado = estadoEnDescendido({
        intentosDescendidoUsados: 2,
        miClub: [
          {
            tipo: 'jugador',
            jugador: jugadorCarta,
            origen: { tipo: 'restoDelMundo' },
            posicionElegida: 'ST',
          },
        ],
      });
      const rng = crearRngSemilla(semilla);
      tirarDados(estado, 'j1', rng);
      if (!estado.jugadores[0]?.enDescendido && estado.jugadores[0]?.miClub.length === 0) {
        logrado = true;
        estadoFinal = estado;
        break;
      }
    }
    expect(logrado).toBe(true);
    expect(estadoFinal?.jugadores[0]?.intentosDescendidoUsados).toBe(0);
    expect(estadoFinal?.pendienteAvanzarTurno).toBe(true);
  });
});

describe('Descendido — no se pausa por ventanas de renegociación en paralelo', () => {
  it('el contador de intentos avanza igual aunque otra celda tenga una ventana abierta', () => {
    const semilla = buscarSemillaSinDoble();
    const estado = estadoEnDescendido();
    estado.celdas[3] = {
      ventanaRenegociacion: { compradorId: 'j2', precioUltimoPagado: 20, entrada: null },
    };
    tirarDados(estado, 'j1', crearRngSemilla(semilla));
    expect(estado.jugadores[0]?.intentosDescendidoUsados).toBe(1);
    expect(estado.celdas[3]?.ventanaRenegociacion).not.toBeNull(); // no se ve afectada
  });
});
