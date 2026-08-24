# Monopoly Ultimate Team

Juego de mesa multijugador (2-6 jugadores) tipo Monopoly, con celdas
reskineadas como ligas de fútbol: en vez de comprar propiedades, los
jugadores compran sobres estilo EA FC Ultimate Team para armar un equipo,
y el ganador se decide por votación social al final de la partida. Un
jugador (el host) arranca un servidor Colyseus embebido en su propio
`.exe`; el resto se conecta a su IP local. No hay servidor en la nube ni
deploy separado.

Ver `CLAUDE.md` para arquitectura, decisiones técnicas y estado de
implementación por fase; `REGLAS_MONOPOLY_ULTIMATE_TEAM.md` para el
reglamento completo.

## Requisitos

- Node >= 22, pnpm 11.x (`corepack enable` si `pnpm` no resuelve).
- Carpeta `/datos` (dataset de jugadores/técnicos/clubes con imágenes) en la
  raíz del repo — de uso privado/no comercial, no se distribuye en git (ver
  `.gitignore`). Sin esta carpeta el build funciona pero el catálogo queda
  vacío.

## Desarrollo

```
pnpm install
pnpm --filter @mut/client run dev     # terminal 1
pnpm --filter @mut/desktop run dev    # terminal 2
```

## Generar el `.exe` portable

```
pnpm run build:exe
```

Genera `desktop/release/MonopolyUltimateTeam-Portable.exe` — un solo
archivo, sin instalador, sin permisos de administrador. Requiere que
`/datos` exista en disco (ver "Requisitos") al momento del build, porque se
empaqueta dentro del `.exe` vía `extraResources`.

## Nota: firewall de Windows

Al presionar "Hostear partida" por primera vez, Windows Defender Firewall
va a mostrar una ventana pidiendo permiso de red para el ejecutable. Esto
es esperado — el servidor de partida corre embebido dentro del propio
`.exe` (Colyseus) y necesita aceptar conexiones entrantes de otros
jugadores en la misma red. Aceptar el permiso (alcanza con marcar redes
privadas).
