import { useEffect, useState } from 'react';

interface Props {
  deadline: number;
}

function formatear(msRestantes: number): string {
  const totalSegundos = Math.max(0, Math.ceil(msRestantes / 1000));
  const minutos = Math.floor(totalSegundos / 60);
  const segundos = totalSegundos % 60;
  return `${minutos}:${segundos.toString().padStart(2, '0')}`;
}

/** `deadline` ya viaja en `EstadoRed` (epoch ms absoluto) — el cliente solo lo resta contra su propio reloj, sin ningún mensaje de red nuevo. */
export function ContadorArmado({ deadline }: Props) {
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return <span className="armado-contador">{formatear(deadline - ahora)}</span>;
}
