# REGLAS_MONOPOLY_ULTIMATE_TEAM.md

Modo de juego estilo Monopoly (celdas, dados, presupuesto). Las celdas representan ligas de
fútbol; en vez de comprar propiedades, los jugadores compran **sobres** con jugadores
aleatorios para armar un equipo. Gana quien arme la mejor plantilla, decidido por votación
social al final.

## 1. Preparación inicial

- Presupuesto inicial: **1000M** para todos.
- Cada jugador abre **6 sobres iniciales gratuitos**, cada uno 100% aleatorio (liga y
  posición las sortea el juego, a diferencia de un sobre normal del tablero donde el jugador
  elige ambas) — no descuentan del presupuesto.
- Cada jugador elige gratis un **club como ficha** (`datos/clubes_monopoly.json`, 207 clubes)
  — sin costo, sin efecto de juego más allá de lo visual. Conflictos por el mismo club se
  resuelven por orden de turno.
- **Primera vuelta (por jugador):** hasta que un jugador complete su propia primera vuelta al
  tablero (pase o caiga en Salida al menos una vez), **comprar sobres queda deshabilitado para
  él** al caer en una celda de liga, Resto del Mundo o Técnicos — no hay decisión de compra, el
  turno sigue su curso. Es un estado individual, no un contador compartido: cada jugador se
  desbanea cuando *él* completa su vuelta, sin importar el orden de turno ni cuántas vueltas ya
  dieron los demás. El resto de los efectos de celda no está afectado por este gate y funciona
  con normalidad para cualquier jugador desde el primer turno: impuestos se cobran igual, y las
  cartas de Prensa Deportiva se roban y aplican igual (incluida la que manda directo a Salida).

## 2. Tablero

40 celdas en el orden clásico de Monopoly, reskineado:

- **8 grupos de liga** (22 celdas), de más barata a más cara: MLS → Arabia Saudita → Liga
  Portugal → Ligue 1 → Bundesliga → Serie A → La Liga → Premier League.
- **Ferrocarriles (4 celdas) → "Resto del Mundo"** — jugador random de cualquier liga fuera
  de las 8 principales, incluidos los jugadores "Icon". Precio: $100M cada una.
- **Servicios (2 celdas) → "Técnicos"** — técnico random. Precio: $20M cada una.
- **Esquinas:**
  - Salida → **Nueva Temporada**: cobras $100M al pasar o caer.
  - Cárcel → solo de visita, sin efecto.
  - Parqueo Gratis → **Palco del Club**: acumula multas y pagos "muertos"; quien cae ahí se
    lleva el pozo.
  - Ir a la Cárcel → **Descenso a la B**: entras al estado Descendido (sección 6).
- **2 casillas de impuesto** (alimentan el Palco del Club):
  - Multa por Doping: $100M.
  - Multa por Apuestas: $50M.
- **3 celdas de Prensa Deportiva** (se roba una carta) y **3 de Pausa de Hidratación** (sin
  efecto).

### 2.1 Turno y dados

- 2 dados de 6 caras. Dobles = turno extra.
- 3 dobles seguidos → Descendido directo.

## 3. Economía

- **"Mi Club":** durante la fase de tablero, todo lo que consigues (jugadores, técnicos) se
  guarda en un inventario único, sin distinción titular/banca — esa separación se define
  recién en la fase de armado final (sección 8).
- **Comprar o subastar:** al caer en celda libre, comprar sobre (posición elegida por el
  comprador) o declinar → subasta libre y ascendente, arranca en $10M, incremento mínimo
  $10M. Si nadie puja, el que declinó queda obligado a comprar al precio de lista.
- **Filtro de elegibilidad:** un jugador solo puede salir en un sobre si su posición
  principal o secundaria coincide con alguna de las 9 que usa la formación 4-3-3: GK, RB,
  CB, LB, CM, CAM, RW, ST, LW. Un jugador con CDM, LM o RM como únicas posiciones (principal
  y secundaria) nunca aparece en el pool.
- **Un mismo futbolista real solo puede salir sorteado una vez por partida** — aunque tenga
  varias entradas de pool por distintas posiciones elegibles, en cuanto sale una vez todas
  sus otras entradas se retiran del pool para el resto de esa partida.
- El sobre es fijo una vez abierto — sin mejoras. Su único cambio de valor es por reventa
  forzada.
- **Intercambio entre jugadores:** libre en cualquier momento, dinero y/o jugadores.
- **Ventana de renegociación forzada:** aplica solo a compra directa (no a subasta). Al
  comprar, la celda queda pausada; durante esa ventana, cualquiera que caiga ahí puede
  forzar la compra pagando 200% del último precio pagado (compuesto). La ventana cuenta
  turnos normales — sigue corriendo aunque el comprador esté en Descendido — y se cierra
  cuando el turno vuelve al comprador original.
- **Ninguna celda se posee de forma permanente** — solo se posee al jugador (carta). Al
  cerrarse la ventana de renegociación, la celda se rehabilita y ofrece un sobre nuevo al
  siguiente que caiga ahí. Aplica también a Resto del Mundo y Técnicos: ninguna celda se
  agota nunca.

