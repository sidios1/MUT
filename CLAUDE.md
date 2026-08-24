# CLAUDE.md — Monopoly Ultimate Team

> Este archivo vive en la raíz del repo. Claude Code lo lee automáticamente al
> empezar cualquier sesión en esta carpeta — es el mecanismo real para que el
> "espíritu del proyecto" persista entre sesiones de código (no la memoria de
> claude.ai, que es un sistema aparte y no la ve Claude Code).

## Qué es este proyecto

Juego de mesa **multijugador** (portátil, sin servidor en la nube), mecánica
de Monopoly reskineada: las celdas del tablero son ligas de fútbol y, en vez
de comprar propiedades, los jugadores compran **sobres** estilo EA FC
Ultimate Team con jugadores aleatorios para armar un equipo. No hay un
"mejor equipo" calculado por algoritmo: al final se arma la plantilla y se
decide el ganador por **votación social** entre los jugadores, categoría por
categoría (una por posición de la formación).

## Documentos fuente (autoridad — no reinventar reglas de memoria)

- **`REGLAS_MONOPOLY_ULTIMATE_TEAM.md`** → reglamento completo y canónico.
  Consultarlo SIEMPRE antes de implementar una mecánica nueva. Casi todo
  difiere del Monopoly clásico (tablero, cartas, quiebra, cárcel, subastas),
  así que no asumir comportamiento "estándar" sin verificar contra este
  documento.
- **`README.md`** (carpeta `datos/`) → descripción general y ubicación del
  dataset (`jugadores_monopoly.json`, `tecnicos_monopoly.json`,
  `clubes_monopoly.json`, imágenes en `datos/imagenes/`). **El esquema de
  campos que describe NO es 100% fiel al dato real en disco** (confirmado en
  la Fase 0 de implementación) — para el shape exacto de cada tipo, la
  fuente de verdad es `/shared/src/types` en el repo, generado leyendo los
  JSON reales, no el README. Si el README y `/shared/src/types` no
  coinciden, gana `/shared/src/types`; si hace falta tocar un tipo, hacerlo
  ahí y no reintroducir el shape del README de memoria.
  No re-scrapear ni resolver CORS de nuevo: ya está resuelto sirviendo todo
  desde disco.

## Decisiones de arquitectura (asumidas — ajustar si el equipo decide otra cosa)

**Distribución: un solo `.exe` portátil para Windows** (target "portable" de
electron-builder — un único archivo que se descarga y se ejecuta con doble
click, sin instalador ni permisos de administrador). Es el mismo binario
para todos los jugadores; lo que cambia es el rol que cada uno elige al
abrirlo:

- **Host:** el proceso principal de Electron arranca el servidor de
  Colyseus **embebido** (en el mismo proceso Node, no como servicio aparte)
  y su propio cliente se conecta a `localhost`. La UI le muestra su IP local
  y el puerto para compartirlos con los demás.
- **Invitado:** no arranca ningún servidor — su cliente se conecta
  directamente a la IP:puerto que le pasó el host.

Esto implica que **no hay servidor en la nube ni deploy separado**: motor de
reglas + room de Colyseus + cliente viven en el mismo repo y terminan
empaquetados en el mismo `.exe`.

- **Cliente:** TypeScript + React, tablero/cartas/animaciones en **DOM +
  CSS** (NO WebGL/PixiJS — decisión revertida: ya existe un export de
  código hecho en Claude Design, ver "Integración del diseño" más abajo, y
  se reusa tal cual en vez de reconstruirlo en un canvas). El README de
  datos bajó las imágenes same-origin por una razón de WebGL/`texImage2D`
  que ya no aplica al método de renderizado, pero servir todo desde disco
  same-origin se mantiene igual de correcto para DOM (menos dependencia de
  red, funciona empaquetado en Electron sin CORS de ningún tipo).
- **Servidor:** Node.js + Colyseus, expuesto como **librería** que el
  proceso principal de Electron arranca y detiene (`startServer(puerto)` /
  `stopServer()`), no como servicio standalone deployado aparte.
- **Shell:** Electron. El proceso principal orquesta host/invitado; el
  renderer es el cliente de React.
- **Monorepo:**
  ```
  /server   → motor de reglas + room de Colyseus, exportado como librería
  /client   → React + Pixi
  /desktop  → shell de Electron: main process (host/join, arranca /server
              embebido si corresponde) + empaquetado portable
  /shared   → tipos TS compartidos (Jugador, Tecnico, Club, GameState, Accion)
  /datos    → ya provisto, solo lectura
  ```

## Integración del diseño (Claude Design → /client)

**El export de Claude Design NO es código de componentes reusable.**
Los 3 `.dc.html` en `/client/src/design` son artboards del runtime de
preview de Claude Design (`<x-dc>` + `support.js`, con Babel/React
cargados en el browser vía una clase `DCLogic` que imita la API de React
pero no lo es) — no compilan con Vite ni se pueden "conectar" tal cual. El
código TS fuente que los generó (`tablero.ts`, `hudMonopoly.ts`,
`texturasMonopoly.ts`, `estilos.css`, etc.) vive en un repo externo
(`sidios1/Sidios-game`) que **no está presente en este monorepo**. Por lo
tanto, las fases 4 y 5 no "adaptan" código — **construyen los componentes
desde cero en React** contra `server/src/engine` y `@mut/shared`, leyendo
el export solo como **referencia**:

- **`Tablero.dc.html`** → referencia de layout/CSS (grid de 40 celdas,
  paleta por liga, marco dorado). Todo el texto (nombres, precios) está
  hardcodeado como mock — la fuente de verdad de celdas/precios es
  `server/src/engine/board.ts`, nunca este archivo.
- **`Implementos.dc.html`** → geometría real de carta (256×358px,
  posición de foto, corte de rating en 75 para marco oro/plata) sobre una
  **muestra fija de 9 personas** (6 jugadores + 3 técnicos) — no es el
  dataset. Las fotos/datos reales siempre vía `/datos`.
- **`Animaciones.dc.html`** → el más valioso: tiene una spec de
  comportamiento real (no solo visual) con timings/easings/orden de
  eventos para tirar dados, mover ficha, abrir sobre, pagar, robar carta
  de prensa. Es spec para portar a hooks de React (`useState`/`useEffect`/
  `setTimeout`), no JSX copiable — corre contra el runtime `DCLogic`, no
  contra React real.
- **`estilos.css`** (2279 líneas) → stylesheet del hub multi-juego
  `Sidios-game` completo, la mayoría no aplica. Extraer solo los prefijos
  relevantes (`.hud-*`, `.turno-*`, `.avatar-mini`, `.carta-*`), no
  importar el archivo entero. Incluye clases `.reloj-turbo`/
  `.opcion-turbo` para el "turno turbo" — **no activar**, es la sección 8
  punto 3 del reglamento (mencionado, sin definir todavía).

El detalle completo, archivo por archivo y con qué assets son reales vs.
muestra, está en `client/src/design/INVENTARIO.md` — consultarlo antes de
tocar Fase 4/5, no repetir esta lista de memoria.

Convención de carpetas dentro de `/client/src`:

- **`/design`** → el export tal cual, sin tocar, más `INVENTARIO.md`.
- **`/components`** → los componentes reales de la app, construidos desde
  cero, conectados al GameState real de la Room.
- **`/assets/design`** → los assets del export que sí son reusables como
  archivo (texturas de carta, escudos de liga completos) — bundleados por
  Vite. **No confundir con `/datos`**: el dataset real y completo
  (jugadores/clubes/técnicos) nunca se copia dentro de `/client/src`.
- Cualquier imagen del export debe reemplazarse por la ruta real de
  `datos/imagenes` al construir cada componente (fase 4 y 5).
- **Resuelto en fase 3.5:** `/datos` se sirve por HTTP en desarrollo vía un
  plugin de Vite dev-only (`/datos/*`, sin symlink ni copy, ruta relativa
  al repo, build de producción sin tocar) — verificado byte-idéntico
  contra el archivo fuente.
