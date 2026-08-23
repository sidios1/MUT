import { beforeEach, describe, expect, it } from 'vitest';
import {
  aceptarIntercambio,
  cancelarIntercambio,
  proponerIntercambio,
  rechazarIntercambio,
} from './intercambio.js';
import {
  crearJugadorDePrueba,
  crearTecnicoDePrueba,
  reiniciarContadorDePrueba,
} from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

describe('proponerIntercambio', () => {
  it('crea una propuesta pendiente sin mover nada todavía', () => {
    const cartaJ1 = crearJugadorDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          presupuesto: 1000,
          miClub: [
            {
              tipo: 'jugador',
              jugador: cartaJ1,
              origen: { tipo: 'restoDelMundo' },
              posicionElegida: 'ST',
            },
          ],
        }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', presupuesto: 1000 }),
      ],
    });

    const error = proponerIntercambio(
      estado,
      'j1',
      'j2',
      100,
      [{ tipo: 'jugador', jugadorId: cartaJ1.id }],
      0,
      [],
    );
    expect(error).toBeNull();
    expect(estado.intercambios).toHaveLength(1);
    expect(estado.intercambios[0]).toMatchObject({ deId: 'j1', paraId: 'j2', ofreceDinero: 100 });

    const j1 = estado.jugadores.find((j) => j.id === 'j1')!;
    expect(j1.presupuesto).toBe(1000); // nada se mueve al proponer
    expect(j1.miClub).toHaveLength(1);
  });

  it('rechaza proponerse un intercambio a uno mismo', () => {
    const estado = crearEstadoDePrueba();
    expect(proponerIntercambio(estado, 'j1', 'j1', 0, [], 0, [])).not.toBeNull();
  });

  it('rechaza si el destinatario no existe', () => {
    const estado = crearEstadoDePrueba();
    expect(proponerIntercambio(estado, 'j1', 'fantasma', 0, [], 0, [])).not.toBeNull();
  });

  it('rechaza dinero negativo de cualquiera de los dos lados', () => {
    const estado = crearEstadoDePrueba();
    expect(proponerIntercambio(estado, 'j1', 'j2', -1, [], 0, [])).not.toBeNull();
    expect(proponerIntercambio(estado, 'j1', 'j2', 0, [], -1, [])).not.toBeNull();
  });

  it('rechaza ofrecer una carta que no está en el propio Mi Club', () => {
    const estado = crearEstadoDePrueba();
    const error = proponerIntercambio(
      estado,
      'j1',
      'j2',
      0,
      [{ tipo: 'jugador', jugadorId: 999 }],
      0,
      [],
    );
    expect(error).not.toBeNull();
  });

  it('rechaza pedir una carta que no está en el Mi Club del destinatario', () => {
    const estado = crearEstadoDePrueba();
    const error = proponerIntercambio(estado, 'j1', 'j2', 0, [], 0, [
      { tipo: 'jugador', jugadorId: 999 },
    ]);
    expect(error).not.toBeNull();
  });

  it('asigna ids incrementales que nunca se reusan', () => {
    const estado = crearEstadoDePrueba();
    proponerIntercambio(estado, 'j1', 'j2', 0, [], 0, []);
    proponerIntercambio(estado, 'j2', 'j1', 0, [], 0, []);
    const ids = estado.intercambios.map((p) => p.id);
    expect(new Set(ids).size).toBe(2);
  });
});

