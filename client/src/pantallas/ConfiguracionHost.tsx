import { useState } from 'react';
import {
  CANTIDAD_JUGADORES_POR_DEFECTO,
  MINUTOS_ARMADO_POR_DEFECTO,
  PUERTO_POR_DEFECTO,
  TOTAL_RONDAS_POR_DEFECTO,
} from '../config/constantes.js';

interface Props {
  error: string | null;
  conectando: boolean;
  onHostear: (opts: {
    nombre: string;
    cantidadJugadores: number;
    puerto: number;
    totalRondas: number;
    minutosArmado: number;
  }) => void | Promise<void>;
  onVolver: () => void;
}

export function ConfiguracionHost({ error, conectando, onHostear, onVolver }: Props) {
  const [nombre, setNombre] = useState('');
  const [cantidadJugadores, setCantidadJugadores] = useState(CANTIDAD_JUGADORES_POR_DEFECTO);
  const [puerto, setPuerto] = useState(PUERTO_POR_DEFECTO);
  const [totalRondas, setTotalRondas] = useState(TOTAL_RONDAS_POR_DEFECTO);
  const [minutosArmado, setMinutosArmado] = useState(MINUTOS_ARMADO_POR_DEFECTO);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 32, maxWidth: 420 }}>
      <h1>Configuración de host</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onHostear({ nombre, cantidadJugadores, puerto, totalRondas, minutosArmado });
        }}
      >
        <div>
          <label>
            Tu nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          </label>
        </div>
        <div>
          <label>
            Cantidad de jugadores
            <input
              type="number"
              min={2}
              max={6}
              value={cantidadJugadores}
              onChange={(e) => setCantidadJugadores(Number(e.target.value))}
              required
            />
          </label>
        </div>
        <div>
          <label>
            Puerto
            <input
              type="number"
              value={puerto}
              onChange={(e) => setPuerto(Number(e.target.value))}
              required
            />
          </label>
        </div>
        <div>
          <label>
            Cantidad de rondas
            <input
              type="number"
              min={1}
              value={totalRondas}
              onChange={(e) => setTotalRondas(Number(e.target.value))}
              required
            />
          </label>
        </div>
        <div>
          <label>
            Duración de la fase de armado (minutos)
            <input
              type="number"
              min={1}
              value={minutosArmado}
              onChange={(e) => setMinutosArmado(Number(e.target.value))}
              required
            />
          </label>
        </div>
        <button type="submit" disabled={conectando}>
          {conectando ? 'Iniciando...' : 'Iniciar como host'}
        </button>
        <button type="button" onClick={onVolver}>
          Volver
        </button>
      </form>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
    </main>
  );
}
