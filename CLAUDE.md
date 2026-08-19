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

Ya existe un export de código (HTML/CSS/JS o React) hecho en Claude Design
con tablero, animaciones y assets visuales — se reusa tal cual, no se
reconstruye desde cero. Convención de carpetas dentro de `/client/src`:

- **`/design`** → el export tal cual, sin tocar, como baseline de
  referencia (más un `INVENTARIO.md` que audita qué hay — ver Fase 3.5 de
  la guía).
- **`/components`** → la versión adaptada que efectivamente usa la app:
  mismos componentes del export, pero conectados al GameState real de la
  Room de Colyseus en vez de a datos mock/estáticos.
- **`/assets/design`** → los assets propios del export (iconos, texturas
  de UI, fuentes) — bundleados por Vite. **No confundir con `/datos`**
  (fotos reales de jugadores/clubes/técnicos): eso sigue siendo el dataset
  aparte, de solo lectura, nunca se mezcla ni se copia dentro de
  `/client/src`.
- Cualquier imagen placeholder que el export use para las cartas debe
  reemplazarse por las rutas reales de `datos/imagenes` al adaptar cada
  componente (fase 4 y 5 de la guía).
- Para correr `/client` suelto en navegador durante desarrollo (antes de
  empaquetarlo en Electron), `/datos` necesita ser servible por HTTP —
  resolver con un symlink/copy a `/client/public/datos` o configurando Vite
  para servir un directorio externo. No hardcodear una URL absoluta de
  disco que solo funcione en la PC de quien lo escribió.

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
- [ ] Fase 4 — Cliente: tablero + HUD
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
  hoy. **Pendiente de vigilar:** `proyectarEstadoRed` debe recortar el log
  de eventos a los últimos N (el HUD de la fase 4 solo necesita los últimos
  3) — si el JSON crece sin techo con la duración de la partida, ahí sí
  esta decisión empieza a perder sentido.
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
