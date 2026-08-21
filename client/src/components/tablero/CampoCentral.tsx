/**
 * Centro del tablero — cancha decorativa + wordmark, portado de
 * `Tablero.dc.html` (ver plan de fidelidad visual). Puramente decorativo:
 * las cajas "Prensa Deportiva"/"Palco del Club" no muestran ningún monto
 * (ni real ni inventado) — decisión tomada con el usuario para no tener
 * que exponer `estado.palcoDelClub` por red solo para esto.
 */
export function CampoCentral() {
  return (
    <div className="campo-central">
      <div className="campo-central-textura" />
      <div className="campo-central-vineta" />

      <div className="campo-central-banda" />
      <div className="campo-central-linea-media campo-central-linea-media--izquierda" />
      <div className="campo-central-linea-media campo-central-linea-media--derecha" />
      <div className="campo-central-circulo" />

      <div className="campo-central-area campo-central-area--arriba">
        <div className="campo-central-area-chica campo-central-area-chica--arriba" />
        <div className="campo-central-area-interior campo-central-area-interior--arriba">
          <span className="campo-central-area-label">Prensa Deportiva</span>
          <div className="campo-central-area-swatch campo-central-area-swatch--prensa" />
        </div>
      </div>

      <div className="campo-central-area campo-central-area--abajo">
        <div className="campo-central-area-chica campo-central-area-chica--abajo" />
        <div className="campo-central-area-interior campo-central-area-interior--abajo">
          <span className="campo-central-area-label">Palco del Club</span>
          <div className="campo-central-area-divisor" />
        </div>
      </div>

      <div className="campo-central-arco campo-central-arco--arriba-izquierda" />
      <div className="campo-central-arco campo-central-arco--arriba-derecha" />
      <div className="campo-central-arco campo-central-arco--abajo-izquierda" />
      <div className="campo-central-arco campo-central-arco--abajo-derecha" />

      <div className="campo-central-wordmark">
        <span className="campo-central-wordmark-monopoly">Monopoly</span>
        <span className="campo-central-wordmark-ultimate">Ultimate Team</span>
        <div className="campo-central-wordmark-divisor" />
      </div>
    </div>
  );
}
