repo: sidios1/Sidios-game
branch: main
path: packages/client/src/juegos/monopoly

## Last sync
date: 2026-08-17T19:37:50Z
commit: db7cd190076c

### Updated in este turno
- Cartas de técnico ahora usan `nombreCompleto` de `datos/tecnicos_monopoly.json` (nombre popular: "Pep Guardiola", no "Josep Guardiola i Sala").
- Eliminada la sección de títulos de propiedad: no existe esa mecánica en el juego.

### Sync anterior (2026-08-17T09:06:34Z)

### Updated in este turno
- Refrescados los 3 marcos de carta desde el repo (`rare-oro.png`, `rare-plata.png`, `cards_bg_e_1_12_0.png` → `cartas-fondo/`). Un commit nuevo tocó esos assets; el layout no cambió.
- Verificado contra `texturasMonopoly.ts`: carta 256 × 358, foto en x38/y88 (180 × 172), corte de rating 75 y marco dorado para técnicos siguen idénticos, así que la hoja no requirió cambios de maquetado.

### Sync anterior (2026-08-17T08:59:30Z)
- Marcos Rare reemplazados por los nuevos del repo: upstream descubrió que `cards_bg_e_0_0_2/3.png` eran el template COMÚN de EA y los sustituyó por `rare-oro.png` / `rare-plata.png` reales (cdn.futbin.com). Recopiados a `cartas-fondo/`.
- Sin cambios de layout: la geometría de carta, el corte de rating 75 y el marco dorado para técnicos siguen igual en `texturasMonopoly.ts`.

### Sync anterior (2026-08-17T08:34:50Z)
- Cartas de jugador con datos REALES de `datos/jugadores_monopoly.json` (3,2 MB, 4200 jugadores): Zidane (Icon), Haaland, Salah, van Dijk, Bellingham — nombre, posición, club y calidad del dataset, foto de `datos/jugadores/{id}.png`.
- 3 cartas de técnico con foto y nombre reales de `datos/tecnicos_monopoly.json` + `datos/tecnicos/` (Guardiola, Ancelotti, Arteta).
- Nombres de jugador ya reales; el dataset sí está en main (no aparecía en los listados por tamaño).

### Sync anterior (2026-08-17T07:43:20Z)
- Cartas de jugador rehechas sobre los marcos REALES del dataset (`cartasFondo/`): Rare plata (rating &lt; 75), Rare oro (rating ≥ 75, también técnicos) e Icon (mármol + dorado).
- Geometría copiada 1:1 de `texturasMonopoly.ts`: carta 256 × 358, slot de foto en 14,84 % / 24,58 % (70,31 % × 48,04 %), banda de nombre desde el 74,86 %.
- 3 marcos copiados a `cartas-fondo/` (rare-plata, rare-oro, icon).
- Se mantiene la decisión del usuario de no mostrar medias (ratings) en la hoja de implementos.
- Sobres para las 8 ligas de `LIGAS` (`tablero.ts`), con los 8 escudos de `logos-liga/` y el rango de precio real de las celdas de cada liga.
- Títulos de propiedad con los precios exactos de `tablero.ts`: liga 10–200, Resto del Mundo 100, Técnicos 20, multas 100 / 50. Alquileres e hipotecas marcados como pendientes (no existen en el repo).

## Sync history
### 2026-08-16T04:31:10Z · commit a2b94ed0da97
- Pantalla de juego completa de Monopoly Ultimate Team (tablero cenital de 40 casillas + HUD).
- Tablero y precios tomados 1:1 de `monopoly-core/src/tablero.ts`.
- HUD recreado desde `hudMonopoly.ts` + `estilos.css`.
- Logos de liga y 22 escudos reales desde `packages/client/public/datos/`.

## Screen map
| Pantalla | Archivos del repo |
| --- | --- |
| Monopoly Ultimate Team - Pantalla de juego.dc.html | packages/monopoly-core/src/tablero.ts; packages/client/src/juegos/monopoly/ligaColores.ts; packages/client/src/juegos/monopoly/hudMonopoly.ts; packages/client/src/juegos/monopoly/texturasMonopoly.ts; packages/client/src/juegos/monopoly/mallaMonopoly.ts; packages/client/src/juegos/monopoly/portada.ts; packages/client/src/estilos.css; packages/client/public/datos/logos-liga/*.png; packages/client/public/datos/logos/*-clara.png; datos/clubes_monopoly.json |
| Monopoly Ultimate Team - Implementos.dc.html | packages/client/src/juegos/monopoly/texturasMonopoly.ts (cartas, sobre, dados); packages/monopoly-core/src/tablero.ts (LIGAS y precios); packages/monopoly-core/src/fuenteSobres.ts (POSICIONES); packages/client/src/juegos/monopoly/logosLiga.ts; packages/client/public/datos/cartasFondo/*.png; packages/client/public/datos/logos-liga/*.png; packages/client/public/datos/jugadores/*.png; packages/client/public/datos/tecnicos/*.png; datos/tecnicos_monopoly.json; datos/jugadores_monopoly.json |
| Monopoly Ultimate Team - Tablero.dc.html | packages/monopoly-core/src/tablero.ts; packages/client/src/juegos/monopoly/ligaColores.ts |
