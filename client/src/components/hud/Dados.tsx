const PIPS_POR_VALOR: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
  ],
  5: [
    [0, 0],
    [0, 2],
    [1, 1],
    [2, 0],
    [2, 2],
  ],
  6: [
    [0, 0],
    [0, 2],
    [1, 0],
    [1, 2],
    [2, 0],
    [2, 2],
  ],
};

function CaraDado({ valor }: { valor: number }) {
  const pips = PIPS_POR_VALOR[valor] ?? [];
  return (
    <div className="dado-cara" role="img" aria-label={`Dado: ${valor}`}>
      {Array.from({ length: 3 }, (_, fila) =>
        Array.from({ length: 3 }, (_, columna) => {
          const activo = pips.some(([f, c]) => f === fila && c === columna);
          return <span key={`${fila}-${columna}`} className={`dado-pip${activo ? ' activo' : ''}`} />;
        }),
      )}
    </div>
  );
}

interface Props {
  dado1: number;
  dado2: number;
}

export function Dados({ dado1, dado2 }: Props) {
  const esDoble = dado1 === dado2;
  return (
    <div className={`dados${esDoble ? ' dados--dobles' : ''}`}>
      <CaraDado valor={dado1} />
      <CaraDado valor={dado2} />
      {esDoble && <span className="dados-etiqueta">¡Dobles!</span>}
    </div>
  );
}
