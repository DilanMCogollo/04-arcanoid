# SPEC 04 — Cinco niveles con patrones de color, velocidad propia y ladrillo gris de multibola

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 03
> **Fecha:** 2026-12-14
> **Objetivo:** El juego tiene 5 niveles seguidos, cada uno con su patrón de ladrillos y su velocidad de pelota, y los ladrillos grises liberan una pelota extra al romperse.

## Alcance

**Dentro:**

- Cambios solo en `game.js`. `index.html`, `style.css`, `assets/spritesheet.js` y los sonidos no se modifican.
- 5 niveles definidos como mapas de texto en `LEVELS`. Cada nivel tiene nombre, velocidad de pelota y un mapa de hasta 8 filas de 10 caracteres.
- La velocidad de la pelota depende del nivel: 300, 360, 420, 330 y 480 px/s. El nivel 4 es más lento que el 3 como respiro antes del 5.
- La rejilla de SPEC 01 (6 filas fijas por color) se sustituye por el mapa del nivel actual. Posición y tamaño de los ladrillos no cambian (`BRICK`).
- Puntos por color, iguales a SPEC 01: red 60, magenta 50, hotpink 40, yellow 30, cyan 20, green 10. Nuevo: gray 100.
- Nueva pantalla `levelstart`: muestra la rejilla del nivel con un overlay `NIVEL N`, el nombre del nivel y `Pulsa espacio o haz clic para empezar`. Espacio o clic pasa a `serve`.
- `levelstart` aparece al empezar la partida (nivel 1), al reiniciar desde `gameover` o `win`, y tras completar cada nivel del 1 al 4.
- Al terminar las explosiones del último ladrillo (`clearing`): si el nivel es el 1–4 se pasa a `levelstart` del siguiente; si es el 5 se pasa a `win`.
- Puntos y vidas se conservan entre niveles. Al entrar en un nivel la paleta vuelve al centro.
- HUD: `NIVEL N` centrado. `SILENCIO` se mueve a la derecha del centro (centrado en x = 600) para no solaparse.
- Multibola: el ladrillo gris (`G`) al romperse suma 100 puntos y, si hay menos de 3 pelotas en juego, crea una pelota nueva en el centro del ladrillo, hacia abajo, con ángulo al azar entre −45° y 45° respecto a la vertical y la velocidad del nivel.
- Con 3 pelotas en juego el ladrillo gris solo suma puntos.
- Todas las pelotas colisionan con paredes, techo, paleta y ladrillos con las mismas reglas de SPEC 01.
- Una pelota que sale por abajo se elimina. Solo se pierde una vida cuando cae la última pelota; entonces se vuelve a `serve` con una sola pelota pegada a la paleta.
- Al romper el último ladrillo con cualquier pelota se pasa a `clearing` y todas las pelotas se ocultan y dejan de moverse (SPEC 02).
- Sonido (SPEC 03): como mucho un sonido por frame entre todas las pelotas; la rotura tiene prioridad sobre el rebote.
- `gameover` y `win` reinician desde el nivel 1 con 0 puntos y vidas completas.

**Fuera de alcance (specs futuros):**

- Guardar progreso, nivel alcanzado o récords (localStorage).
- Selector de nivel o teclas para saltar niveles.
- Cápsulas o power-ups que caen (ensanchar paleta, láser, etc.).
- Ladrillos de varios golpes o indestructibles.
- Velocidad que cambia dentro de un nivel, ancho de paleta por nivel.
- Más de 5 niveles o editor de niveles.
- Sonido propio para la pelota extra, el cambio de nivel o la victoria.
- Actualizar `CLAUDE.md`.

## Modelo de datos

