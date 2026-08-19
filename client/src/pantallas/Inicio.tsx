import { useState } from 'react';
import { CANTIDAD_JUGADORES_POR_DEFECTO, PUERTO_POR_DEFECTO } from '../config/constantes.js';

interface Props {
  error: string | null;
  conectando: boolean;
  onHostear: (opts: {
    nombre: string;
    cantidadJugadores: number;
    puerto: number;
  }) => void | Promise<void>;
  onUnirse: (opts: { nombre: string; ip: string; puerto: number }) => void | Promise<void>;
}

type Modo = 'ninguno' | 'hostear' | 'unirse';

export function Inicio({ error, conectando, onHostear, onUnirse }: Props) {
  const [modo, setModo] = useState<Modo>('ninguno');
  const [nombre, setNombre] = useState('');
  const [cantidadJugadores, setCantidadJugadores] = useState(CANTIDAD_JUGADORES_POR_DEFECTO);
  const [puerto, setPuerto] = useState(PUERTO_POR_DEFECTO);
  const [ip, setIp] = useState('');

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 32, maxWidth: 420 }}>
      <h1>Monopoly Ultimate Team</h1>

      {modo === 'ninguno' && (
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" onClick={() => setModo('hostear')}>
            Hostear partida
          </button>
          <button type="button" onClick={() => setModo('unirse')}>
            Unirse a partida
          </button>
        </div>
      )}

      {modo === 'hostear' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onHostear({ nombre, cantidadJugadores, puerto });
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
          <button type="submit" disabled={conectando}>
            {conectando ? 'Iniciando...' : 'Iniciar como host'}
          </button>
          <button type="button" onClick={() => setModo('ninguno')}>
            Volver
          </button>
        </form>
      )}

      {modo === 'unirse' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onUnirse({ nombre, ip, puerto });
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
              IP del host
              <input value={ip} onChange={(e) => setIp(e.target.value)} required />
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
          <button type="submit" disabled={conectando}>
            {conectando ? 'Conectando...' : 'Unirse'}
          </button>
          <button type="button" onClick={() => setModo('ninguno')}>
            Volver
          </button>
        </form>
      )}

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
    </main>
  );
}
