# SPEC 02 — Animación de explosión al romper ladrillos

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-14
> **Objetivo:** Al romper un ladrillo se reproduce en su lugar la animación de explosión de 4 frames de su color, y la victoria espera a que termine la última.

## Alcance

**Dentro:**

- Cambios solo en `game.js`. `assets/spritesheet.js` no se modifica.
- Al romper un ladrillo se crea una explosión en su posición, con su color y del mismo tamaño que el ladrillo (`BRICK.w` × `BRICK.h`).
- La explosión usa los 4 frames de `EXPLOSION_FRAMES[color]` dibujados con `drawFrame`, 150 ms por frame (`EXPLOSION_DURATION` por frame), 600 ms en total.
- El ladrillo pasa a `alive = false` y suma puntos en el mismo frame del impacto, como en SPEC 01. La explosión es solo visual: la pelota no colisiona con ella.
- Varias explosiones pueden estar activas a la vez.
- Las explosiones avanzan con el `dt` del bucle en `serve`, `playing` y `clearing`. En `paused` quedan congeladas.
- Al perder una vida (vuelta a `serve`) las explosiones en curso siguen avanzando.
- Nuevo estado `clearing`: al romper el último ladrillo, la pelota se oculta y deja de moverse hasta que terminan todas las explosiones. Después se pasa a `win`.
- Reiniciar partida (`resetGame`) borra todas las explosiones.

**Fuera de alcance (specs futuros):**

- Sonido de rotura (`assets/sounds/break-sound.mp3`) y de rebote. Van juntos en su propio spec.
- Ladrillos `gray` y su explosión.
- Partículas, sacudida de pantalla u otros efectos además de los frames del spritesheet.
- Pausa durante `clearing`.
- Cambios en puntuación, colisiones o física de SPEC 01.

## Modelo de datos

```js
// Constantes nuevas (game.js)
const EXPLOSION_FRAME_MS = EXPLOSION_DURATION;               // 150 ms por frame (del helper)
const EXPLOSION_TOTAL_MS = EXPLOSION_FRAME_MS * 4;           // 600 ms

// Estado mutable: campos nuevos
const state = {
  // ...campos de SPEC 01
  screen: 'loading', // se añade 'clearing' a los valores de SPEC 01
  explosions: [ /* { x, y, color, elapsed } */ ],
};
```

Convenciones:

- `x`, `y`: esquina superior izquierda del ladrillo roto, en píxeles lógicos.
- `color`: clave de `EXPLOSION_FRAMES` (el color del ladrillo).
- `elapsed`: milisegundos transcurridos desde la rotura. Frame actual = `Math.floor(elapsed / EXPLOSION_FRAME_MS)`.
- Una explosión se elimina de `state.explosions` cuando `elapsed >= EXPLOSION_TOTAL_MS`.
- `dt` del bucle está en segundos: se suma `dt * 1000` a `elapsed`.

## Plan de implementación

1. Añadir las constantes y `state.explosions = []`. Vaciar el array en `resetGame`. Prueba: el juego funciona igual que antes.
2. Crear la explosión al romper un ladrillo (`{ x, y, color, elapsed: 0 }` en `updateBall` tras `hitBrick`). Añadir `updateExplosions(dt)`, que suma tiempo y elimina las terminadas, llamada desde `update` en `serve` y `playing`. Prueba: con un `console.log` temporal, el array crece al romper y se vacía a los 600 ms.
3. Dibujar las explosiones en `drawGame` con `drawFrame(ctx, EXPLOSION_FRAMES[color][frame], x, y, BRICK.w, BRICK.h)`, después de los ladrillos y antes de la paleta y la pelota. Prueba: al romper un ladrillo se ve la animación de 4 frames de su color.
4. Estado `clearing`: al romper el último ladrillo pasar a `clearing` en vez de `win`. En `update`, en `clearing` solo se llama a `updateExplosions`; cuando el array queda vacío se pasa a `win`. En `render`, `clearing` dibuja el juego sin la pelota. Prueba: al romper el último ladrillo se ve su explosión completa, sin pelota, y luego la pantalla de victoria.

