export interface Tecnico {
  id: number;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  nombreComun: string | null;
  altura: number;
  peso: number;
  nacionId: number;
  nacion: string;
  clubId: number;
  club: string;
  ligaId: number;
  liga: string;
  imagenUrl: string;
}
