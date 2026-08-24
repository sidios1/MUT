import { useState } from 'react';
import { PUERTO_POR_DEFECTO } from '../config/constantes.js';

interface Props {
  error: string | null;
  conectando: boolean;
  onElegirHostear: () => void;
  onUnirse: (opts: { nombre: string; ip: string; puerto: number }) => void | Promise<void>;
}

type Modo = 'ninguno' | 'unirse';

export function Inicio({ error, conectando, onElegirHostear, onUnirse }: Props) {
  const [modo, setModo] = useState<Modo>('ninguno');
  const [nombre, setNombre] = useState('');
  const [puerto, setPuerto] = useState(PUERTO_POR_DEFECTO);
  const [ip, setIp] = useState('');

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 32, maxWidth: 420 }}>
      <h1>Monopoly Ultimate Team</h1>

      {modo === 'ninguno' && (
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" onClick={onElegirHostear}>
            Hostear partida
          </button>
          <button type="button" onClick={() => setModo('unirse')}>
            Unirse a partida
          </button>
        </div>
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
