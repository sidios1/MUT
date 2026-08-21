interface Props {
  mensaje: string | null;
  error: string | null;
}

/** Mensaje pasivo de estado (pista de qué está pasando) + aviso de error del servidor. */
export function PanelEstado({ mensaje, error }: Props) {
  return (
    <>
      <div className="hud-estado">{mensaje}</div>
      <div className={`hud-aviso${error ? ' visible' : ''}`}>{error}</div>
    </>
  );
}