```js
// Constantes nuevas (game.js)
const MAX_BALLS = 3;
const EXTRA_BALL_MAX_ANGLE = Math.PI / 4;   // 45° a cada lado de la vertical, hacia abajo

// Letra del mapa -> color del sprite ('.' = hueco)
const BRICK_COLORS = {
  R: 'red', M: 'magenta', P: 'hotpink', A: 'yellow', C: 'cyan', V: 'green', G: 'gray',
};

// Sustituye a ROWS de SPEC 01
const COLOR_POINTS = {
  red: 60, magenta: 50, hotpink: 40, yellow: 30, cyan: 20, green: 10, gray: 100,
};

const LEVELS = [
  { name: 'Arcoíris', speed: 300, map: [
    'RRRRRRRRRR',
    'MMMMMMMMMM',
    'PPPPGGPPPP',
    'AAAAAAAAAA',
    'CCCCCCCCCC',
    'VVVVVVVVVV',
  ] },
  { name: 'Tablero', speed: 360, map: [
    'RARARARARA',
    'ARARARARAR',
    'CMCMGGCMCM',
    'MCMCMCMCMC',
    'VPVPVPVPVP',
    'PVPVPVPVPV',
  ] },
  { name: 'Pirámide', speed: 420, map: [
    '....RR....',
    '...MMMM...',
    '..PPGGPP..',
    '.AAAAAAAA.',
    'CCCCCCCCCC',
    'VVVVVVVVVV',
  ] },
  { name: 'Columnas', speed: 330, map: [
    'RM.CVVC.MR',
    'RM.CVVC.MR',
    'RM.CGGC.MR',
    'RM.CVVC.MR',
    'RM.CVVC.MR',
    'RM.CVVC.MR',
    'RM.CVVC.MR',
    'RM.CVVC.MR',
  ] },
  { name: 'Fortaleza', speed: 480, map: [
    'GRRRRRRRRG',
    'RMMMMMMMMR',
    'RMPPPPPPMR',
    'RMPAAAAPMR',
    'RMPACCAPMR',
    'VVVVGGVVVV',
  ] },
];

// Estado mutable: cambios
const state = {
  // ...campos de SPEC 01–03
  screen: 'loading', // se añade 'levelstart' a los valores existentes
  level: 0,          // índice en LEVELS (0..4); el HUD muestra level + 1
  balls: [ /* { x, y, vx, vy } */ ],  // sustituye a state.ball
  bricks: [ /* { x, y, color, points, alive } */ ],  // creado desde LEVELS[level].map
};
```

Convenciones:

- `BALL.speed` desaparece. La rapidez de todas las pelotas es `LEVELS[state.level].speed`, también en `launchBall` y `bounceOffPaddle`.
- `createBricks(levelIndex)`: fila `r` y columna `c` del mapa dan `x = BRICK.left + c * (BRICK.w + BRICK.gap)`, `y = BRICK.top + r * (BRICK.h + BRICK.gap)`. Los `.` no crean ladrillo. `points = COLOR_POINTS[color]`.
- Con 8 filas la última fila acaba en y = 80 + 7 × 28 + 24 = 300, lejos de la paleta (y = 560).
- En `serve`, `state.balls` tiene exactamente una pelota, pegada a la paleta.
- `startLevel(levelIndex)`: fija `state.level`, crea los ladrillos, vacía explosiones, centra la paleta, deja una pelota y pasa a `levelstart`.
- `resetGame()`: puntos a 0, vidas a `LIVES` y `startLevel(0)`.
- `hitBrick(ball)` y `bounceOffPaddle(ball)` reciben la pelota como parámetro.
- `state` es `const` global de script, accesible desde la consola del navegador para verificar (p. ej. `startLevel(4)`).

## Plan de implementación

