import { Schema, defineTypes } from '@colyseus/schema';

/**
 * Un único campo sincronizado: el JSON de `EstadoRed` (ver proyeccion.ts).
 * Se evita mapear campo por campo todo el árbol de GameState a clases
 * Schema anidadas porque ese árbol todavía va a crecer en las fases
 * pendientes (armado, votación, selección de club, intercambio) — mantener
 * dos modelos en paralelo se rompe cada vez que una fase futura le agrega
 * un campo a GameState. Sync grueso (se re-envía todo en cada cambio) es
 * aceptable para un juego de mesa por turnos.
 */
export class MutRoomState extends Schema {
  // `declare` (sin inicializador propio) es necesario acá: con
  // `target: "ES2022"` de tsconfig.base.json, TS compila los class fields
  // con semántica `Object.defineProperty` ("define"), que crearía una
  // propiedad propia en la instancia y taparía el getter/setter que
  // `defineTypes` instala en el prototipo para trackear cambios —
  // rompiendo el sync de red en silencio (sin error, simplemente nunca
  // viaja ningún patch). `declare` le dice a TS que no emita ningún
  // inicializador para este campo.
  declare estadoRedJson: string;
}

defineTypes(MutRoomState, {
  estadoRedJson: 'string',
});
