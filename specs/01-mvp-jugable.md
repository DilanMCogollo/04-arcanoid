# SPEC 01 — MVP jugable de Arkanoid

> **Estado:** Borrador
> **Depende de:** ninguna
> **Fecha:** 2026-11-16
> **Objetivo:** Un juego de Arkanoid jugable en el navegador con un nivel, pala, pelota, ladrillos, vidas y puntuación, dibujado con primitivas de canvas.

## Por qué existe esta spec

El repo solo tiene assets, y varios tienen nombres incorrectos (ver `CLAUDE.md`).
Faltan el PNG real del spritesheet y el sonido de rebote.
Este MVP no depende de ningún asset: todo se dibuja con rectángulos y círculos de canvas.
Así el juego se puede jugar ya, y los sprites y el audio se integran en specs posteriores.

## Alcance

**Dentro:**

- `index.html`, `style.css` y `game.js` en la raíz del repo, con script clásico (sin módulos).
- Canvas lógico fijo de 800x600, escalado con CSS para caber en la ventana manteniendo la proporción.
- Un único nivel fijo de 5 filas x 12 columnas de ladrillos.
- Todos los ladrillos se rompen al primer impacto.
- Puntos por fila: 50, 40, 30, 20, 10 (de arriba abajo).
- 3 vidas.
- Pelota de velocidad constante; el ángulo de rebote depende del punto de impacto en la pala.
- Controles: flechas izquierda/derecha y `A`/`D` mueven la pala; el ratón también la mueve.
- `Espacio` o clic lanzan la pelota; `P` pausa y reanuda.
- HUD con puntuación y vidas dibujado en el canvas.
- Pantallas de inicio (pelota sobre la pala), pausa, victoria y game over, todas dentro del canvas.
- Reiniciar la partida con `Espacio` o clic desde victoria o game over.

**Fuera de alcance (para specs futuras):**

- Sprites del spritesheet y animaciones de explosión (`EXPLOSION_FRAMES`).
- Sonido (incluido `sounds/break-sound.mp3`).
- Persistencia de récord (localStorage).
- Varios niveles o progresión.
- Ladrillos con resistencia distinta (p. ej. gris de 2 golpes).
- Aceleración progresiva de la pelota.
- Power-ups.
- Controles táctiles y soporte móvil.
- Renombrar, mover o borrar los assets mal nombrados.

## Modelo de datos

```js
// Constantes del juego (game.js)
const WIDTH = 800;
const HEIGHT = 600;

const PADDLE = { w: 100, h: 14, y: 560, speed: 480 };   // speed en px/s
const BALL = { r: 7, speed: 360, maxBounceAngle: Math.PI / 3 }; // 60° desde la vertical
const LIVES = 3;

const BRICKS = {
  rows: 5,
  cols: 12,
  w: 56,
  h: 20,
  gap: 4,
  offsetX: 42,   // (800 - (12*56 + 11*4)) / 2
  offsetY: 60,   // deja espacio arriba para el HUD
};

// Una fila por color; nombres alineados con SPRITES.blocks del helper
const ROWS = [
  { color: 'red',     fill: '#e74c3c', points: 50 },
  { color: 'yellow',  fill: '#f1c40f', points: 40 },
  { color: 'cyan',    fill: '#1abc9c', points: 30 },
  { color: 'magenta', fill: '#9b59b6', points: 20 },
  { color: 'green',   fill: '#2ecc71', points: 10 },
];

// Estado mutable de la partida
const state = {
  phase: 'ready',          // 'ready' | 'playing' | 'paused' | 'won' | 'gameover'
  score: 0,
  lives: LIVES,
  paddle: { x: 350 },      // borde izquierdo; y fijo en PADDLE.y
  ball: { x: 0, y: 0, vx: 0, vy: 0 },
  bricks: [],              // { x, y, w, h, row, alive }
  input: { left: false, right: false, mouseX: null },
};
```

Convenciones:

