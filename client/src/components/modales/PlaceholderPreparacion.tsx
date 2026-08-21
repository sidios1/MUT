/**
 * Fase de preparación (apertura de los 6 sobres iniciales por jugador) —
 * la apertura animada de sobres es Fase 5, fuera de alcance acá. Este
 * placeholder solo informa que la partida arrancó y el tablero (debajo, en
 * modo solo-lectura) llega una vez que todos terminen de abrir sus sobres.
 */
export function PlaceholderPreparacion() {
  return (
    <div className="hud-panel">
      <h3>Fase de preparación</h3>
      <p>
        Cada jugador está abriendo sus 6 sobres iniciales. La apertura de sobres llega en una
        próxima actualización — mientras tanto, el tablero de abajo se muestra en modo solo-lectura.
      </p>
    </div>
  );
}
