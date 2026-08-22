import { LIGA_ID } from '@mut/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { comprarSobre, elegirPosicionSobre } from './compras.js';
import { crearRngSemilla } from './rng.js';
import {
  crearJugadorDePrueba,
  crearTecnicoDePrueba,
  reiniciarContadorDePrueba,
} from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

describe('comprarSobre — celda de liga', () => {
  it('descuenta el precio de lista y pasa a esperandoEleccionPosicion', () => {
    const stJugador = crearJugadorDePrueba({ ligaId: LIGA_ID.MLS, posicion: 'ST' });
    const estado = crearEstadoDePrueba({
      catalogo: { jugadores: [stJugador], tecnicos: [], clubes: [] },
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 }, // MLS, $10M
    });
    const rng = crearRngSemilla(1);
    const error = comprarSobre(estado, 'j1', rng);

    expect(error).toBeNull();
    expect(estado.jugadores[0]?.presupuesto).toBe(990);
    expect(estado.faseTurno).toEqual({
      tipo: 'esperandoEleccionPosicion',
      celdaIndex: 1,
      ligaId: LIGA_ID.MLS,
      sobresPendientes: 1,
      abreVentana: true,
    });
  });

  it('abre la ventana de renegociación con el precio pagado', () => {
    const estado = crearEstadoDePrueba({
      catalogo: { jugadores: [], tecnicos: [], clubes: [] },
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 },
    });
    comprarSobre(estado, 'j1', crearRngSemilla(1));
    expect(estado.celdas[1]?.ventanaRenegociacion).toEqual({
      compradorId: 'j1',
      precioUltimoPagado: 10,
      entrada: null,
    });
  });

  it('con descuento de "Fichaje bomba" activo cobra la mitad y consume el flag', () => {
    const estado = crearEstadoDePrueba({
      catalogo: { jugadores: [], tecnicos: [], clubes: [] },
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', descuentoProximaCompra: true })],
      ordenAsientos: ['j1'],
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 },
    });
    comprarSobre(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.presupuesto).toBe(995); // 1000 - 5 (mitad de 10)
    expect(estado.jugadores[0]?.descuentoProximaCompra).toBe(false);
  });

  it('se rechaza sin cambiar el estado si el presupuesto no alcanza', () => {
    const estado = crearEstadoDePrueba({
      catalogo: { jugadores: [], tecnicos: [], clubes: [] },
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 5 })],
      ordenAsientos: ['j1'],
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 }, // precio 10
    });
    const error = comprarSobre(estado, 'j1', crearRngSemilla(1));
    expect(error).not.toBeNull();
    expect(estado.jugadores[0]?.presupuesto).toBe(5);
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoDecisionCompra', celdaIndex: 1 });
    expect(estado.celdas[1]?.ventanaRenegociacion).toBeNull();
  });

  it('pool agotado para la posición elegida: sin sobre disponible, sin crash, ventana cancelada', () => {
    const estado = crearEstadoDePrueba({
      catalogo: { jugadores: [], tecnicos: [], clubes: [] }, // ningún candidato ST en MLS
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 },
    });
    const rng = crearRngSemilla(1);
    expect(comprarSobre(estado, 'j1', rng)).toBeNull();
    const error = elegirPosicionSobre(estado, 'j1', 'ST', rng);
    expect(error).toBeNull();
    expect(estado.jugadores[0]?.miClub).toHaveLength(0);
    expect(estado.celdas[1]?.ventanaRenegociacion).toBeNull();
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });
});

describe('comprarSobre — Resto del Mundo', () => {
  it('resuelve el sorteo inmediatamente y agrega el jugador a Mi Club', () => {
    const icon = crearJugadorDePrueba({ ligaId: LIGA_ID.ICONS, posicion: 'ST' });
    const estado = crearEstadoDePrueba({
      catalogo: { jugadores: [icon], tecnicos: [], clubes: [] },
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 5 }, // Resto del Mundo, $100M
    });
    const error = comprarSobre(estado, 'j1', crearRngSemilla(1));
    expect(error).toBeNull();
    expect(estado.jugadores[0]?.presupuesto).toBe(900);
    expect(estado.jugadores[0]?.miClub).toHaveLength(1);
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
    expect(estado.celdas[5]?.ventanaRenegociacion?.entrada).toEqual({
      tipo: 'jugador',
      jugadorId: icon.id,
    });
  });
});

