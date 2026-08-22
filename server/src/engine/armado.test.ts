import type { EntradaMiClub, GameState, PosicionFormacion, ReferenciaEntrada } from '@mut/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  asignarSlotArmado,
  iniciarFaseArmado,
  marcarListoArmado,
  MINUTOS_ARMADO_POR_DEFECTO,
  venceFaseArmado,
} from './armado.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';
import {
  crearJugadorDePrueba,
  crearTecnicoDePrueba,
  reiniciarContadorDePrueba,
} from './testing/fixtures.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

function entradaJugador(posicionElegida: PosicionFormacion = 'ST'): EntradaMiClub {
  return {
    tipo: 'jugador',
    jugador: crearJugadorDePrueba({
      posicion: posicionElegida,
      posicionesPosibles: [posicionElegida],
    }),
    origen: { tipo: 'restoDelMundo' },
    posicionElegida,
  };
}

function entradaTecnico(): EntradaMiClub {
  return { tipo: 'tecnico', tecnico: crearTecnicoDePrueba() };
}

function refDe(entrada: EntradaMiClub): ReferenciaEntrada {
  return entrada.tipo === 'jugador'
    ? { tipo: 'jugador', jugadorId: entrada.jugador.id }
    : { tipo: 'tecnico', tecnicoId: entrada.tecnico.id };
}

describe('iniciarFaseArmado', () => {
  it('usa el default de 5 minutos si configuracion.minutosArmado no está seteado', () => {
    const estado = crearEstadoDePrueba({ configuracion: { totalRondas: 10 } });
    iniciarFaseArmado(estado, 1_000);
    expect(estado.faseGlobal).toBe('armado');
    expect(estado.armado!.deadline).toBe(1_000 + MINUTOS_ARMADO_POR_DEFECTO * 60_000);
  });

  it('respeta configuracion.minutosArmado si está seteado', () => {
    const estado = crearEstadoDePrueba({ configuracion: { totalRondas: 10, minutosArmado: 2 } });
    iniciarFaseArmado(estado, 1_000);
    expect(estado.armado!.deadline).toBe(1_000 + 2 * 60_000);
  });

  it('inicializa asignaciones y listos vacíos para todos los ordenAsientos, incluidos los quebrados', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', quebrado: true }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    iniciarFaseArmado(estado, 0);
    expect(estado.armado!.asignaciones).toEqual({ j1: {}, j2: {} });
    expect(estado.armado!.listos).toEqual({ j1: false, j2: false });
  });
});

describe('asignarSlotArmado', () => {
  function estadoConCartas(): {
    estado: GameState;
    delantero: EntradaMiClub;
    tecnico: EntradaMiClub;
  } {
    const delantero = entradaJugador('ST');
    const tecnico = entradaTecnico();
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', miClub: [delantero, tecnico] })],
      ordenAsientos: ['j1'],
    });
    iniciarFaseArmado(estado, 0);
    return { estado, delantero, tecnico };
  }

  it('caso feliz: pone una carta cuya posicionElegida coincide con el slot', () => {
    const { estado, delantero } = estadoConCartas();
    const error = asignarSlotArmado(estado, 'j1', 'DC', refDe(delantero));
    expect(error).toBeNull();
    expect(estado.armado!.asignaciones.j1!.DC).toEqual(refDe(delantero));
  });

  it('rechaza una carta cuya posicionElegida no corresponde al slot', () => {
    const { estado, delantero } = estadoConCartas();
    const error = asignarSlotArmado(estado, 'j1', 'POR', refDe(delantero));
    expect(error).not.toBeNull();
    expect(estado.armado!.asignaciones.j1!.POR).toBeUndefined();
  });

  it('rechaza una entrada que no pertenece al miClub de ese jugador', () => {
    const { estado } = estadoConCartas();
    const ajena = entradaJugador('ST');
    const error = asignarSlotArmado(estado, 'j1', 'DC', refDe(ajena));
    expect(error).not.toBeNull();
  });

  it('rechaza un jugador de cancha en el slot TECNICO', () => {
    const { estado, delantero } = estadoConCartas();
    const error = asignarSlotArmado(estado, 'j1', 'TECNICO', refDe(delantero));
    expect(error).not.toBeNull();
  });

  it('rechaza un técnico en un slot de cancha', () => {
    const { estado, tecnico } = estadoConCartas();
    const error = asignarSlotArmado(estado, 'j1', 'DC', refDe(tecnico));
    expect(error).not.toBeNull();
  });

  it('acepta el técnico en el slot TECNICO', () => {
    const { estado, tecnico } = estadoConCartas();
    const error = asignarSlotArmado(estado, 'j1', 'TECNICO', refDe(tecnico));
    expect(error).toBeNull();
    expect(estado.armado!.asignaciones.j1!.TECNICO).toEqual(refDe(tecnico));
  });

  it('limpia un slot con entrada:null', () => {
    const { estado, delantero } = estadoConCartas();
    asignarSlotArmado(estado, 'j1', 'DC', refDe(delantero));
    const error = asignarSlotArmado(estado, 'j1', 'DC', null);
    expect(error).toBeNull();
    expect(estado.armado!.asignaciones.j1!.DC).toBeUndefined();
  });

  it('reasignar el mismo slot reemplaza la carta anterior', () => {
    const delantero1 = entradaJugador('ST');
    const delantero2 = entradaJugador('ST');
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', miClub: [delantero1, delantero2] })],
      ordenAsientos: ['j1'],
    });
    iniciarFaseArmado(estado, 0);
    asignarSlotArmado(estado, 'j1', 'DC', refDe(delantero1));
    const error = asignarSlotArmado(estado, 'j1', 'DC', refDe(delantero2));
    expect(error).toBeNull();
    expect(estado.armado!.asignaciones.j1!.DC).toEqual(refDe(delantero2));
  });

  it('reasignar al mismo slot con la misma carta es un no-op válido', () => {
    const delanteroIzq = entradaJugador('LW');
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', miClub: [delanteroIzq] })],
      ordenAsientos: ['j1'],
    });
    iniciarFaseArmado(estado, 0);
    expect(asignarSlotArmado(estado, 'j1', 'EI', refDe(delanteroIzq))).toBeNull();
    const error = asignarSlotArmado(estado, 'j1', 'EI', refDe(delanteroIzq));
    expect(error).toBeNull();
  });

  it('rechaza poner la misma carta en un slot DISTINTO ya ocupado por ella', () => {
    // Un mismo jugador real puede calzar en más de un slot (ej. un CM en
    // MC1 o MC2) — la carta física sigue siendo una sola.
    const centrocampista = entradaJugador('CM');
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', miClub: [centrocampista] })],
      ordenAsientos: ['j1'],
    });
    iniciarFaseArmado(estado, 0);
    expect(asignarSlotArmado(estado, 'j1', 'MC1', refDe(centrocampista))).toBeNull();
    const error = asignarSlotArmado(estado, 'j1', 'MC2', refDe(centrocampista));
    expect(error).not.toBeNull();
    expect(estado.armado!.asignaciones.j1!.MC2).toBeUndefined();
  });

  it('un jugador no puede tocar el armado de otro', () => {
    const delantero = entradaJugador('ST');
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', miClub: [delantero] }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    iniciarFaseArmado(estado, 0);
    // j2 intentando usar una carta que solo está en el miClub de j1.
    const error = asignarSlotArmado(estado, 'j2', 'DC', refDe(delantero));
    expect(error).not.toBeNull();
  });
});