## Criterios de aceptación

- [X] Servido con `python -m http.server`, `http://localhost:8000` carga sin errores en consola.
- [X] `assets/spritesheet.js` no tiene cambios (`git diff` vacío para ese archivo).
- [X] Al romper un ladrillo aparece en su posición una animación de 4 frames del mismo color que el ladrillo.
- [X] La animación dura 600 ms (150 ms por frame) y luego desaparece.
- [X] La explosión ocupa el mismo rectángulo que ocupaba el ladrillo.
- [X] La pelota atraviesa la zona de una explosión sin rebotar.
- [X] Los puntos se suman en el momento del impacto, no al terminar la animación.
- [X] Romper dos ladrillos seguidos muestra dos explosiones simultáneas.
- [X] Al pulsar P durante una explosión, la animación queda congelada y continúa al reanudar.
- [X] Al perder una vida con una explosión activa, la explosión termina su animación en `serve`.
- [X] Al romper el último ladrillo la pelota desaparece, se ve la explosión completa y después la pantalla de victoria.
- [X] Durante `clearing` no se puede perder una vida.
- [X] Reiniciar desde victoria o game over no muestra explosiones residuales.

## Decisiones

- **Sí:** 150 ms por frame (600 ms totales). Con 150 ms totales (~37 ms por frame) la animación apenas se percibe a 60 fps.
- **No:** reinterpretar o modificar `EXPLOSION_DURATION` en el helper. Se lee tal cual y `game.js` lo usa como duración por frame.
- **Sí:** el ladrillo deja de colisionar y suma puntos al instante. La explosión es solo visual y evita dobles impactos.
- **No:** mantener la colisión hasta el final de la animación. Rebotes extraños y riesgo de puntuar dos veces.
- **Sí:** la victoria espera a que termine la última explosión. Si no, la última animación no se ve.
- **Sí:** estado `clearing` con la pelota oculta y quieta. Evita perder una vida después de haber ganado.
- **No:** pelota congelada visible ni pelota en juego durante `clearing`. Lo primero se ve como un fallo; lo segundo exige reglas extra.
- **No:** pausa en `clearing`. Dura 600 ms; `pause()` sigue limitado a `serve` y `playing` vía `isInGame()`.
- **Sí:** las explosiones se congelan en `paused` y siguen en `serve` tras perder una vida. Coherente con el bucle por `dt` de SPEC 01.
- **Sí:** en `gameover` las explosiones que queden se dibujan congeladas bajo el overlay; `resetGame` las borra.
- **No:** sonido de rotura en este spec. Va con el sonido de rebote en un spec propio.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Los frames de explosión miden 32×16 y el ladrillo 70×24; el escalado puede deformarlos | Misma proporción que el sprite del ladrillo, que ya se escala igual en SPEC 01. `image-rendering: pixelated` mantiene el pixel art. |
| `Math.floor(elapsed / EXPLOSION_FRAME_MS)` da índice 4 justo al terminar | Eliminar la explosión antes de dibujar cuando `elapsed >= EXPLOSION_TOTAL_MS`, o limitar el índice a 3. |
| `clearing` atascado si el array no se vacía | `updateExplosions` siempre suma `dt`; con `dt` limitado a 50 ms, `clearing` dura como mucho ~650 ms. |
| `gray` reutiliza los frames de `red` | Sin efecto: SPEC 01 no usa ladrillos `gray`. |

## Lo que **no** entra en este spec

- Sonido de rotura y de rebote.
- Ladrillos `gray`.
- Partículas, sacudida de pantalla u otros efectos extra.
- Pausa durante `clearing`.
- Cambios en puntuación, colisiones o física.

Cada uno, si llega, va en su propio spec.