- **Pendiente para Fase 10:** el build de producción de `/client`
  (`vite build`) **no** sirve `/datos` — el plugin `servirDatos` solo
  engancha en `configureServer` (dev). Fase 4 desarrolla y verifica contra
  `vite dev` sin problema; cómo llegan `datos/imagenes/*` al `.exe`
  empaquetado (copiarlas al bundle, servirlas desde disco relativo al
  ejecutable, etc.) queda sin resolver hasta la Fase 10 — no asumir que ya
  está cubierto.

**Limitación conocida a documentar** (no es un hueco del reglamento, es de
infraestructura): jugar entre PCs que **no** están en la misma red local
requiere que el host reenvíe el puerto en su router, o usar un túnel
(ej. ngrok/Playit). No forma parte del alcance mínimo de esta guía — hay que
decidir conscientemente si se resuelve en una fase futura o se documenta
como limitación de v1.

## Glosario de dominio

| Término | Significado |
|---|---|
| Host | Jugador cuyo `.exe` arranca el servidor embebido; los demás se conectan a su IP |
| Invitado | Jugador cuyo `.exe` corre solo como cliente, apuntando al host |
| Mi Club | Inventario único del jugador durante la fase de tablero (sin distinción titular/banca — eso se define recién en la fase de armado) |
| Sobre | Paquete de 1 jugador random, filtrado por posición elegible y por la liga/celda donde se compró |
| Formación de armado final | Fija: 4-3-3 → GK-RB-CB-CB-LB-CM-CM-CAM-RW-ST-LW + técnico (12 slots) |
| Descendido | Estado de penalización (equivalente a "Cárcel" del Monopoly clásico, con reglas propias de salida) |
| Palco del Club | Pozo que acumula multas/impuestos (equivalente a "Parqueo Gratis") |
| Resto del Mundo | Las 4 celdas de "Ferrocarriles": jugador random de cualquier liga fuera de las 8 principales, incluye Icons |
| Técnicos | Las 2 celdas de "Servicios": técnico random |

## Reglas con implementación pendiente (sección 8 del reglamento)

Antes de asumir que algo ya funciona, revisar si está en esta lista — son
huecos conocidos entre el reglamento y el motor:

1. **Selección de club como ficha:** hoy se deriva por hash determinista en
   el cliente; no existe como acción real de juego que el jugador ejecute.
2. **Fase de armado + votación final:** es lógica separada, sin conexión
   formal al motor principal del tablero.
3. **"Turno turbo" / reloj de turno:** mencionado como concepto pendiente en
   el reglamento, sin definición — no implementar hasta que se defina.
4. **Intercambio libre entre jugadores:** permitido por las reglas en
   cualquier momento, pero no hay interfaz para negociarlo.

## Reglas de negocio no negociables (errores comunes a evitar)

- El pool de sobres se filtra **solo** a las 9 posiciones de la formación
  4-3-3: GK, RB, CB, LB, CM, CAM, RW, ST, LW. Un jugador cuya única posición
  (principal y secundaria) sea CDM, LM o RM **nunca** debe aparecer en el
  pool de ningún sobre.
- Un futbolista real sale sorteado **como máximo una vez por partida
  completa**, aunque tenga varias entradas de pool por distintas posiciones
  elegibles — al salir una vez, todas sus otras entradas se retiran del pool
  para el resto de esa partida.
- Los tiers (Malo/Normal/Raro) se calculan por **percentil de `rating`
  relativo al pool específico** de cada liga (o de Resto del Mundo por
  separado) — nunca contra un valor de rating fijo global. Las
  probabilidades cambian según si es la celda más cara de la liga (ver
  tabla 3.2 del reglamento).
- **Ninguna celda se posee de forma permanente** — solo se posee al
  jugador-carta. Al cerrarse la ventana de renegociación forzada, la celda
  se rehabilita y ofrece un sobre nuevo al siguiente que caiga ahí (aplica
  también a Resto del Mundo y Técnicos).
- **Quiebra:** inmediata al llegar a presupuesto ≤ $0 tras un pago
  obligatorio, sin liquidación forzada de activos. El jugador en quiebra
  sale del tablero pero conserva todo lo conseguido y vuelve a participar en
  la fase de armado y votación final.

## Estado de implementación

Tracker manual — actualizar al cerrar cada fase (ver
`GUIA_IMPLEMENTACION_CLAUDE_CODE.md` para el detalle de cada una):

- [x] Fase 0 — Setup del repo y contratos de datos. Monorepo pnpm con
      `@mut/shared`, `@mut/server`, `@mut/client`, `@mut/desktop`.
      Validador corrido contra los 3 JSON reales: 4200/4200 jugadores,
      27/27 técnicos, 207/207 clubes, 0 ids duplicados, 0
      posicion/posicionesPosibles vacíos, 37 ligaId de jugadores sin club
      propio (esperado, alimentan Resto del Mundo). Nada modificado en
      `/datos`.
- [x] Fase 1 — Motor de reglas puro. `server/src/engine/` (20 archivos,
      sin red/I/O, `Rng` inyectado): board, pools (elegibilidad + tiers por
      percentil dinámico), compras/subastas/renegociación, cartas de
      prensa (16, sin reposición con remezcla), turnos/descendido,
      bankruptcy, preparación, `reducer.ts` como único punto de entrada
      `(GameState, Accion, Rng) → ResultadoAccion`. Tipos nuevos en
      `shared/src/types/game.ts` (GameState, Accion, etc. — no existían
      antes de esta fase). 128/128 tests verdes (125 en @mut/server incl.
      integración con el dataset real, 3 en @mut/shared), typecheck/lint/
      format limpios.
- [x] Fase 2 — Servidor Colyseus embebible. `server/src/rooms/` (MutRoom:
      valida identidad + `esTurnoDe` antes de invocar al reducer, nunca
      muta en error, loggea toda acción aplicada/rechazada; MutRoomState:
      un solo campo sincronizado `estadoRedJson`, ver decisión de
      estrategia de red más abajo; `proyeccion.ts`: único traductor
      GameState interno → estado de red). `server/src/servidor.ts`
      (`startServer(puerto)`/`stop()`, re-exportado desde `index.ts`).
      Test de integración con 2 clientes reales de colyseus.js contra un
      `startServer` real: preparación completa, puja de subasta real,
      quiebra forzada vía renegociación repetida (seed determinística, no
      dependiente de RNG), reconexión, y assertion explícita de que
      `catalogo` nunca llega al wire. 127 tests verdes, typecheck/lint
      limpios.
- [x] Fase 3 — Shell de Electron (Hostear/Unirse). `/desktop`: main
      process (BrowserWindow + IPC, ciclo de vida del server embebido con
      error estructurado `{ok:false,error}` en puerto ocupado, detección
      de IP LAN, loader de catálogo de `/datos`) + preload (contextBridge,
      4 canales), bundleado con esbuild (ver decisión de build abajo).
      `/client`: Vite + React + `colyseus.js@0.16.x`, pantallas Inicio y
      Lobby (lista en vivo de jugadores unidos vía `lobby:jugadores`, ver
      decisión de broadcast abajo), sin dependencia de `@mut/server`.
      `server/package.json` ahora expone `exports`/`types` (antes
      `@mut/server` no era importable). `onLeave` recorta
      `jugadoresPendientes` pre-partida y re-emite `lobby:jugadores` (gap
      inicial ya cerrado). 128/128 tests server verdes, typecheck/lint
      limpios, smoke test real de Electron sin errores.