- Coordenadas lógicas del canvas (800x600), origen arriba a la izquierda.
- Velocidades en píxeles por segundo; el loop usa `requestAnimationFrame` con delta time en segundos.
- El delta time se limita a 1/30 s por frame, para evitar saltos tras cambiar de pestaña.
- La posición del ratón se convierte de píxeles de pantalla a coordenadas lógicas usando `getBoundingClientRect()`.
- En fase `ready` la pelota se coloca centrada sobre la pala y la sigue.

## Plan de implementación

1. Crear `index.html` con un `<canvas id="game" width="800" height="600">`, `style.css` que centra el canvas y lo escala manteniendo la proporción, y `game.js` con el loop `requestAnimationFrame` y delta time limitado. Prueba manual: abrir la página y ver el canvas con fondo oscuro, sin errores en consola.
2. Añadir la pala: estado, dibujo y movimiento con flechas y `A`/`D`, limitada a los bordes del canvas. Prueba manual: la pala se mueve y no sale del canvas.
3. Añadir control por ratón: `mousemove` sobre el canvas centra la pala en el cursor, con la conversión de coordenadas por escalado. Prueba manual: con la ventana redimensionada, la pala sigue al cursor exactamente.
4. Añadir la pelota en fase `ready` pegada a la pala, lanzamiento con `Espacio` o clic (hacia arriba, ángulo aleatorio de ±15°), y rebote en paredes izquierda, derecha y superior. Prueba manual: la pelota sale y rebota en las tres paredes.
5. Añadir rebote en la pala con ángulo según el punto de impacto: centro vertical, extremos hasta `maxBounceAngle`, módulo de velocidad constante. Prueba manual: golpear con un extremo desvía la pelota hacia ese lado.
6. Añadir pérdida de vida al salir la pelota por abajo: resta una vida y vuelve a `ready`; con 0 vidas pasa a `gameover`. Dibujar el HUD con puntuación y vidas. Prueba manual: dejar caer la pelota 3 veces lleva a game over.
7. Añadir ladrillos: generar la rejilla desde `BRICKS` y `ROWS`, dibujarlos, y detectar colisión círculo-rectángulo. Al impactar, el ladrillo pasa a `alive: false`, se suman sus puntos y la pelota invierte el eje de menor penetración. Como máximo se rompe un ladrillo por frame. Prueba manual: romper ladrillos suma los puntos de su fila.
8. Añadir victoria (todos los ladrillos rotos pasa a `won`), pausa con `P` (alterna `playing` y `paused`), y textos superpuestos para `ready`, `paused`, `won` y `gameover`. Prueba manual: cada fase muestra su texto.
9. Añadir reinicio: `Espacio` o clic en `won` o `gameover` restaura puntuación, vidas, ladrillos y pala, y vuelve a `ready`. Prueba manual: tras un game over se puede jugar otra partida completa.

## Criterios de aceptación

- [ ] Servir la carpeta con `python -m http.server` y abrir `http://localhost:8000` carga el juego sin errores en la consola.
- [ ] El juego no carga ningún archivo de `sounds/` ni ningún spritesheet.
- [ ] El canvas mantiene la proporción 4:3 y cabe completo en la ventana al redimensionarla.
- [ ] Las flechas izquierda/derecha y `A`/`D` mueven la pala.
- [ ] Mover el ratón sobre el canvas centra la pala en el cursor, también con la ventana redimensionada.
- [ ] La pala nunca sale de los bordes del canvas.
- [ ] Al cargar, la pelota está quieta sobre la pala y se muestra un texto indicando cómo lanzarla.
- [ ] `Espacio` y clic lanzan la pelota desde la fase `ready`.
- [ ] La pelota rebota en las paredes izquierda, derecha y superior.
- [ ] Golpear la pelota con el extremo izquierdo de la pala la envía hacia la izquierda, y con el derecho hacia la derecha.
- [ ] La rapidez de la pelota es la misma antes y después de cualquier rebote.
- [ ] Hay 60 ladrillos en 5 filas de 12, con un color distinto por fila.
- [ ] Romper un ladrillo lo elimina y suma 50, 40, 30, 20 o 10 puntos según su fila (de arriba abajo).
- [ ] El HUD muestra la puntuación y las vidas actuales.
- [ ] La partida empieza con 3 vidas.
- [ ] Si la pelota sale por abajo se pierde una vida y la pelota vuelve a la pala.
- [ ] Perder la tercera vida muestra la pantalla de game over con la puntuación final.
- [ ] Romper los 60 ladrillos muestra la pantalla de victoria con la puntuación final (1800 puntos).
- [ ] `P` pausa la partida y la pelota y la pala se detienen; pulsar `P` otra vez la reanuda.
- [ ] Desde victoria o game over, `Espacio` o clic reinician con 0 puntos, 3 vidas y los 60 ladrillos.
- [ ] Cambiar de pestaña y volver no hace que la pelota atraviese ladrillos ni paredes.