### 3.1 Precios de sobre

| Liga | Celdas | Precio |
|---|---|---|
| MLS | 2 | $10M / $20M |
| Arabia Saudita | 3 | $30M / $30M / $45M |
| Liga Portugal | 3 | $55M / $55M / $65M |
| Ligue 1 | 3 | $75M / $75M / $90M |
| Bundesliga | 3 | $100M / $100M / $110M |
| Serie A | 3 | $120M / $120M / $135M |
| La Liga | 3 | $145M / $145M / $155M |
| Premier League | 2 | $170M / $200M |

### 3.2 Tiers y probabilidades del sobre

**Objetivo de diseño:** la gran mayoría de jugadores que salgan de un sobre deben tener
`rating > 83`. Un percentil puro (top-X% del pool) no garantiza esto: el percentil 75 de
un pool débil puede seguir estando muy por debajo de 83. Análisis de distribución real
corrido el 2026-08-22 contra `datos/jugadores_monopoly.json` (4200 jugadores, filtrados a
los elegibles para las 9 posiciones de formación — GK/RB/CB/LB/CM/CAM/RW/ST/LW) mostró:

| Liga | Elegibles | Rating máx | Percentil 75 actual | Jugadores con rating > 83 |
|---|---:|---:|---:|---:|
| Premier League | 254 | 91 | 83 | 43 (16.9%) |
| La Liga | 236 | 91 | 82 | 34 (14.4%) |
| Serie A | 280 | 88 | 78 | 24 (8.6%) |
| Arabia Saudita | 129 | 85 | 80 | 11 (8.5%) |
| Bundesliga | 226 | 89 | 79 | 18 (8.0%) |
| Ligue 1 | 201 | 90 | 77 | 13 (6.5%) |
| MLS | 189 | 86 | 73 | **3 (1.6%)** |
| Liga Portugal | 136 | 84 | 74 | **1 (0.7%)** |
| Resto del Mundo (incl. Icons) | 2547 | 95 | 73 | 118 (4.6%) — de los cuales 115 son Icons (100% del subgrupo Icons tiene rating ≥ 86) |
| Resto del Mundo (sin Icons) | 2432 | 87 | 73 | 3 (0.1%) |

**Conclusión del análisis:** empujar el percentil al extremo (ej. 2/8/90) no alcanza —
en MLS y Liga Portugal el problema no es la probabilidad de sorteo, es que casi no existen
candidatos con `rating > 83` en esas ligas dentro del dataset real (3 y 1 jugador
respectivamente). Ningún ajuste de porcentaje cambia eso sin vaciar el pool "Raro" de esas
ligas tras un puñado de sorteos (la unicidad global retira cada jugador que sale, sección 3).
En Resto del Mundo, en cambio, el subconjunto de Icons (115 jugadores, todos ≥86) es
suficiente para sostener un tier Raro de alta calidad de forma consistente durante toda una
partida.

**Mecanismo elegido — híbrido de piso absoluto con fallback a percentil:**

1. En cada sorteo, sobre el pool específico de esa celda (liga+posición, o Resto del Mundo),
   se cuentan los candidatos con `rating >= 84` (el piso absoluto de "más de 83").
2. **Si hay al menos 5 candidatos** con `rating >= 84` (umbral elegido porque es el punto real
   donde MLS (3) y Liga Portugal (1) quedan del lado "no alcanza" y el resto de las ligas +
   Resto del Mundo quedan del lado "sí alcanza" — ver tabla arriba): el tier **Raro pasa a ser
   exactamente ese subconjunto** (piso absoluto, ya no percentil) — por construcción, 100% de
   los resultados de tier Raro tienen `rating > 83`. Malo/Normal siguen dividiéndose por
   percentil (25/75 en liga, 40/100 en Resto del Mundo) pero sobre el resto del pool (los
   candidatos con `rating < 84`), para no perder la variedad de calidad debajo del piso.
   - Celda regular de liga: 5% Malo / 20% Normal / **75% Raro**.
   - Celda más cara de cada liga: 5% Malo / 15% Normal / **80% Raro** (mantiene el concepto de
     "mejores odds en la celda más cara", ahora más extremo, apenas por encima de la regular).
   - Resto del Mundo: 10% Malo / 20% Normal / **70% Raro** (el tier Raro aquí es, en la
     práctica, casi enteramente Icons).
3. **Si hay menos de 5 candidatos** con `rating >= 84` (hoy: **MLS y Liga Portugal** —
   limitación reportada explícitamente, no forzada): se degrada al mecanismo de percentil puro
   que ya existía, sin piso absoluto, para no dejar el tier Raro vacío ni agotarlo en los
   primeros sorteos de la partida.
   - Celda regular de liga: 20% Malo / 35% Normal / 45% Raro (percentil 0-25 / 25-75 / 75-100).
   - Celda más cara: 5% Malo / 35% Normal / 60% Raro (mismos cortes de percentil, más peso a
     Raro).
   - En MLS y Liga Portugal, el objetivo de "mayoría > 83" **no se cumple** — es una limitación
     real del dataset, no un bug: son las dos ligas con menor profundidad de plantel de alto
     rating en los datos reales, y forzar el piso ahí vaciaría su pool Raro tras 1-3 sorteos en
     toda la partida.

