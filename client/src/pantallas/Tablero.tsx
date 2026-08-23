import type { Room } from 'colyseus.js';
import type { EstadoSalaMut } from '../colyseus/conectar.js';
import { PantallaTablero } from '../components/PantallaTablero.js';
import { ToastProvider } from '../components/toasts/ToastProvider.js';
import '../estilos-hud.css';
import '../estilos-tablero.css';
import '../estilos-animaciones.css';
import '../estilos-sobres.css';
import '../estilos-armado.css';
import '../estilos-intercambio.css';

interface Props {
  room: Room<EstadoSalaMut>;
  miJugadorId: string | null;
}

export function Tablero({ room, miJugadorId }: Props) {
  return (
    <ToastProvider>
      <PantallaTablero room={room} miJugadorId={miJugadorId} />
    </ToastProvider>
  );
}