- [x] Fase 3.5 — Importar y auditar el export de Claude Design.
      `client/src/design/Monopoly Ultimate Team_ Pantalla de Juego/`
      verificado idéntico byte a byte contra el original (95 archivos,
      7.118.894 bytes) — no se modificó ningún archivo del export.
      `client/src/design/INVENTARIO.md` documenta: los 3 `.dc.html` no son
      componentes React compilables (son artboards del runtime de preview
      de Claude Design, `<x-dc>` + `support.js`, con Babel/React cargados
      en el browser); el código fuente que los generó vive en otro repo
      (`sidios1/Sidios-game`) que no existe en este monorepo, así que la
      lógica de negocio de Fase 4/5 se escribe contra `server/src/engine`,
      no se copia de ahí; `Animaciones.dc.html` sí tiene una spec de
      comportamiento real (timings/easings de dados, ficha, sobre, pago)
      útil como referencia para portar a hooks de React; assets/datos
      dentro del export (fotos, `clubes_monopoly.json`) son solo una
      muestra de 9 personas, no el dataset. Gap real encontrado y
      corregido: `prettier --check` fallaba sobre los binarios del export
      (agregado `client/src/design/` a `.prettierignore` en la raíz y a
      un `client/.prettierignore` nuevo, porque el script `format` de
      `client/package.json` corre con cwd en `client/` y Prettier no
      busca `.prettierignore` hacia arriba). `/datos` ahora se sirve en
      dev sin symlink ni copia: plugin de Vite inline en
      `client/vite.config.ts` (`servirDatos`) que monta un middleware
      solo en `configureServer` apuntando a `../datos` (relativo al
      propio config, no a una ruta de máquina), verificado sirviendo
      `datos/imagenes/jugadores/10264.png` byte a byte. `format`/`lint`/
      `typecheck`/`build` de `@mut/client` verdes.
- [x] Fase 4 — Cliente: tablero + HUD. `client/src/components/` (nuevo):
      `tablero/` (`TableroGrid`, `Celda`, `LogoLiga`, `Ficha` — grid 11x11
      geométrico portado de `Tablero.dc.html`, datos reales desde `CELDAS`
      de `@mut/shared`), `hud/` (`Hud`, `TurnoBanner`, `ListaJugadores`,
      `LogEventos`, `PanelEstado`), `modales/` (`ModalDecisionCompra`,
      `ModalSubasta`, `ModalEleccionPosicion`, `ModalEleccionCarta` — las 3
      últimas necesarias para que el turno no quede trabado, no estaban en
      el pedido original pero son bloqueantes: 22/40 celdas son de liga),
      `toasts/` (`ToastProvider`/`Toast` para las cartas de Prensa
      Deportiva). Ficha animada celda por celda por diffing de
      `posicionTablero` entre snapshots de `EstadoRed` (300ms/celda + salto,
      timings de `Animaciones.dc.html`), sin necesitar valores de dado en
      el estado. `client/src/pantallas/Tablero.tsx` nueva; `App.tsx` decide
      Inicio/Lobby/Tablero según `estadoJuego`/`faseGlobal`; `Lobby.tsx`
      simplificado (ya no decide la transición). Durante
      `faseGlobal:'preparacion'` se muestra `PlaceholderPreparacion` (abrir
      sobres es Fase 5) con el tablero debajo en modo solo-lectura. Ver
      "Decisiones técnicas" para los cambios de contrato que esto exigió en
      `/shared` y `/server` (log de eventos, migración de `board.ts`,
      mensaje de identidad, reemplazo de la carta 12) y el gap de Fase 3
      encontrado y corregido (preload ESM). 172/172 tests verdes en todo el
      monorepo (14 `@mut/shared`, 136 `@mut/server`, 18 `@mut/client`, 4
      `@mut/desktop`), typecheck/lint/format limpios en los 4 paquetes,
      `vite build` de `@mut/client` sin errores. Verificado extremo a
      extremo con 2 instancias reales de Electron (host + invitado) contra
      un servidor embebido real: Hostear → Lobby → Tablero renderizando las
      40 celdas reales, sin errores de consola.
      **Corrección post-cierre:** la primera versión visual no reflejaba
      la referencia real (`Tablero.dc.html`) — cada celda solo tenía una
      franja de color de 10px y el centro era texto dorado sobre fondo
      liso, muy por debajo de "paleta de color por liga" y "marco dorado
      central" que documenta `INVENTARIO.md`. Se corrigió portando
      paleta/gradientes/tipografía verbatim de `Tablero.dc.html`:
      `client/src/tablero/bordeCelda.ts` (detección de borde para
      degradés direccionales), `contrasteTexto.ts` (contraste WCAG real,
      no un umbral naive — documentado inline con el caso del verde MLS
      que un atajo simple falla), `components/tablero/CampoCentral.tsx`
      (campo central decorativo — sin número de `palcoDelClub`, ver
      decisión abajo). Geometría/paleta base/lógica de nombres-precios
      quedaron intactas. **Confirmado con captura real por el usuario**:
      "se ve bien, salvo detalles estéticos menores" — quedan pendientes
      para una pasada de pulido posterior (no bloqueante, no fase
      numerada todavía).
      **Segunda ronda de correcciones visuales (post-cierre, varias
      sesiones):** verificación real con 2 instancias de Electron destapó
      una cadena de bugs de layout no cubiertos por tests/typecheck:
      - `HudSuperior` era overlay encima del tablero (tapaba fila
        superior) → pasó a fila real del layout con su propio alto
        reservado.
      - Sobre de apertura mal centrado (`position:fixed` roto por un
        ancestro con `transform`) → resuelto con `createPortal` a
        `document.body`, inmune a toda esa categoría de bug.
      - Chip de dinero de un jugador con texto superpuesto → causado por
        el overlay del HUD dejando pasar el fondo del tablero por
        transparencia; se resolvió solo al arreglar el overlay, más
        hardening defensivo (`flex-shrink:0`, `white-space:nowrap`).
      - `.tablero-marco` desbordaba su wrapper 20px (padding+border sin
        `box-sizing:border-box`) y `overflow-x:auto` duplicado en
        `html`/`body`/`#root` creaba 3 contenedores de scroll
        independientes, rompiendo el centrado y agregando un scroll
        interno redundante — resuelto dejando `overflow-x` solo en
        `html` (único punto que coincide con el viewport real) y
        ajustando el wrapper a 1020×1020.
      - `.hud-sidebar` se veía como caja gris sólida sin contenido —
        causa real: `html`/`body`/`#root` nunca tuvieron
        `background-color` propio (el export de Claude Design sí lo
        tenía, pero `body{}` no estaba en los prefijos portados en Fase
        3.5) — con nada detrás, el alpha 0.55 del sidebar se mezclaba
        con el blanco default de Chromium en vez del fondo oscuro para
        el que fue calibrado. Fix: `background-color: #101418` en
        `html`.
      - Ventana con `minWidth/minHeight: 1400x900` estimados a ojo,
        nunca medidos — el contenido real superaba el work area de un
        monitor 1080p típico, forzando scroll en uso normal. **Causa
        raíz real:** el HUD apilado arriba del tablero inflaba el alto
        necesario. Se resolvió con un rediseño a 3 columnas (turno+dados+
        plata a la izquierda, tablero al centro sin nada arriba, log a
        la derecha) — bajó el alto necesario a básicamente el del
        tablero solo, más un clamp a `screen.getPrimaryDisplay().
        workAreaSize` en runtime como red de seguridad para pantallas
        chicas. **Confirmado con captura real:** sin scroll, tablero
        completo visible.
- [ ] Fase 5 — Sistema de sobres (verificación visual de sobres
      encadenados y "todos ven todo" con 3+ jugadores todavía pendiente —
      quedó pausada por la ronda de correcciones de layout de Fase 4)

## Ceremonia de sobres iniciales (fuera de la numeración de fases —
## corrección a los ítems #2/#3 del feedback original)

Rediseño del modal de sobres iniciales a "mercado" (galería de 6 slots
por jugador). Implementado con **3 simplificaciones respecto al pedido
original, todas decisiones de diseño confirmadas explícitamente por el
usuario en vivo** — no son gaps ni bugs, no reabrir sin confirmar de
nuevo con él:

- **Sin gate de turno.** Cada jugador abre sus 6 sobres cuando quiera,
  en paralelo e independiente de los demás — no hay secuencia global
  "Usuario 1 termina, recién pasa a Usuario 2".
- **Sobres iniciales 100% aleatorios.** El jugador ya NO elige liga ni
  posición para estos 6 sobres (el motor los sortea con
  `indiceUniforme`) — a diferencia de un sobre normal del tablero, donde
  sigue eligiendo ambas. Reglamento actualizado (sección 1) para
  reflejarlo.