1. **Varias pelotas sin cambiar el juego.** Sustituir `state.ball` por `state.balls` con una pelota. `hitBrick`, `bounceOffPaddle` y el dibujo trabajan por pelota. `updateBall` recorre todas, elimina las que caen y pierde vida solo si el array queda vacío. Un sonido por frame entre todas. Prueba: el juego se comporta igual que antes de este spec.
2. **Niveles como datos.** Añadir `BRICK_COLORS`, `COLOR_POINTS` y `LEVELS`; quitar `ROWS` y `BALL.speed`. `createBricks(levelIndex)` lee el mapa. Añadir `state.level = 0`; la velocidad sale de `LEVELS[state.level].speed`. Prueba: se juega el nivel 1 «Arcoíris» a 300 px/s; los grises se rompen y suman 100 sin pelota extra todavía; al ganar sale `win`.
3. **Progresión y pantalla de nivel.** Añadir `startLevel`, la pantalla `levelstart` (overlay con `NIVEL N`, nombre y subtítulo) y su acción con espacio/clic. `start` y `resetGame` llevan a `levelstart` del nivel 1. `clearing` pasa a `levelstart` del siguiente nivel o a `win` tras el 5. HUD con `NIVEL N` centrado y `SILENCIO` en x = 600. Prueba: se avanza por los 5 niveles (con `startLevel(n)` desde consola para acelerar) y cada uno muestra su patrón y su velocidad.
4. **Multibola.** Al romper un ladrillo gris con menos de `MAX_BALLS` pelotas, añadir una pelota en el centro del ladrillo, hacia abajo, con ángulo al azar en ±`EXTRA_BALL_MAX_ANGLE` y la velocidad del nivel. Prueba: romper un gris crea una segunda pelota; con 3 pelotas el gris no crea más; perder 2 de 3 no quita vida; perder la última sí.

## Criterios de aceptación

- [X] Servido con `python -m http.server`, `http://localhost:8000` carga sin errores en consola.
- [X] `index.html`, `style.css` y `assets/spritesheet.js` no tienen cambios (`git diff` vacío para esos archivos).
- [X] Desde `start`, espacio o clic muestra `NIVEL 1` con el nombre `Arcoíris` sobre su rejilla; otro espacio o clic pasa a `serve`.
- [X] Cada uno de los 5 niveles muestra exactamente el patrón de su mapa en `LEVELS`, con huecos donde hay `.`.
- [X] La rapidez de la pelota en cada nivel es la de su `speed` (comprobable en consola con `Math.hypot(state.balls[0].vx, state.balls[0].vy)`).
- [X] El nivel 4 es más lento que el nivel 3 y el nivel 5 es el más rápido.
- [X] Al romper el último ladrillo de los niveles 1–4, tras las explosiones aparece `levelstart` del nivel siguiente.
- [X] Puntos y vidas se conservan al pasar de nivel; la paleta vuelve al centro.
- [X] Al completar el nivel 5 aparece la pantalla de victoria.
- [X] Desde `win` o `gameover`, espacio o clic vuelve a `NIVEL 1` con 0 puntos y 3 vidas.
- [X] El HUD muestra `NIVEL N` centrado durante el juego; con M activo, `SILENCIO` se ve sin solaparse con `NIVEL N` ni con `VIDAS`.
- [X] Romper un ladrillo gris suma 100 puntos.
- [X] Romper un ladrillo gris con 1 o 2 pelotas en juego crea una pelota nueva que sale hacia abajo desde ese ladrillo.
- [X] Con 3 pelotas en juego, romper un ladrillo gris no crea pelota.
- [X] Todas las pelotas rebotan en paredes, techo, paleta y ladrillos, y rompen ladrillos.
- [X] Si cae una pelota y quedan otras, no se pierde vida.
- [X] Al caer la última pelota se pierde una vida y se vuelve a `serve` con una sola pelota en la paleta.
- [X] Al romper el último ladrillo con varias pelotas en juego, todas desaparecen durante `clearing`.
- [X] Con varias pelotas, en un mismo frame suena como mucho un sonido.
- [X] P pausa y reanuda con varias pelotas; todas quedan congeladas en la pausa.

## Decisiones