describe('comprarSobre — Técnicos', () => {
  it('resuelve el sorteo inmediatamente y agrega el técnico a Mi Club', () => {
    const tecnico = crearTecnicoDePrueba();
    const estado = crearEstadoDePrueba({
      catalogo: { jugadores: [], tecnicos: [tecnico], clubes: [] },
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 12 }, // Técnicos, $20M
    });
    const error = comprarSobre(estado, 'j1', crearRngSemilla(1));
    expect(error).toBeNull();
    expect(estado.jugadores[0]?.presupuesto).toBe(980);
    expect(estado.jugadores[0]?.miClub).toEqual([{ tipo: 'tecnico', tecnico }]);
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });
});

describe('elegirPosicionSobre', () => {
  it('ejecuta el sorteo y agrega la entrada correcta a Mi Club', () => {
    const stJugador = crearJugadorDePrueba({ ligaId: LIGA_ID.MLS, posicion: 'ST' });
    const estado = crearEstadoDePrueba({
      catalogo: { jugadores: [stJugador], tecnicos: [], clubes: [] },
      faseTurno: {
        tipo: 'esperandoEleccionPosicion',
        celdaIndex: 1,
        ligaId: LIGA_ID.MLS,
        sobresPendientes: 1,
        abreVentana: true,
      },
      celdas: Array.from({ length: 40 }, (_, i) =>
        i === 1
          ? { ventanaRenegociacion: { compradorId: 'j1', precioUltimoPagado: 10, entrada: null } }
          : { ventanaRenegociacion: null },
      ),
    });
    const error = elegirPosicionSobre(estado, 'j1', 'ST', crearRngSemilla(1));
    expect(error).toBeNull();
    expect(estado.jugadores[0]?.miClub).toEqual([
      {
        tipo: 'jugador',
        jugador: stJugador,
        origen: { tipo: 'liga', ligaId: LIGA_ID.MLS },
        posicionElegida: 'ST',
      },
    ]);
    expect(estado.celdas[1]?.ventanaRenegociacion?.entrada).toEqual({
      tipo: 'jugador',
      jugadorId: stJugador.id,
    });
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });

  it('con sobresPendientes > 1 (Doble fichaje) permanece en esperandoEleccionPosicion sin abrir ventana', () => {
    const stJugador = crearJugadorDePrueba({
      ligaId: LIGA_ID.MLS,
      posicion: 'ST',
      posicionesPosibles: ['ST'],
      rating: 60,
    });
    const camJugador = crearJugadorDePrueba({
      ligaId: LIGA_ID.MLS,
      posicion: 'CAM',
      posicionesPosibles: ['CAM'],
      rating: 60,
    });
    const estado = crearEstadoDePrueba({
      catalogo: { jugadores: [stJugador, camJugador], tecnicos: [], clubes: [] },
      faseTurno: {
        tipo: 'esperandoEleccionPosicion',
        celdaIndex: 1,
        ligaId: LIGA_ID.MLS,
        sobresPendientes: 2,
        abreVentana: false,
      },
    });
    const rng = crearRngSemilla(1);
    elegirPosicionSobre(estado, 'j1', 'ST', rng);
    expect(estado.faseTurno).toEqual({
      tipo: 'esperandoEleccionPosicion',
      celdaIndex: 1,
      ligaId: LIGA_ID.MLS,
      sobresPendientes: 1,
      abreVentana: false,
    });
    expect(estado.celdas[1]?.ventanaRenegociacion).toBeNull();

    elegirPosicionSobre(estado, 'j1', 'CAM', rng);
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
    expect(estado.jugadores[0]?.miClub).toHaveLength(2);
    expect(estado.celdas[1]?.ventanaRenegociacion).toBeNull();
  });
});