- **Sin animación de reveal.** Las cartas aparecen directo en su slot,
  sin pasar por `RevelacionesActivas` — esa fue construida pensando en
  un revelador a la vez, no varios simultáneos.

Verificado: 132/132 tests server reales, 32/32 client, typecheck/lint
limpios en los 5 paquetes. Confirmado visualmente por el usuario en 3
rondas de rebuild/relaunch.

## Dados visibles (#11 del feedback original)

`shared/src/types/game.ts`: evento `'tirada'` ahora lleva `dado1`/`dado2`
(ya se calculaban en `turnos.ts`, solo se exponían). Cliente:
`components/hud/Dados.tsx` (2 caras con pips + badge "¡Dobles!" si
`dado1 === dado2`), alimentado por un `ultimaTirada` en
`PantallaTablero.tsx` con el mismo mecanismo de diffing que ya usan
toasts/animaciones. Verificado: 132/132 server, 33/33 client, 14/14
shared, typecheck/lint limpios. **Confirmado visualmente por el usuario**
con captura real: valores coinciden con el movimiento de la ficha.

## Baneo de compra por vuelta individual (#6/#8 del feedback original)

Reglamento (sección 1) reescrito: "primera vuelta" **por jugador**, no
"primera ronda" compartida — cada uno se desbanea al completar su propia
vuelta (pasar/caer en Salida). El gate ahora solo bloquea comprar sobres;
impuestos y Prensa Deportiva siempre aplican, sin importar la vuelta.

Engine: nuevo campo `primeraVueltaCompletada: boolean` por jugador
(`shared/src/types/game.ts`). Se marca `true` en dos lugares — al
pasar/caer en GO normal (`turnos.ts`) y en la carta 11 "Portada de
revista" (`cartasPrensa.ts`, que también manda a GO), por consistencia.
El viejo chequeo compartido `rondaActual === 1` se eliminó de
`moverYResolver`; el gate se movió específicamente a la rama
liga/RestoDelMundo/Técnicos de `resolverEfectoDeCelda` — impuesto y
Prensa Deportiva son ramas separadas del mismo switch y nunca pasan por
ahí. `rondaActual`/`totalRondas`/fin de partida y los 6 sobres iniciales
quedaron intactos (confirmado en el diff).

Verificado: 137 tests corridos en este sandbox (sin `/datos`) + los de
`datosReales.integration.test.ts` que no corren acá = 141/141 real
reportado por la sesión, 33/33 client, 14/14 shared, typecheck/lint
limpios. **Confirmado visualmente por el usuario** con las 2 instancias
de Electron: compra bloqueada antes de la vuelta, impuesto/prensa
aplicando igual, un jugador completando su vuelta no desbanea al otro.

## Recalibración de tiers (#5 del feedback original — target >83)

Análisis real del dataset (4200 jugadores, filtrados a las 9 posiciones de
formación) por liga, candidatos con rating≥84: PL 43/254, La Liga 34/236,
Serie A 24/280, Arabia Saudita 11/129, Bundesliga 18/226, Ligue 1 13/201,
MLS 3/189, Liga Portugal 1/136, RDM 118/2547 (115 vía Icons).

Mecanismo elegido: **piso absoluto de rating** (`RATING_MINIMO_RARO = 84`
en `server/src/engine/pools.ts`) para el tier Raro, activo cuando el pool
sostiene `MIN_CANDIDATOS_RARO_ABSOLUTO = 5` candidatos así — en ese modo
"Raro" significa 100% >83 por construcción, no percentil relativo de un
pool que puede ser débil. Pesos de sorteo en modo híbrido: **5/20/75**
liga regular, **5/15/80** celda más cara, **10/20/70** Resto del Mundo.
MLS (3 candidatos) y Liga Portugal (1 candidato) no alcanzan el umbral —
quedan en modo **fallback** (percentil puro, como antes: 20/35/45 liga
regular, documentado como limitación real del dataset en
`REGLAS_MONOPOLY_ULTIMATE_TEAM.md` sección 3.2, no maquillado forzando un
piso que vaciaría el pool Raro de esas ligas en la primera partida).

Verificado: 188 tests corridos en este sandbox (141 server + 33 client +
14 shared, sin `/datos`) + los de `datosReales.integration.test.ts` que
no corren acá = 196/196 real reportado por la sesión, typecheck/lint
limpios.
- [x] Fase 6 — Armado final + votación. Cierra el hueco #2 de la sección 8:
      la fase de armado/votación ahora vive dentro del mismo `GameState`/
      reducer/`MutRoom` que el tablero (no una Room de Colyseus aparte, ni
      lógica separada) — `faseGlobal` pasa a `'preparacion' | 'tablero' |
      'armado' | 'votacion' | 'finalizado'`, y `avanzarTurno` dispara
      `iniciarFaseArmado` (nuevo `server/src/engine/armado.ts`) en vez de
      ir directo a `'finalizado'`. Armado: paralelo (patrón de
      `preparacion.ts`, sin `esTurnoDe`), `SLOTS_ARMADO`/
      `MAPEO_SLOT_POSICION` nuevos en `shared/src/types/game.ts` (DFC1/
      DFC2 y MC1/MC2 distinguen los slots repetidos), `asignarSlotArmado`
      valida `EntradaMiClub.posicionElegida` contra el slot y que la misma
      carta no ocupe dos slots. Timer real de 5 minutos (configurables via
      `configuracion.minutosArmado`, default 5, mismo patrón sin UI que
      `totalRondas`) con `this.clock.setTimeout` de Colyseus en
      `MutRoom.ts` (tipo `Delayed` derivado por indexed-access en vez de
      importar `@colyseus/timer` directo, que es dependencia transitiva
      de `@colyseus/core` no expuesta bajo pnpm estricto) + un safety net
      en `reducirEstado` (4to parámetro opcional `ahora`, default
      `Date.now()`) que fuerza el vencimiento si una acción llega después
      del deadline. Botón "Listo" (`marcarListoArmado`) para terminar
      antes de tiempo si todos confirman — decisión de conveniencia
      confirmada con el usuario, no es del reglamento. Votación
      (`server/src/engine/votacion.ts`): 12 categorías, todos contra
      todos, autovoto permitido; 0 candidatos = sin ganador (slot vacío
      para todos); 1 candidato = gana automático sin votar; empate angosta
      `candidatos` a los empatados y resetea `votos`, sin límite de
      rondas. `CategoriaVotacion.entradas` (jugadorId → `ReferenciaEntrada`)
      guarda qué carta tenía cada candidato en ese slot — capturado al
      crear la votación porque `EstadoArmado.asignaciones` ya no existe en
      esa fase, solo para que el cliente pueda mostrar la carta real, la
      votación en sí siempre es por jugadorId. Resultado final: empate en
      categorías ganadas abre un runoff directo entre empatados
      (`votacion.desempateFinal`) — única lectura sensata de "revotar el
      resultado final" ya que no hay una categoría concreta que revotar;
      resuelto únicamente por voto, nunca por rating/heurística.
      `estado.votacion` no se limpia al llegar a `'finalizado'` (a
      diferencia de `armado`), para que la pantalla de resultado lea el
      detalle completo sin depender del recorte a 3 eventos de
      `proyectarEstadoRed`. Cliente:
      `client/src/components/armado/PantallaArmado.tsx` (grilla paralela
      + banco de cartas, interacción por click sin drag&drop, reusa el
      patrón de `PreparacionSobres.tsx`), `ContadorArmado.tsx`,
      `client/src/components/votacion/PantallaVotacion.tsx` (12
      categorías + bloque de desempate) y `PantallaResultadoFinal.tsx`
      (gap real detectado: `faseGlobal:'finalizado'` no tenía ninguna
      pantalla hasta ahora). Verificado: 231 tests (14 shared, 182 server
      incl. 2 tests de integración nuevos con el timer real de Colyseus
      disparando la transición sin ninguna acción de cliente, 35 client),
      typecheck/lint/format limpios en los 4 paquetes, `vite build` sin
      errores. **Confirmado con 2 instancias reales de Electron** (host +
      invitado): partida completa preparación→tablero→armado→votación,
      incluida una categoría real con 2 candidatos votada por ambos
      jugadores y resuelta sin errores — sin ninguna acción rechazada en
      todo el log de la Room.