- **Sí:** un solo spec para niveles y multibola. Los grises forman parte de los mapas de nivel; separarlos dejaría mapas sin sentido.
- **Sí:** mapas de texto de 10 caracteres. Se leen como el tablero y se editan sin tocar código.
- **No:** funciones generadoras de patrones. Más compactas, pero no se ve el nivel al leerlas.
- **Sí:** letras en español (R rojo, M magenta, P rosa, A amarillo, C cian, V verde, G gris). Coherente con el idioma del proyecto.
- **Sí:** solo la velocidad de la pelota cambia por nivel, con un nivel más lento (4) entre dos rápidos. Da variedad con un único parámetro.
- **No:** ancho de paleta por nivel ni aceleración dentro del nivel. Más parámetros para equilibrar; otro spec si hace falta.
- **Sí:** pantalla `levelstart` con espacio/clic, también para el nivel 1. El jugador ve el patrón antes de empezar y el flujo es igual en todos los niveles.
- **No:** paso automático o sin pantalla. Sin aviso el cambio de velocidad sorprende.
- **Sí:** el ladrillo gris (sprite sin usar hasta ahora) libera la pelota extra al romperse, 1 golpe, 100 puntos.
- **No:** cápsula que cae ni gris de 2 golpes. Más estado y reglas; specs propios si llegan.
- **Sí:** la pelota extra sale hacia abajo con ángulo al azar. Da tiempo a colocar la paleta.
- **Sí:** máximo 3 pelotas. Evita caos y acumulación sin límite.
- **Sí:** se pierde vida solo al caer la última pelota. Regla clásica de multibola.
- **Sí:** `gameover` y `win` reinician desde el nivel 1. Sin persistencia, coherente con SPEC 01.
- **No:** reintentar el nivel actual tras `gameover`. Otro spec si se quiere.
- **Sí:** `SILENCIO` se mueve a x = 600. El centro del HUD lo ocupa `NIVEL N`.
- **Sí:** la verificación de niveles avanzados usa `startLevel(n)` desde la consola. No se añade selector ni trucos al juego.
- **Nota:** este spec sustituye la rejilla fija de 6 filas de SPEC 01 y su paso directo de `start` a `serve`. SPEC 01 no se edita.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Pelota extra nacida dentro de otro ladrillo (el de debajo) lo rompe al instante | Nace en el centro del ladrillo gris ya roto; la pelota (12 px) cabe en su hueco (24 px). Si toca el vecino, lo rompe en el siguiente frame: aceptable. |
| A 480 px/s y `dt` de hasta 50 ms la pelota avanza 24 px por frame y puede atravesar un ladrillo (24 px de alto) | A 60 fps avanza 8 px. El caso de 50 ms solo ocurre con tirones; se acepta, igual que en SPEC 01. |
| Romper el último ladrillo y perder otra pelota en el mismo frame | `clearing` se fija al romper el último ladrillo y corta `updateBall` (`return`), como en SPEC 02; no se procesa la caída. |
| Eliminar pelotas del array mientras se recorre | Recorrer y luego filtrar (`state.balls = state.balls.filter(...)`), como `updateExplosions`. |
| Error de tipeo en un mapa (letra desconocida o fila de longitud distinta a 10) | `createBricks` ignora letras que no están en `BRICK_COLORS`. Los mapas del spec están revisados a 10 caracteres. |
| Las columnas vacías del nivel 4 dejan que la pelota suba sola hasta el techo y rompa desde arriba | Es intencional: cambia la forma de jugar ese nivel. |

## Lo que **no** entra en este spec

- Persistencia de progreso o récords.
- Selector de nivel o atajos para saltar niveles.
- Cápsulas y otros power-ups.
- Ladrillos de varios golpes o indestructibles.
- Ancho de paleta por nivel o aceleración dentro del nivel.
- Más de 5 niveles o editor.
- Sonidos nuevos.
- Actualizar `CLAUDE.md`.

Cada uno, si llega, va en su propio spec.
