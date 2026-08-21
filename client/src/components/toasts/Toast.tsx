interface Props {
  texto: string;
  variante: 'info' | 'error';
}

export function Toast({ texto, variante }: Props) {
  return (
    <div
      className="toast"
      style={{
        background: variante === 'error' ? 'rgba(70,36,36,0.95)' : 'rgba(19,26,34,0.95)',
        border: `1px solid ${variante === 'error' ? '#7a3a3a' : '#2a3442'}`,
        borderRadius: 8,
        padding: '0.5rem 1rem',
        color: '#e8ecf1',
        fontFamily: 'system-ui, sans-serif',
        maxWidth: '24rem',
        textAlign: 'center',
      }}
    >
      {texto}
    </div>
  );
}