- [x] Fase 7 — Selección real de club. Nueva `faseGlobal: 'seleccionClub'`
      **primero** en la secuencia (antes de `'preparacion'` — reglamento
      sección 1 reordenado para coincidir, confirmado con el usuario).
      Reusa `ordenAsientos`/`turnoActualIndex` existentes, sin sub-estado
      nuevo — "club ya tomado" se detecta escaneando
      `jugadores[].clubTokenId`. Turno-gateado, rechaza clubes repetidos,
      auto-transiciona a `'preparacion'` cuando todos eligieron.
      `clubesDisponibles: Club[]` (207 clubes) viaja completo por
      `estadoRedJson` — sin problema de privacidad a diferencia del
      catálogo de 4200 jugadores, que sigue server-only. Fichas en el
      tablero muestran el escudo real (`datos/imagenes/logos-club/
      {id}-clara.png`, servido local — se evitó a propósito la URL de CDN
      del dataset para no romper el principio de "todo servido desde
      disco"), con la paleta de color vieja como anillo de borde para
      desambiguar rápido. 190 tests server (este sandbox, sin `/datos`),
      35 client, typecheck/lint/build limpios en los 5 paquetes.
      **Confirmado visualmente por el usuario** con 2 instancias de
      Electron: selector de club antes de los sobres, rechazo de club
      repetido, fichas con escudo real.
- [x] Fase 8 — Intercambio entre jugadores. Cierra el hueco #4 de la
      sección 8: "libre en cualquier momento, dinero y/o jugadores" — el
      reglamento no especifica más que eso, así que dos decisiones de
      diseño se confirmaron con el usuario antes de implementar (no las
      reabrir sin volver a confirmar): **fases habilitadas** = todas menos
      `'armado'` (ahí las cartas quedan referenciadas por
      `armado.asignaciones`, mover una dejaría una referencia colgante) y
      `'finalizado'` (ya bloqueado globalmente); **presupuesto negativo** =
      se bloquea siempre para ambos lados, igual que `comprarSobre` — un
      intercambio nunca puede quebrar a nadie. Motor:
      `server/src/engine/intercambio.ts` (nuevo) —
      `proponerIntercambio`/`aceptarIntercambio`/`rechazarIntercambio`/
      `cancelarIntercambio`, ninguna usa `esTurnoDe` (funcionan sin
      importar el turno). `aceptarIntercambio` re-valida ownership de
      cartas y presupuesto contra el estado ACTUAL (no el de cuando se
      propuso, que pudo cambiar mientras la propuesta esperaba respuesta)
      antes de mover nada — atómico, sin estados intermedios. `reducer.ts`
      no pudo usar el mecanismo existente `FASE_REQUERIDA` (exige una
      única fase fija por acción) para "cualquiera menos armado": se
      agregó un chequeo especial (`ACCIONES_INTERCAMBIO`) antes de ese
      lookup. `GameState.intercambios: PropuestaIntercambio[]` viaja
      completo por `estadoRedJson` sin redacción (a diferencia de
      `armado`) — el reglamento no pide secreto para intercambios, y las
      plantillas ajenas ya viajan sin redactar en `'tablero'`. Extraída
      `coincideConEntrada` (antes privada en `renegociacion.ts`) a
      `miClub.ts` para reusarla desde `intercambio.ts`. Cliente: tab
      "Intercambios" nuevo en `HudLateral` (`client/src/components/
      intercambio/PanelIntercambio.tsx`) — selector de destinatario,
      selección de cartas propias/ajenas a ofrecer/pedir, montos de
      dinero, listas de propuestas recibidas (Aceptar/Rechazar) y
      enviadas (Cancelar), badge con la cantidad de pendientes. Verificado:
      214/214 tests server (incluye integración real con 2 clientes
      Colyseus proponiendo/aceptando sin ser el turno de ninguno), 37/37
      client, 4/4 desktop, typecheck/lint/build limpios en los 5 paquetes.
      **Confirmado visualmente por el usuario** con 2 instancias reales de
      Electron (host + invitado, partida de 4 rondas): propuesta,
      aceptación, rechazo y cancelación de intercambio funcionando sin
      errores.
- [x] Fase 9 — Configuración de host. Cierra el hueco #5 de la sección 8:
      "cantidad de rondas configurable por el host, no hay control expuesto
      todavía". El motor no necesitó ningún cambio — `server/src/engine/
      turnos.ts:254` ya leía `estado.configuracion.totalRondas`
      dinámicamente (nunca hubo una constante hardcodeada ahí) y
      `server/src/engine/armado.ts:28` ya leía
      `estado.configuracion.minutosArmado ?? MINUTOS_ARMADO_POR_DEFECTO`;
      el hueco real era 100% de cliente: `App.tsx` mandaba
      `configuracion: { totalRondas: TOTAL_RONDAS_PLACEHOLDER }`
      (constante fija = 30) y nunca mandaba `minutosArmado`, sin ningún
      control de UI para ninguno de los dos. `cantidadJugadores` (2-6) y
      `puerto` (default 2567) ya eran inputs reales, pero vivían como
      formulario inline dentro de `Inicio.tsx` (rama local `modo ===
      'hostear'`), no como pantalla propia. Se extrajo a
      `client/src/pantallas/ConfiguracionHost.tsx` (nueva, sigue la
      convención de una pantalla = un archivo ya usada por `Lobby`/
      `Tablero`/`PantallaArmado`/etc.) con los 5 campos: `nombre`,
      `cantidadJugadores`, `puerto`, `totalRondas` (nuevo, default 30,
      `min={1}`) y `minutosArmado` (nuevo, default 5, `min={1}`) — los
      mínimos son solo piso de UI (evitar 0 rondas o un timer de 0
      minutos), el reglamento no define cotas numéricas para ninguno de
      los dos. `App.tsx` gana un estado de ruteo mínimo (`pantalla:
      'inicio' | 'configuracionHost'`) para intercalarla entre `Inicio` y
      `Lobby`; `Inicio.tsx` pierde la rama `hostear` y expone
      `onElegirHostear` en su lugar. `client/src/config/constantes.ts`:
      `TOTAL_RONDAS_PLACEHOLDER` renombrada a `TOTAL_RONDAS_POR_DEFECTO`
      (deja de ser placeholder, es default real editable) y nueva
      `MINUTOS_ARMADO_POR_DEFECTO = 5` (duplicado a mano del valor del
      motor, mismo criterio que `SOBRES_INICIALES_POR_JUGADOR_CLIENTE`).
      `client/src/colyseus/conectar.ts` sin cambios — `configuracion:
      ConfiguracionPartida` ya aceptaba ambos campos. Sin tests nuevos de
      componente: `@mut/client` no tiene infraestructura de testing de
      componentes React (vitest en `environment: 'node'`, sin jsdom/RTL)
      y ninguna otra pantalla la tiene tampoco — no se introdujo ese
      precedente para un formulario de 5 campos. Verificado: 14/14 shared,
      214/214 server (sin tocar los ~17 fixtures existentes con
      `totalRondas: N` en 9 archivos de test), 37/37 client, 4/4 desktop,
      typecheck/lint/build limpios en los 5 paquetes. **Confirmado
      visualmente por el usuario** con 2 instancias reales de Electron:
      host configuró valores no-default (jugadores=3, puerto=2568,
      rondas=4, armado=1), la pantalla de configuración apareció entre
      "Hostear partida" y el Lobby, y el invitado se conectó correctamente
      al puerto custom.
- [x] Fase 10 — Build final `.exe` portátil. `desktop/electron-builder.yml`
      (nuevo): target `portable` para Windows, `asar: true`,
      `extraResources` para `../client/dist` → `resources/client` y
      `../datos` → `resources/datos`, ícono `build/icon.ico`,
      `publish: null`. `desktop/build/icon.ico` generado con un script
      one-off (`desktop/scripts/generar-icono-placeholder.mjs`) que escribe
      a mano los bytes de un `.ico` clásico (BMP/DIB, 256×256 sólido —
      Windows/electron-builder exige mínimo 256×256, un intento inicial a
      32×32 falló el build) sin depender de red ni herramientas externas.
      `desktop/src/main/rutas-empaquetado.ts` (nuevo):
      `resolverRutaDatos(empaquetado)`/`resolverRutaCliente()` — no importa
      `electron` (recibe el flag por parámetro), mismo patrón de
      testabilidad ya establecido para `catalogo.ts`/`servidor-embebido.ts`.
      `catalogo.ts` migró su `resolveDatosDir` privado a este helper
      compartido (`cargarCatalogoDesdeDisco(empaquetado = false)`, default
      preserva el test existente sin cambios).
      `desktop/src/main/servidor-estatico.ts` (nuevo): server HTTP con
      `node:http` puro (sin dependencia nueva), solo `127.0.0.1`, **puerto
      autoasignado por el OS** (nunca fijo — dos `.exe` conviven en la
      misma PC), sirve `client/dist` en `/` (con fallback SPA a
      `index.html`) y `/datos` en `/datos/*`. Existe porque
      `rutasImagenes.ts` arma URLs absolutas (`/datos/imagenes/...`) que
      `loadFile`/`file://` no resuelve igual que el dev server de Vite —
      la rama `app.isPackaged` de `crearVentanaPrincipal` (antes un
      placeholder `TODO(Fase 10)`) ahora arranca este server y hace
      `loadURL` a su URL real. Verificado end-to-end con curl real contra
      el `.exe` empaquetado: `GET /`, `GET /datos/<json>` y
      `GET /datos/imagenes/logos-club/<archivo>.png` devuelven 200 con
      contenido correcto.
      `app.requestSingleInstanceLock()` agregado (gap real, no pedido
      explícitamente): generaliza a producción el mismo criterio que
      `MUT_USERDATA_SUFFIX` en dev — si el lock ya lo tiene otra instancia,
      esta se aísla con su propio `userData` (sufijo `-<pid>`) en vez de
      competir por el perfil de Chromium. Catch explícito agregado al
      `app.whenReady().then(...)` (antes sin manejo de error): sin él, una
      excepción ahí queda como unhandled rejection silencioso — el proceso
      sigue vivo pero sin ventana ni servidor, indistinguible desde afuera
      de un arranque exitoso; ahora loggea y sale con código 1. Un
      `console.log` con la URL real cargada (solo en producción) quedó
      como diagnóstico permanente, útil para soporte.
      **`node_modules` real para electron-builder vía `pnpm deploy`:**
      electron-builder no resuelve de forma confiable el `node_modules`
      symlinkeado de pnpm (estructura `.pnpm` + virtual store). Solución:
      `desktop/package.json` gana `predist` (`pnpm run build:main && pnpm
      --filter . deploy ./dist/deploy-app --prod --legacy && pnpm
      install`) — `pnpm deploy` (con `--legacy`, la única variante que
      funcionó: el modo no-legacy exige `inject-workspace-packages=true`
      en el workspace, que no está configurado y no vale la pena activar
      solo por esto) produce un `node_modules` autocontenido en
      `dist/deploy-app`, que `electron-builder.yml` remapea vía `files`
      (`from: dist/deploy-app/node_modules` → `to: node_modules`).
      **Gap real encontrado y corregido:** `pnpm --filter . deploy ...
      --prod --legacy` dejaba el estado de instalación del *workspace
      raíz* marcado como "solo producción" — el siguiente `pnpm run
      <lo-que-sea>` en cualquier paquete disparaba el chequeo automático de
      pnpm de sincronización de deps (`runDepsStatusCheck`) y borraba
      **todas** las devDependencies del monorepo (`electron`,
      `electron-builder`, `eslint`, `vitest`, etc.) sin avisar más que un
      resumen de paquetes removidos. Por eso `predist` termina con `&&
      pnpm install` (plano, sin `--prod`) — puramente aditivo, nunca
      dispara el prompt interactivo de confirmación de borrado que sí
      rompía bajo un shell sin TTY. Cualquier fase futura que toque el
      pipeline de build debe mantener ese `pnpm install` final o va a
      volver a corromper las devDependencies del workspace en la primera
      ejecución posterior de cualquier script.
      Verificado que electron-builder unpackea automáticamente el único
      binario nativo real de la cadena de dependencias
      (`@msgpackr-extract`, prebuilt, no requiere build) a
      `app.asar.unpacked` sin necesidad de configurar `asarUnpack` a mano
      — `bufferutil`/`utf-8-validate` (opcionales de `ws`) y
      `msgpackr-extract` (bloqueado explícitamente por
      `allowBuilds: false` en `pnpm-workspace.yaml`) confirmados ausentes
      del paquete final. `package.json` raíz gana `build:exe` (client
      build → `desktop dist`).
      `README.md` nuevo en la raíz (no existía) con comando de build y
      nota de Windows Defender Firewall. `eslint.config.js` raíz: agregado
      `**/release/**` a los `ignores` globales (el output de
      electron-builder no estaba cubierto) y un patrón
      `**/scripts/**/*.{js,ts,mjs,cjs}` a la lista de archivos sin
      linting type-aware (mismo criterio que `*.config.*`, con `globals`
      mínimos de Node agregados a mano para ese bucket, ya que no hay
      dependencia `globals` en el repo).
      **Verificación: 100% automatizada, por decisión explícita del
      usuario — a diferencia de fases 3-9, esta fase NO tiene confirmación
      visual humana del flujo de UI completo** (click en "Hostear
      partida" → Lobby → invitado uniéndose). Lo verificado: 269/269 tests
      (14 shared, 37 client, 214 server, 4 desktop), typecheck/lint
      limpios en los 5 paquetes, build end-to-end reproducible desde cero
      dos veces seguidas, inspección de `resources/` (client + datos
      completos, `node_modules/@colyseus/**` con contenido real), y —más
      allá de solo "el proceso no crashea"— **dos instancias reales del
      `.exe` corriendo simultáneamente en la misma PC, cada una sirviendo
      su propio servidor HTTP local en un puerto distinto autoasignado,
      con `curl` confirmando 200 en `/`, en un JSON de `/datos` y en una
      imagen real de `/datos/imagenes/`**, sin colisión de puertos ni
      crashes. Sesión futura: si se quiere cerrar el gap de verificación
      visual (click real en la UI empaquetada), no asumir que ya está
      cubierto por esta fase.
- [ ] Fase 11 — Testing multijugador y balance

## Decisiones técnicas que surgieron durante la implementación

Estas no estaban en el plan original pero ya son parte del contrato del
motor — cualquier fase nueva las hereda, no las reabre:

- **`catalogo` es parte de `GameState`.** El reducer necesita los datasets
  (jugadores/técnicos/clubes) dentro del propio estado para seguir siendo
  puro, sin I/O externo. **Importante para la Fase 2:** Colyseus sincroniza
  el estado por delta a todos los clientes — la Room NO debe mapear
  `GameState` completo (con `catalogo` adentro, ~4200 jugadores) directo al
  schema sincronizado por red. Los clientes ya tienen el dataset empaquetado
  localmente. La Room tiene que separar "estado interno del motor" (con
  catálogo, para pureza) de "estado que efectivamente viaja por red" (sin
  catálogo, o con referencias por id).
  → **Resuelto en Fase 2:** `proyeccion.ts` es el único punto que hace esa
  traducción — quita `catalogo` y convierte los dos campos `Set<number>` de
  pools a arrays (los `Set` no son serializables en JSON tal cual). Ninguna
  otra parte del código debe traducir GameState → red por su cuenta.
- **`ReferenciaEntrada`** en la ventana de renegociación forzada, para
  identificar exactamente qué carta transferir al 200% compuesto.
- **`esTurnoDe` como contrato, no como detalle de implementación.** Se
  cerró un hueco real: `comprarSobre`, `elegirPosicionSobre`,
  `declinarYSubastar` y las 4 acciones de elección de carta no validaban
  turno originalmente. Cualquier acción nueva que agreguen las fases que
  faltan (selección de club, armado, etc.) debe o bien validar turno con
  `esTurnoDe`, o estar explícitamente en la lista de acciones "en cualquier
  momento" del reglamento (hoy solo el intercambio, sección 3 / fase 8). No
  asumir "sin validación" como default nunca más.
- **Estrategia de sincronización de red: un solo campo JSON, no árbol de
  Schema granular.** `MutRoomState` expone un único campo
  `estadoRedJson: string`; cada cambio se aplica con
  `this.state.estadoRedJson = JSON.stringify(proyectarEstadoRed(estado))`
  y el cliente hace `JSON.parse(room.state.estadoRedJson)`. Se descartó
  deliberadamente un árbol de clases `Schema` con `@type()` por campo: para
  la escala real del proyecto (2-6 jugadores en LAN/localhost) el ahorro de
  bandwidth de un diffing granular no compensa tener que mantener DOS
  representaciones del mismo estado sincronizadas a mano en cada fase
  futura. Si alguna sesión propone migrar a Schema granular, la respuesta
  por defecto es no, salvo que aparezca una razón de escala que no existe
  hoy. **Resuelto en Fase 4:** ver el ítem del log de eventos más abajo —
  `proyectarEstadoRed` ya recorta a los últimos 3.
- **Colyseus server pineado a la línea 0.16.x.** Es la única línea con
  wire-compatibility confirmada contra la versión publicada de
  `colyseus.js` (0.17/0.18 rompen el protocolo en silencio, sin error
  visible). **Cualquier fase que agregue `colyseus.js` del lado cliente**
  (fase 3 en adelante) debe fijar la misma línea 0.16.x — no actualizar
  ninguno de los dos lados de forma independiente sin verificar
  compatibilidad de wire protocol primero.
- **`gracefullyShutdown` de Colyseus deshabilitado explícitamente.** El
  default (`true`) instala un handler global de `uncaughtException` que
  llama `process.exit(1)`. Como este servidor corre **embebido en el mismo
  proceso** que la UI de Electron del host (fase 3), ese default mataría
  toda la app del host —no solo el servidor— ante cualquier excepción no
  capturada. No reactivar esto en ninguna fase futura sin extraer primero
  el servidor a un proceso separado.
- **Toda la UI vive en `/client`, `/desktop` nunca renderiza pantallas
  propias.** Incluye Hostear/Unirse y el lobby (fase 3): `/desktop` carga
  el bundle de `/client` en un `BrowserWindow`
  (`loadURL('http://localhost:5173')` en dev, `loadFile('../client/dist/
  index.html')` en prod) y solo se ocupa de orquestar — arrancar/detener el
  servidor embebido, exponer IP local vía IPC, y empaquetar. Ninguna fase
  futura debería agregar HTML/UI directamente en `/desktop`.
- **`/client` nunca depende de `@mut/server`.** Solo consume
  `@mut/shared` (tipos) y habla con la Room por `colyseus.js`. Si una fase
  futura tienta a importar algo de `@mut/server` directo desde el cliente,
  es señal de que ese algo debería ser un tipo compartido o un mensaje de
  red, no un import cruzado.
- **`/desktop` se bundlea con esbuild, no con `tsc` solo.** `tsc` dejaba
  el import "bare" de `@mut/server` sin resolver para el runtime real de
  Node de Electron. La config (`esbuild.config.mjs`) bundlea el TS interno
  del workspace (`@mut/server`, `@mut/shared`) pero mantiene `electron` y
  `@colyseus/*` como external — y esos dos se agregaron como dependencias
  directas de `desktop/package.json` porque el linking estricto de pnpm no
  los exponía ahí de otra forma. **Fase 10** (build del `.exe` portátil)
  tiene que construir sobre este mismo bundling, no reemplazarlo por otra
  herramienta.
- **Tests de integración: esperar broadcasts es racy si es ingenuo.** "Esperar
  el próximo mensaje que llegue" es incorrecto porque un broadcast puede
  llegar antes o después de que resuelva `joinOrCreate()`. El patrón
  correcto, ya usado en `MutRoom.integration.test.ts`, es un helper
  basado en predicado: primero revisa si el valor esperado ya llegó, y si
  no, espera el próximo mensaje que matchee. Cualquier test nuevo que
  espere un broadcast (fase 6 en adelante va a tener varios) debe reusar
  ese helper, no reescribir un "esperar el siguiente mensaje" a mano.
- **Log de eventos real en `GameState` (`eventos: EventoLog[]`), no
  inferido por diffing en el cliente.** Decisión tomada en Fase 4 con el
  usuario: el motor pushea un `EventoLog` (`shared/src/types/game.ts`,
  discriminado por `tipo`: `tirada`/`pago`/`compra`/`subasta`/
  `cartaPrensa`/`entroADescendido`/`quiebra`) en cada punto relevante de
  `turnos.ts`, `cartasPrensa.ts`, `compras.ts`, `subastas.ts`,
  `renegociacion.ts` y `bankruptcy.ts` (`aplicarPagoObligatorio` centraliza
  el push de `'quiebra'`, ahora recibe `estado` como primer argumento).
  `monto` en `'pago'` lleva signo (+ingreso/-egreso) para no duplicar
  variants. El motor acumula el historial completo (útil para tests:
  `server/src/engine/eventos.test.ts`); `proyectarEstadoRed`
  (`server/src/rooms/proyeccion.ts`) recorta a los últimos 3 antes de
  mandarlo por red (`server/src/rooms/proyeccion.test.ts`). El texto de
  las cartas de Prensa Deportiva (y de todo lo demás) vive **solo** en el
  cliente (`client/src/tablero/textoCartaPrensa.ts` /
  `client/src/components/formatoEventos.ts`) — el servidor nunca manda
  strings, solo números/ids.
- **`CELDAS` (las 40 celdas) y sus funciones/constantes puras migraron de
  `server/src/engine/board.ts` a `shared/src/data/board.ts`.** El cliente
  no puede depender de `@mut/server` (ver más abajo), y necesitaba el dato
  real de celdas para el tablero — el tipo `CeldaConfig` ya vivía en
  `@mut/shared`, faltaba el dato. `server/src/engine/board.ts` quedó como
  un re-export puro desde `@mut/shared` para no romper los imports
  internos del motor (`cartasPrensa.ts`, `compras.ts`, `subastas.ts`,
  `turnos.ts`, `descendido.ts`). Extracción pura, sin cambio de
  comportamiento — cualquier fase futura que necesite tocar el layout del
  tablero edita `shared/src/data/board.ts`, no el re-export.
- **Mensaje `'identidad'` nuevo en `onJoin` (`MutRoom.ts`).** Gap real: el
  cliente no tenía forma de saber con qué `jugadorId` (`j1`/`j2`/...) armar
  sus `Accion` — `jugadorIdPorSession` vivía solo en el servidor. Se agregó
  `client.send('identidad', { jugadorId })` justo después de asignar el
  id, simétrico a `broadcastLobbyJugadores` (mensaje aparte del schema
  sincronizado, no toca `MutRoomState`). El cliente lo escucha una vez en
  `App.tsx` y guarda `miJugadorId`.
- **Carta 12 reemplazada: "Suspensión mediática" (retrocede 3 casillas) →
  "Bono de contrato" (avanza hasta la próxima celda de Prensa Deportiva,
  sin cobrar).** Decisión de reglas tomada en Fase 4 con el usuario, ya
  reflejada en `REGLAS_MONOPOLY_ULTIMATE_TEAM.md` sección 4. Motivo: la
  animación de ficha del cliente difea `posicionTablero` y siempre anima
  hacia adelante (mod 40) — la vieja carta 12 era el único movimiento
  no-forward de las 16 cartas. La nueva sigue el mismo patrón recursivo que
  la vieja (mueve y llama `resolverEfectoDeCelda`, que al caer en Prensa
  Deportiva encadena otro robo de carta) pero nunca retrocede, eliminando
  el caso especial de raíz en vez de parchearlo en el cliente.
- **Gap real encontrado y corregido en Fase 4 (pero es de la Fase 3):
  el preload de Electron se bundleaba como ESM y el runtime sandboxeado
  de Electron no lo soporta.** `webPreferences.sandbox: true`
  (`desktop/src/main/index.ts`) hace que el preload lo corra un runtime
  propio de Electron ("sandbox_bundle") que no pasa por el loader de
  módulos de Node — no le importa el `"type": "module"` de
  `package.json`, simplemente no entiende `import`/`export` y falla en
  runtime (no en build) con `SyntaxError: Cannot use import statement
  outside a module`, silenciosamente atrapado por Electron (solo aparece
  en la consola del renderer, nunca en la terminal del proceso principal).
  Efecto real: `window.mut` nunca se exponía, así que "Hostear partida"
  quedaba colgado para siempre en "Iniciando..." (el `await` de
  `window.mut.iniciarServidorEmbebido` en `App.tsx` tira antes de llegar a
  cualquier `try/catch`). `desktop/esbuild.config.mjs` ahora hace 2 builds
  separados: `main` sigue en `format: 'esm'`, `preload` pasa a
  `format: 'cjs'`. Encontrado recién en Fase 4 al verificar el flujo
  Hostear→Lobby→Tablero de punta a punta con 2 instancias reales de
  Electron — el "smoke test" de Fase 3 aparentemente no llegó a ejercitar
  el bridge de IPC. **Cualquier fase futura que toque `desktop/src/preload`
  debe seguir compilándolo a CJS, nunca a ESM, mientras `sandbox: true`
  siga activo.**

## Notas de entorno (no son bugs del repo)

- **corepack:** en máquinas donde `corepack enable` no se corrió nunca,
  `pnpm run validate:data` desde la raíz puede fallar por PATH al invocar
  pnpm anidado. Solución de una vez por máquina: `corepack enable`. Si
  vuelve a pasar, no es señal de romper el scaffolding — es setup de la
  PC, no del proyecto.
- **`declare` en campos de `@colyseus/schema`:** las semánticas de class
  fields de ES2022 en TS pisan silenciosamente el getter/setter de
  change-tracking del decorador `@type()` si el campo no se declara con
  `declare`. Sin esto, Colyseus no tira error — simplemente ningún patch de
  estado llega nunca a los clientes. Cualquier clase `Schema` nueva que se
  agregue (poco probable dado que se optó por un solo campo JSON, pero por
  si aparece alguna en fases de lobby/config) tiene que usar `declare` en
  cada campo con `@type()`.
- **`autoInstallPeers` de pnpm:** el peer opcional `@pm2/io` de
  `@colyseus/core` se auto-instalaba y crasheaba bajo el canal IPC de
  workers de Vitest. Deshabilitado con `autoInstallPeers: false` en
  `pnpm-workspace.yaml`. No es un bug del proyecto — es una interacción
  específica pnpm + Vitest + ese peer opcional.

## Cómo trabajar en este repo

- El **motor de reglas** (`/server/engine`) debe ser puro y testeable sin
  red: recibe `(estado, acción) → nuevo estado`. Esto permite tests
  unitarios exhaustivos de las reglas (sobre todo las de la sección 3, 4 y 5
  del reglamento) antes de cablear el multiplayer.
- El **servidor** (`/server`) se consume como librería, nunca asumas que
  hay una URL de servidor deployada — siempre se arranca en el proceso de
  Electron del host.
- Cualquier cambio de regla se refleja primero en
  `REGLAS_MONOPOLY_ULTIMATE_TEAM.md`, después en el motor — el documento es
  la fuente de verdad, no el código.
- No commitear cambios a `/datos` — es de solo lectura, ya scrapeada, con
  licencia de uso privado/no comercial (ver nota de licencia en su README).
- **Ninguna fase con componentes visuales se cierra solo con tests/
  typecheck/lint.** Esos verifican que el código funciona, no que se vea
  como la referencia de diseño (`/client/src/design`). Hace falta una
  captura o verificación visual real (2 instancias de Electron, como en
  fases 3-5) antes de marcar `[x]` en el tracker. Ya pasó una vez en Fase
  4 que se cerró sin esto y hubo que reabrirla — no repetir.

## Armado privado + layout FIFA + drag&drop, votación por rondas
## (feedback post-Fase 6)

**Privacidad del armado, server-verificada.** `EstadoArmado.asignaciones`
viajaba completo por `estadoRedJson` a todos los clientes sin filtrar —
confirmado con captura real, cualquiera veía la formación de los demás.
Fix en `server/src/rooms/proyeccion.ts` (`redactarArmado`): cada carta
real se reemplaza por un marcador constante (`MARCADOR_OCUPADO`) en el
campo sincronizado — se ve qué slots están ocupados, nunca qué carta hay
en cada uno, ni para uno mismo. La formación real de cada jugador viaja
por un **mensaje privado aparte** dirigido solo a su propio socket
(`MutRoom.enviarAsignacionesPrivadasDeArmado`, mismo patrón que
`identidad`). Gotcha real encontrado: como el marcador es constante,
`@colyseus/schema` no detecta cambio si dos asignaciones distintas
producen el mismo JSON redactado — por eso el mensaje privado es el canal
real de confirmación, no `estadoRedJson`. Al pasar a `'votacion'`,
`armado` es `null` en el propio `GameState`, así que la visibilidad
completa vuelve sola sin caso especial.

**Layout tipo FIFA/EA FC.** `client/src/tablero/formacionArmado.ts`
(nuevo): posiciones porcentuales de cada slot en una cancha vertical
4-3-3 (arco propio abajo, ataque arriba), referencia libre de distancias
de EA FC, no coordenadas copiadas. Técnico queda afuera de la línea de
campo a propósito (banca aparte).

**Drag and drop.** API nativa de HTML5, sin dependencia nueva — con
fallback de click-seleccionar-luego-click-slot intacto como alternativa.

**Votación por rondas.** `PantallaVotacion.tsx` rediseñada: una categoría
visible a la vez en vez de las 12 en grilla, avanza cuando todos
conectados votaron esa categoría (mismo criterio de avance que
`preparacion`/`armado`, no un mecanismo nuevo). Orden de categorías:
textual del reglamento (`SLOTS_ARMADO`), confirmado explícitamente en vez
de asumido. Revotación por empate se muestra como una ronda más de la
misma secuencia. Lógica de `votacion.ts` (conteo, empates, ganador solo
por voto) intacta — esto fue puramente de presentación.

**Flakiness real encontrada y corregida en el test de privacidad.** El
test que verifica que la carta de j1 nunca sale por red enganchaba su
listener de mensaje privado DESPUÉS de que la partida ya había entrado en
armado (broadcast ya podía haber salido) — mismo patrón de bug ya
documentado en Fase 2 ("esperar el próximo mensaje" es racy). Se
resolvió con `crearSondaMensajes`/`esperarCantidadDeMensajes`, reusando
el patrón de predicado ya establecido (`crearSondaEstado`/
`esperarEstadoQue`), enganchando la sonda de j2 dentro de
`crearPartidaHastaArmado`, antes de que la fase avance. De paso encontraron
un segundo bug real del propio test: `JSON.stringify(armado completo)`
podía dar falso positivo porque `armado.deadline` (timestamp epoch-ms)
puede contener por casualidad los dígitos de un `jugadorId` chico — la
aserción se acotó a `armado.asignaciones`, el único campo que
efectivamente podría filtrar la referencia real.

Verificado: 5 corridas limpias seguidas de la suite completa de server
en este sandbox (182/182 tests reales cada vez, el único "failed" es
siempre `datosReales.integration.test.ts` por `/datos` ausente acá),
35/35 client, typecheck/lint/build limpios en los 5 paquetes.
**Confirmado visualmente por el usuario** con 2 instancias de Electron:
privacidad real (un jugador no ve la formación del otro), drag&drop
funcionando, fallback de click intacto.
