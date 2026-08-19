# Inventario del export de Claude Design

> Este documento audita el contenido de
> `Monopoly Ultimate Team_ Pantalla de Juego/` tal como fue copiado desde
> Claude Design. **No se modificó ningún archivo del export** — esta
> carpeta sigue siendo la referencia intacta (ver `CLAUDE.md`, sección
> "Integración del diseño"). La adaptación real a componentes de React
> conectados al `GameState` vive en `/client/src/components`, que se
> construye en Fase 4 (tablero) y Fase 5 (sobres), no acá.
>
> Verificación de integridad (2026-08-19): 95 archivos / 7.118.894 bytes,
> idéntico byte a byte contra el original en
> `C:\Users\penaj\Downloads\Monopoly Ultimate Team_ Pantalla de Juego\`.

## Qué es este formato — importante antes de leer nada más

Los `.dc.html` **no son componentes React exportables ni código
compilable por Vite**. Son artboards del canvas de Claude Design:

```html
<script src="./support.js"></script>
...
<x-dc> ... markup con estilos inline ... </x-dc>
```

`support.js` es el runtime de Claude Design ("dc-runtime"): en tiempo de
ejecución espera `window.React`/`window.ReactDOM` ya cargados, usa
`window.Babel` para transformar JSX **en el browser**, y define una clase
base propia (`DCLogic` / `StreamableLogic`, ver línea ~1896 del archivo)
que imita la API de `React.Component` (`state`, `setState`, `props`) pero
no es React real. Es un harness de preview pensado para el editor visual
de Claude Design, no algo para importar en un build de producción.

**Consecuencia práctica:** ninguno de los 3 `.dc.html` se puede "conectar"
tal cual — hay que leerlos como referencia de layout/CSS/comportamiento y
reescribir el resultado como componentes React reales en
`/client/src/components` durante Fase 4/5.

## De dónde salió este export

`github.md` (log de sync de Claude Design) muestra que el export se generó
leyendo código fuente de **otro repositorio**:

- repo: `sidios1/Sidios-game`
- path: `packages/client/src/juegos/monopoly`
- archivos fuente referenciados: `tablero.ts`, `hudMonopoly.ts`,
  `texturasMonopoly.ts`, `mallaMonopoly.ts`, `portada.ts`,
  `ligaColores.ts`, `fuenteSobres.ts`, `logosLiga.ts`,
  `packages/client/src/estilos.css`.

**Ese código TS fuente no existe en este monorepo (MUT).** Solo tenemos el
resultado visual renderizado. La lógica de negocio real de este proyecto
ya está implementada en `server/src/engine` (Fase 1, puro, con tests) —
Fase 4/5 debe escribir la UI de nuevo contra ese motor y contra
`@mut/shared`, **no** copiar ni intentar recuperar el TS del otro repo.

`github.md` también documenta el sync history completo (fechas, commits,
qué cambió en cada sync) — útil como changelog si hace falta entender por
qué algo se ve como se ve, pero no es información que haya que propagar
al código de este repo.

## Los 3 artboards

### `Monopoly Ultimate Team - Tablero.dc.html` (39 KB)

Grid estático de 40 celdas en anillo (`grid-template-columns/rows`,
9 columnas × 9 filas + bordes = layout de tablero clásico). Todo el texto
visible — nombres de liga ("Bundesliga", "Serie A", "Ligue 1"...), precios
("$100M", "$120M"...), nombres de celdas especiales ("Palco del Club",
"Descenso a la B", "Prensa Deportiva", "Pausa de Hidratación", "Resto del
Mundo", "Técnicos") — está **hardcodeado en el markup como mock**.

- **No leer estos valores como reglas reales.** La fuente de verdad de
  celdas/precios es `server/src/engine` (board.ts) y
  `REGLAS_MONOPOLY_ULTIMATE_TEAM.md`.
- **Sí reusable como referencia de layout/CSS**: la geometría del grid, la
  paleta de color por liga, el estilo de celda activa/inactiva, el marco
  dorado central. Fase 4 debería portar esta geometría a un componente
  `Tablero` real que itere sobre las 40 celdas del `GameState`.

### `Monopoly Ultimate Team - Implementos.dc.html` (35 KB)

Hoja de cartas de jugador/técnico, sobres y dados. A diferencia del
tablero, usa datos **reales pero parciales**:

- 6 jugadores reales por id (`fotos/jugadores/1041.png`, `1397.png`,
  `203376.png`, `209331.png`, `239085.png`, `252371.png`) con nombre,
  posición, club y calidad tomados de `datos/jugadores_monopoly.json`.
- 3 técnicos reales por id (`fotos/tecnicos/169894.png`, `237388.png`,
  `254782.png`) con `nombreCompleto` de `datos/tecnicos_monopoly.json`.
- Escudos de club (`logos/*-clara.png`, 22 clubes) y de liga
  (`logos-liga/*.png`, 8 ligas) reales.
- Texturas de carta reales: `cartas-fondo/rare-oro.png` (rating ≥ 75),
  `cartas-fondo/rare-plata.png` (rating < 75), `cartas-fondo/icon.png`
  (jugadores Icon).

**No está conectado** al dataset completo (4200 jugadores/27
técnicos/207 clubes) ni a `GameState` — son ejemplos fijos elegidos a
mano para la vista previa.

Geometría de carta documentada en `github.md` (útil como spec para Fase 5,
verificar contra el resultado real antes de asumir que sigue vigente):
carta 256×358px, foto en x14,84% / y24,58% (70,31% × 48,04% del ancho/alto
de carta), banda de nombre desde el 74,86%, corte de rating en 75 para
elegir marco oro/plata, marco dorado fijo para técnicos, sin mostrar
medias/rating en la hoja de implementos (decisión de producto ya tomada
según el sync log).

### `Monopoly Ultimate Team - Animaciones.dc.html` (59 KB)

La pieza más valiosa del export porque no es solo visual: contiene una
clase con lógica real de comportamiento (`class Component extends
DCLogic`, con `state`/`setState`/`props`, ver líneas ~470-620) que
implementa:

- Tirar dados (`lanzar`/`tirarDados`/`forzarDobles`) con tirada animada
  (`setInterval` que randomiza valores cada 45ms/velocidad, se asienta en
  dos tiempos ~540ms/620ms).
- Mover la ficha alrededor del anillo (`posicionFicha`, con salto/rebote).
- Abrir sobre (`abrirSobre`), pagar (`pagar`), robar carta de prensa
  (`robarPrensa`) — orquestados en `reproducirTodo` con un timeline de
  `luego(ms, callback)` (400ms pago, 900ms prensa, 1600ms sobre, 2200ms
  dados).
- Animaciones CSS con nombre (`@keyframes mut-sacudir`, `mut-anillo`,
  `mut-destello`, `mut-brillo`, `mut-latido`) y curvas `cubic-bezier`
  específicas por transición (ver el propio archivo para los valores
  exactos, no vale la pena transcribirlos acá — son ~25 sitios distintos
  con timing propio).

**Cómo portar esto**: es spec de comportamiento (qué pasa, en qué orden,
con qué timing), no JSX copiable — corre contra `DCLogic`/`StreamableLogic`
del runtime de Claude Design, no contra `React.Component` real. Fase 4
debe reimplementar el mismo timeline con `useState`/`useEffect`/
`setTimeout` (o una librería de animación si el equipo decide sumar una)
contra el `GameState` real de la Room de Colyseus, en vez de contra el
`state` local que usa acá.

## `packages/client/src/estilos.css` (2279 líneas)

Es el stylesheet global del repo hermano `sidios1/Sidios-game`, que es un
**hub con varios juegos**, no exclusivo de Monopoly. La mayoría de las
clases no aplican acá: pantalla de conexión/lobby genérica (`.velo`,
`.tarjeta`, `.campo`, `.lista-jugadores`), el menú del hub tipo biblioteca
(`.tarjeta-hub`, `.wordmark`, `.grilla-juegos`, `.carta-juego`,
`.carta-portada`, `.badge-desarrollo`), etc.

Prefijos de clase que sí son relevantes para la pantalla de partida de
Monopoly (buscar por estos prefijos al portar, no importar el archivo
entero):

- `.hud-*` (`.hud-top`, `.hud-superior`, `.hud-jugadores`, `.hud-estado`)
  — HUD superpuesto durante la partida.
- `.turno-*` (`.turno-banner`, `.turno-avatar`) — banner del jugador en
  turno.
- `.reloj-turbo`, `.opcion-turbo` — el modo "+Turbo" (nota: esto es el
  "turno turbo" que `CLAUDE.md` marca como *sección 8, punto 3: mencionado
  en el reglamento sin definición, no implementar todavía* — el CSS existe
  en el export pero no hay que activar la feature hasta que el reglamento
  la defina).
- `.avatar-mini` — avatares chicos en la lista de jugadores del HUD.

**Recomendación para Fase 4**: extraer solo estas clases a un CSS propio
del proyecto (o a CSS Modules por componente), no importar
`estilos.css` completo — arrastraría CSS de pantallas de otro juego que no
existen en esta app.

## Assets

| Carpeta/archivo | Qué es | Tratamiento en Fase 4/5 |
|---|---|---|
| `cartas-fondo/` (`icon.png`, `rare-oro.png`, `rare-plata.png`) | Texturas reales de marco de carta | Asset de **UI** del export — candidato a moverse a `client/src/assets/design` cuando se arme `/components` (no en esta fase) |
| `logos/*-clara.png` (22 escudos) | Muestra parcial de escudos de club reales | Igual que arriba — es una muestra, no el set completo (207 clubes en `/datos`) |
| `logos-liga/*.png` (8 escudos) | Set completo de escudos de liga (coincide con las 8 ligas principales) | Candidato a `client/src/assets/design` — este sí está completo |
| `fotos/jugadores/*.png` (6 archivos) | Muestra de fotos reales de jugador, copiadas del dataset | **No usar** — son solo una muestra fija de 6 ids. Fase 4/5 debe servir la foto real de cada jugador vía el mecanismo de `/datos` en dev (middleware de Vite, ver punto 4 de la fase) y el empaquetado real en Fase 10 |
| `fotos/tecnicos/*.png` (3 archivos) | Ídem, para técnicos | Igual que arriba |
| `datos/clubes_monopoly.json` | Copia parcial/snapshot del dataset real de clubes | **No importar este archivo.** El dataset real y completo vive en `/datos` (raíz del repo), de solo lectura — este es solo lo que Claude Design necesitó para renderizar el preview |
| `packages/client/public/datos/logos/`, `logos-liga/` | Duplicado de `logos/` y `logos-liga/` bajo una estructura de carpetas que imita el repo hermano (`packages/client/public/...`) | Redundante con las carpetas de arriba — ignorar, no hace falta copiar dos veces al extraer a `assets/design` |
| `screenshots/` (17 PNG) | Capturas de referencia de distintas versiones del diseño (`areas*`, `carcel-L*`, `full*`, `tablero*`, `v2`, `v3`) | Solo referencia visual para humanos, sin uso en build |
| `uploads/` (2 PNG) | Imágenes pegadas manualmente durante el diseño en Claude Design | Solo referencia, sin uso en build |
| `.thumbnail` | Miniatura de preview del canvas | Sin uso en build |
| `support.js` | Runtime de Claude Design (dc-runtime) | Sin uso fuera del preview — no se importa desde el código de la app |

## Resumen para quien empiece Fase 4/5

1. Nada de `client/src/design/**` se importa directo desde
   `/client/src/components` — se lee como referencia y se reescribe.
2. La única lógica de negocio confiable es la de `server/src/engine` +
   `REGLAS_MONOPOLY_ULTIMATE_TEAM.md`; los precios/textos del tablero acá
   son mock.
3. Las fotos/datos "reales" del export son solo una muestra de 9
   personas — el pipeline real de imágenes pasa por `/datos` (middleware
   de dev configurado en esta fase, empaquetado real pendiente de Fase
   10), no por estas copias.
4. `Animaciones.dc.html` es la referencia de comportamiento más útil —
   timings, easings, orden de eventos — para portar a hooks de React.
5. De `estilos.css`, extraer solo los prefijos `.hud-*`, `.turno-*`,
   `.carta-*`, `.avatar-mini`, no el archivo entero.