El corte de percentil de Resto del Mundo (0-40/40-60/60-100 para partir Malo/Normal cuando
está en modo fallback) no cambia — nunca se activa en la práctica porque Resto del Mundo
siempre sostiene el piso absoluto gracias a Icons.

### 3.3 Quiebra

- Un jugador entra en quiebra si no puede cubrir un pago obligatorio y su presupuesto llega
  a $0 o queda en negativo. Es inmediata, sin liquidación forzada de activos.
- El jugador en quiebra deja de jugar el tablero por el resto de esa fase, pero conserva
  todo lo que ya había conseguido. Vuelve a participar normalmente en la fase de armado y
  votación final.

## 4. Cartas de Prensa Deportiva

Una sola baraja de 16 cartas (ocupa las 3 celdas de "Fortuna" del tablero clásico). Las 3
celdas de "Arcas Comunales" pasan a llamarse **Pausa de Hidratación**: sin efecto.

1. Fichaje bomba: tu próximo sobre cuesta mitad de precio
2. Viral en redes: recibe $50M en patrocinio
3. Escándalo de vestuario: pierdes 1 turno
4. Lesión de último minuto: pierdes un jugador aleatorio de tu equipo
5. Descendiste: vas directo a Descendido
6. Entrevista exclusiva: recibe $25M
7. Crisis de resultados: paga $40M
8. Fichaje sorpresa: puedes robar un jugador de Mi Club de cualquier rival (si tiene alguno)
9. Renovación de contrato: recibe $35M
10. Rumor de salida: paga $30M en gastos de agente
11. Portada de revista: avanza hasta Nueva Temporada y cobra el paso
12. Bono de contrato: avanza hasta la próxima celda de Prensa Deportiva (sin cobrar el paso)
13. Doble fichaje: compra dos sobres al precio de uno (misma liga)
14. Fake news: paga $20M en gestión de crisis
15. Racha ganadora: recibe $60M
16. Cambio de agente: elige un jugador de Mi Club y cámbialo por un sobre nuevo de esa misma
    liga (sin efecto si todavía no tienes ningún jugador)

## 5. Descendido

- Se entra por caer en "Ir a la Cárcel", por sacar 3 dobles seguidos, o por la carta
  "Descendiste".
- Al entrar, pierdes turnos. Para salir: pagar multa de $25M o sacar dobles, antes de
  terminar tu 3er turno ahí.
- Si no lograste ninguna de las dos antes del turno 3: pierdes un jugador aleatorio de tu
  equipo.

## 6. Fin de partida

Termina cuando se cumplen las rondas fijas definidas por el host antes de empezar.

## 7. Votación final

- **Fase de armado (5 minutos):** cada jugador arma su equipo desde "Mi Club" hacia la
  formación fija **4-3-3**: POR-LD-DFC-DFC-LI-MC-MCO-MC-ED-DC-EI + técnico (12 slots). Lo
  que sobra queda en banca, sin efecto en la votación.
- **Mapeo slot → posición:** POR→GK, LD→RB, DFC→CB (ambos slots), LI→LB, MC→CM (ambos
  slots), MCO→CAM, ED→RW, DC→ST, EI→LW.
- **Votación:** 12 categorías (una por slot), todos contra todos — cada categoría compara al
  jugador de esa posición entre todos los equipos a la vez, voto libre, autovoto permitido.
- Un slot vacío pierde automáticamente esa categoría (no compite; los demás votan igual).
- **Ganador:** quien se lleve más categorías.
- **Empate (categoría individual o resultado final):** se revota solo entre los empatados,
  repitiendo hasta que quede un ganador claro. Sin límite de rondas de revotación. El empate de
  **resultado final** (categorías ganadas, no una categoría puntual) se resuelve con una
  votación directa entre los equipos empatados — mismo mecanismo de angostar candidatos y
  repetir, aplicado al resultado global en vez de a un slot.
- **Fin anticipado del armado:** si todos los jugadores confirman su formación como lista
  antes de que se agoten los 5 minutos, se pasa a votación de inmediato, sin esperar el resto
  del timer.
- Los jugadores en quiebra (sección 3.3) participan en armado y votación con normalidad, igual
  que cualquier otro.

## 8. Limitaciones conocidas

Elementos del reglamento que todavía no tienen implementación (de reglas o de código) y que
cualquier sesión nueva debería tener presente antes de asumir que están resueltos:

- **Selección de club (sección 1):** no existe como acción real de motor — hoy se deriva por
  hash determinista en el cliente, sin que el jugador la elija de verdad.
- **"Turno turbo" o reloj de turno:** mencionado como concepto pendiente, sin definir qué es.
- **Intercambio (sección 3):** las reglas lo permiten libremente, pero no hay interfaz para
  negociarlo.
- **Cantidad de rondas (sección 6):** el host debe poder configurarla, pero no hay control
  expuesto para hacerlo todavía.
