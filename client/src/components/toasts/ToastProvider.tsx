import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Toast } from './Toast.js';

interface ToastItem {
  id: number;
  texto: string;
  variante: 'info' | 'error';
}

interface ContextoToasts {
  mostrarToast: (texto: string, variante?: 'info' | 'error') => void;
}

const Contexto = createContext<ContextoToasts | null>(null);

let siguienteId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const mostrarToast = useCallback((texto: string, variante: 'info' | 'error' = 'info') => {
    const id = siguienteId++;
    setToasts((actuales) => [...actuales, { id, texto, variante }]);
    setTimeout(() => {
      setToasts((actuales) => actuales.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  return (
    <Contexto.Provider value={{ mostrarToast }}>
      {children}
      <div
        style={{
          position: 'absolute',
          top: '5.5rem',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem',
          zIndex: 10,
        }}
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} texto={toast.texto} variante={toast.variante} />
        ))}
      </div>
    </Contexto.Provider>
  );
}

export function useToasts(): ContextoToasts {
  const ctx = useContext(Contexto);
  if (!ctx) {
    throw new Error('useToasts debe usarse dentro de un <ToastProvider>');
  }
  return ctx;
}