describe('venceFaseArmado', () => {
  it('no-op si faseGlobal no es "armado"', () => {
    const estado = crearEstadoDePrueba({ faseGlobal: 'tablero' });
    venceFaseArmado(estado);
    expect(estado.faseGlobal).toBe('tablero');
    expect(estado.votacion).toBeNull();
  });

  it('congela las asignaciones tal cual estén, sin autocompletar slots vacíos', () => {
    const delantero = entradaJugador('ST');
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', miClub: [delantero] }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    iniciarFaseArmado(estado, 0);
    asignarSlotArmado(estado, 'j1', 'DC', refDe(delantero));
    venceFaseArmado(estado);

    expect(estado.armado).toBeNull();
    const categoriaDC = estado.votacion!.categorias.find((c) => c.slot === 'DC')!;
    expect(categoriaDC.candidatos).toEqual(['j1']); // j2 nunca puso nada en DC — queda vacío (banca)
    expect(categoriaDC.ganadorId).toBe('j1'); // único candidato: gana automático

    // Con esa única carta puesta, las otras 11 categorías quedan con 0
    // candidatos para ambos (nadie más puso nada) — todo el resultado queda
    // decidido sin necesidad de ningún voto: j1 se lleva la única categoría
    // jugada y gana la partida de una, sin pasar por votación manual.
    expect(estado.faseGlobal).toBe('finalizado');
    expect(estado.votacion!.ganadorFinalId).toBe('j1');
  });

  it('crea las 12 categorías con 0 candidatos cuando nadie asignó nada', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    iniciarFaseArmado(estado, 0);
    venceFaseArmado(estado);

    expect(estado.votacion!.categorias).toHaveLength(12);
    for (const categoria of estado.votacion!.categorias) {
      expect(categoria.candidatos).toEqual([]);
      expect(categoria.ganadorId).toBeNull();
    }
    // Nadie ganó ninguna categoría -> empate 0-0 entre todos, desempate final abierto.
    expect(estado.votacion!.desempateFinal).toEqual({ empatados: ['j1', 'j2'], votos: {} });
  });
});

describe('marcarListoArmado', () => {
  it('cuando todos confirman, transiciona a votación sin esperar el deadline', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    iniciarFaseArmado(estado, 0); // deadline muy en el futuro respecto a los "ahora" usados abajo

    expect(marcarListoArmado(estado, 'j1')).toBeNull();
    expect(estado.faseGlobal).toBe('armado'); // falta j2

    expect(marcarListoArmado(estado, 'j2')).toBeNull();
    expect(estado.faseGlobal).toBe('votacion');
  });

  it('rechaza un jugador desconocido', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1' })],
      ordenAsientos: ['j1'],
    });
    iniciarFaseArmado(estado, 0);
    expect(marcarListoArmado(estado, 'fantasma')).not.toBeNull();
  });
});