## Decisiones

- **Sí:** primitivas de canvas en lugar de sprites. El PNG real del spritesheet no existe en el repo.
- **No:** sprites con fallback a primitivas. Duplica el código de dibujo y los casos a probar; los sprites van en otra spec.
- **Sí:** tres archivos (`index.html`, `style.css`, `game.js`) con script clásico. Simple y sin dependencias.
- **No:** ES modules en `src/`. Fragmentación innecesaria para el tamaño del MVP.
- **No:** todo en un solo `index.html`. Mezcla estructura, estilo y lógica.
- **Sí:** canvas lógico fijo de 800x600 escalado con CSS. Las coordenadas del juego no dependen del tamaño de ventana.
- **No:** canvas a pantalla completa con layout recalculado. Más complejo sin beneficio para el MVP.
- **Sí:** 5 filas x 12 columnas con colores alineados a los nombres de `SPRITES.blocks`. Facilita migrar a sprites después.
- **Sí:** todos los ladrillos de 1 golpe. Mantiene el modelo de ladrillo mínimo (`alive`).
- **No:** ladrillo gris de 2 golpes. Se deja para una spec posterior.
- **Sí:** velocidad constante con ángulo según el impacto en la pala. Da control al jugador sin ajustar dificultad.
- **No:** aceleración progresiva. Requiere ajuste de dificultad; se deja para otra spec.
- **Sí:** teclado y ratón. Cubre escritorio, que es el objetivo del MVP.
- **No:** controles táctiles. Implican pruebas en móvil; otra spec.
- **Sí:** el clic también lanza la pelota y reinicia. Quien juega con ratón no necesita el teclado.
- **No:** sonido ni persistencia de récord. Fuera del MVP por decisión explícita.
- **Sí:** delta time limitado a 1/30 s. Evita que la pelota atraviese objetos tras pausas largas del navegador.
- **Sí:** como máximo un ladrillo roto por frame. Evita dobles inversiones de dirección al golpear entre dos ladrillos.
- **Sí:** no tocar los assets mal nombrados. `CLAUDE.md` exige confirmar con el usuario antes de renombrarlos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La pelota atraviesa ladrillos o la pala a velocidad alta o con frames lentos | Delta time limitado a 1/30 s. Con 360 px/s el desplazamiento máximo por frame (12 px) es menor que la altura del ladrillo (20 px). |
| La pelota queda atrapada dentro de la pala | Tras rebotar en la pala, forzar `vy < 0` y recolocar la pelota encima de la pala. |
| La pelota rebota casi en horizontal y el juego se estanca | El ángulo máximo es 60° desde la vertical, así que siempre hay componente vertical. |
| Coordenadas del ratón erróneas con el canvas escalado | Convertir con `getBoundingClientRect()` y la razón entre tamaño lógico y tamaño mostrado. |

## Qué **no** entra en esta spec

- Sprites y animaciones de explosión.
- Sonido.
- Récord persistente.
- Varios niveles.
- Ladrillos de varios golpes.
- Aceleración de la pelota.
- Power-ups.
- Controles táctiles.
- Cambios en los assets existentes.

Cada uno de estos, si llega, va en su propia spec.
