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
5. **Cantidad de rondas configurable por el host:** el reglamento lo exige,
   no hay control expuesto todavía.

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
- [ ] Fase 5 — Sistema de sobres
- [ ] Fase 6 — Armado final + votación
- [ ] Fase 7 — Selección real de club
- [ ] Fase 8 — Intercambio entre jugadores
- [ ] Fase 9 — Configuración de host
- [ ] Fase 10 — Build final `.exe` portátil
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