describe('aceptarIntercambio', () => {
  it('mueve dinero y cartas en ambos sentidos y quita la propuesta', () => {
    const cartaJ1 = crearJugadorDePrueba();
    const tecnicoJ2 = crearTecnicoDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          presupuesto: 1000,
          miClub: [
            {
              tipo: 'jugador',
              jugador: cartaJ1,
              origen: { tipo: 'restoDelMundo' },
              posicionElegida: 'ST',
            },
          ],
        }),
        crearJugadorEnPartidaDePrueba({
          id: 'j2',
          presupuesto: 500,
          miClub: [{ tipo: 'tecnico', tecnico: tecnicoJ2 }],
        }),
      ],
    });

    proponerIntercambio(estado, 'j1', 'j2', 200, [{ tipo: 'jugador', jugadorId: cartaJ1.id }], 50, [
      { tipo: 'tecnico', tecnicoId: tecnicoJ2.id },
    ]);
    const propuestaId = estado.intercambios[0]!.id;

    const error = aceptarIntercambio(estado, 'j2', propuestaId);
    expect(error).toBeNull();
    expect(estado.intercambios).toHaveLength(0);

    const j1 = estado.jugadores.find((j) => j.id === 'j1')!;
    const j2 = estado.jugadores.find((j) => j.id === 'j2')!;
    expect(j1.presupuesto).toBe(1000 - 200 + 50);
    expect(j2.presupuesto).toBe(500 + 200 - 50);
    expect(j1.miClub).toEqual([{ tipo: 'tecnico', tecnico: tecnicoJ2 }]);
    expect(j2.miClub).toEqual([
      {
        tipo: 'jugador',
        jugador: cartaJ1,
        origen: { tipo: 'restoDelMundo' },
        posicionElegida: 'ST',
      },
    ]);
    expect(estado.eventos.at(-1)).toEqual({
      tipo: 'intercambio',
      deId: 'j1',
      paraId: 'j2',
      dineroDeId: 200,
      dineroParaId: 50,
      entradasDeId: 1,
      entradasParaId: 1,
    });
  });

  it('solo el destinatario puede aceptar', () => {
    const estado = crearEstadoDePrueba();
    proponerIntercambio(estado, 'j1', 'j2', 0, [], 0, []);
    const propuestaId = estado.intercambios[0]!.id;
    expect(aceptarIntercambio(estado, 'j1', propuestaId)).not.toBeNull();
  });

  it('rechaza si la propuesta ya no existe', () => {
    const estado = crearEstadoDePrueba();
    expect(aceptarIntercambio(estado, 'j2', 'no-existe')).not.toBeNull();
  });

  it('no muta nada si el proponente ya no puede cubrir el dinero ofrecido', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 100 }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', presupuesto: 1000 }),
      ],
    });
    proponerIntercambio(estado, 'j1', 'j2', 500, [], 0, []);
    const propuestaId = estado.intercambios[0]!.id;

    const error = aceptarIntercambio(estado, 'j2', propuestaId);
    expect(error).not.toBeNull();
    expect(estado.jugadores.find((j) => j.id === 'j1')!.presupuesto).toBe(100);
    expect(estado.intercambios).toHaveLength(1); // la propuesta sigue ahí, no se descarta
  });

  it('no muta nada si el destinatario no puede cubrir el dinero pedido', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 1000 }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', presupuesto: 10 }),
      ],
    });
    proponerIntercambio(estado, 'j1', 'j2', 0, [], 500, []);
    const propuestaId = estado.intercambios[0]!.id;

    expect(aceptarIntercambio(estado, 'j2', propuestaId)).not.toBeNull();
    expect(estado.jugadores.find((j) => j.id === 'j2')!.presupuesto).toBe(10);
  });

  it('rechaza si una carta ofrecida ya no está disponible (se movió mientras tanto)', () => {
    const cartaJ1 = crearJugadorDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          miClub: [
            {
              tipo: 'jugador',
              jugador: cartaJ1,
              origen: { tipo: 'restoDelMundo' },
              posicionElegida: 'ST',
            },
          ],
        }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
    });
    proponerIntercambio(estado, 'j1', 'j2', 0, [{ tipo: 'jugador', jugadorId: cartaJ1.id }], 0, []);
    const propuestaId = estado.intercambios[0]!.id;

    // la carta se va del club de j1 por otra vía (ej. otra renegociación)
    estado.jugadores.find((j) => j.id === 'j1')!.miClub = [];

    expect(aceptarIntercambio(estado, 'j2', propuestaId)).not.toBeNull();
  });

  it('nunca deja negativo a ninguno de los dos lados', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 200 }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', presupuesto: 200 }),
      ],
    });
    proponerIntercambio(estado, 'j1', 'j2', 200, [], 0, []);
    const propuestaId = estado.intercambios[0]!.id;
    expect(aceptarIntercambio(estado, 'j2', propuestaId)).toBeNull(); // termina en exactamente $0, permitido
    expect(estado.jugadores.find((j) => j.id === 'j1')!.presupuesto).toBe(0);
  });
});

describe('rechazarIntercambio', () => {
  it('solo el destinatario puede rechazar, y quita la propuesta', () => {
    const estado = crearEstadoDePrueba();
    proponerIntercambio(estado, 'j1', 'j2', 0, [], 0, []);
    const propuestaId = estado.intercambios[0]!.id;

    expect(rechazarIntercambio(estado, 'j1', propuestaId)).not.toBeNull();
    expect(estado.intercambios).toHaveLength(1);

    expect(rechazarIntercambio(estado, 'j2', propuestaId)).toBeNull();
    expect(estado.intercambios).toHaveLength(0);
  });
});

describe('cancelarIntercambio', () => {
  it('solo el proponente puede cancelar, y quita la propuesta', () => {
    const estado = crearEstadoDePrueba();
    proponerIntercambio(estado, 'j1', 'j2', 0, [], 0, []);
    const propuestaId = estado.intercambios[0]!.id;

    expect(cancelarIntercambio(estado, 'j2', propuestaId)).not.toBeNull();
    expect(estado.intercambios).toHaveLength(1);

    expect(cancelarIntercambio(estado, 'j1', propuestaId)).toBeNull();
    expect(estado.intercambios).toHaveLength(0);
  });
});
