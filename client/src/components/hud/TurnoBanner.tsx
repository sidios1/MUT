interface Props {
  nombreJugadorEnTurno: string;
  esMiTurno: boolean;
  puedeTirar: boolean;
  onTirarDados: () => void;
}

export function TurnoBanner({ nombreJugadorEnTurno, esMiTurno, puedeTirar, onTirarDados }: Props) {
  return (
    <div className={`turno-banner${esMiTurno ? ' propio' : ''}`}>
      <span className="turno-avatar">{nombreJugadorEnTurno.charAt(0).toUpperCase()}</span>
      <span>{esMiTurno ? 'Tu turno' : `Turno de ${nombreJugadorEnTurno}`}</span>
      {esMiTurno && (
        <button type="button" className="hud-boton" disabled={!puedeTirar} onClick={onTirarDados}>
          Tirar dados
        </button>
      )}
    </div>
  );
}
