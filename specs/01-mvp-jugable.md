# SPEC 01 — MVP jugable de Arkanoid

> **Estado:** Aprobado
> **Depende de:** —
> **Fecha:** 2026-11-16
> **Objetivo:** Juego Arkanoid jugable en navegador con sprites: paleta, pelota, un nivel de ladrillos, puntuación, vidas, pausa y fin de partida.

## Alcance

**Dentro:**

- `index.html`, `style.css` y `game.js` en la raíz del repo, sin dependencias ni build.
- Uso del helper existente `assets/spritesheet.js` (sin modificarlo) y de `assets/spritesheet-breakout.png` para dibujar paleta, pelota, ladrillos y explosiones.
- Canvas con resolución lógica fija de 800×600, centrado y escalado proporcionalmente a la ventana con CSS (`image-rendering: pixelated`).
- Un único nivel fijo: 6 filas de ladrillos de color, uno por fila (sin `gray`), todos de 1 golpe.
- Puntuación por ladrillo según fila (más arriba vale más).
- 3 vidas. Al perder la pelota se pierde una vida y la pelota vuelve a la paleta.
- Rebote en paleta con ángulo según punto de impacto (máximo 60° respecto a la vertical). Velocidad constante.
- Controles: flechas izquierda/derecha y A/D, movimiento del ratón. Espacio o clic lanzan la pelota.
- Pausa con tecla P y pausa automática al perder foco la pestaña.
- Animación de explosión de 4 frames (`EXPLOSION_FRAMES`, `EXPLOSION_DURATION = 150` ms) al romper un ladrillo.
- Pantallas dentro del canvas: cargando, inicio, pausa, game over y victoria. Reinicio desde game over y victoria.
- HUD con puntuación y vidas.
- Créditos de sprites en pie de página HTML bajo el canvas: "Sprites por Petraheim".

**Fuera de alcance (specs futuros):**

- Sonido (`assets/sounds/ball-bounce.mp3` y `assets/sounds/break-sound.mp3` existen pero no se usan todavía).
- Varios niveles.
- Ladrillos `gray` (resistentes o indestructibles).
- Power-ups.
- Aceleración progresiva de la pelota.
- Persistencia (récord, ajustes).
- Controles táctiles / soporte móvil.
- Módulos ES o división del código en varios archivos JS.

## Modelo de datos

```js
// Constantes (game.js)
const WIDTH = 800, HEIGHT = 600;
const HUD_HEIGHT = 40;            // franja superior para puntuación y vidas
const PADDLE = { w: 120, h: 14, y: 560, speed: 480 };   // speed en px/s (teclado)
const BALL = { size: 12, speed: 360 };                  // px/s, constante
const MAX_BOUNCE_ANGLE = Math.PI / 3;                   // 60°
const LIVES = 3;
const BRICK = { cols: 10, w: 70, h: 24, gap: 4, top: 80, left: 32 };
const ROWS = [                    // de arriba abajo
  { color: 'red',     points: 60 },
  { color: 'magenta', points: 50 },
  { color: 'hotpink', points: 40 },
  { color: 'yellow',  points: 30 },
  { color: 'cyan',    points: 20 },
  { color: 'green',   points: 10 },
];

// Estado mutable
const state = {
  screen: 'loading',  // 'loading' | 'error' | 'start' | 'serve' | 'playing' | 'paused' | 'gameover' | 'win'
  score: 0,
  lives: LIVES,
  paddle: { x },                  // borde izquierdo; y fija en PADDLE.y
  ball: { x, y, vx, vy },         // centro de la pelota; velocidad en px/s
  bricks: [ /* { x, y, color, points, alive } */ ],
  explosions: [ /* { x, y, color, start } */ ],  // start = timestamp ms
  input: { left: false, right: false, mouseX: null },
};
```

Convenciones:

- Coordenadas en píxeles lógicos del canvas, origen arriba-izquierda.
- Velocidades en px/s; el bucle usa `requestAnimationFrame` con delta time (dt limitado a 50 ms para evitar saltos tras pausas o pestañas en segundo plano).
- En `serve` la pelota está pegada al centro de la paleta y se mueve con ella.
- `paused` guarda la pantalla previa para volver a ella al reanudar.

## Plan de implementación

1. Crear `index.html` (canvas 800×600, pie con créditos, `<script>` de `assets/spritesheet.js` y luego `game.js`) y `style.css` (fondo oscuro, canvas centrado y escalado proporcional, `image-rendering: pixelated`). `game.js` solo pinta el fondo. Prueba: servir con `python -m http.server`, ver el canvas centrado que se escala al redimensionar.
2. Bucle de juego con `requestAnimationFrame` y delta time. Llamar a `loadSpritesheet`: pantalla `loading` mientras carga, `start` al terminar. Si la imagen falla (`img.onerror`), pantalla `error` con mensaje. Prueba: ver "Pulsa espacio o haz clic para empezar".
3. Paleta: dibujo con `drawSprite(ctx, 'paddle', ...)`, movimiento con teclado (flechas, A/D) y ratón (coordenadas convertidas a espacio lógico según el escalado), limitada a los bordes. Prueba: mover la paleta con ambos métodos.
4. Pelota: estado `serve` pegada a la paleta, lanzamiento con espacio o clic, movimiento, rebote en paredes laterales y techo (bajo el HUD). Si cae bajo la paleta vuelve a `serve`. Prueba: lanzar y ver rebotes.
5. Rebote en paleta con ángulo según punto de impacto (centro vertical, bordes hasta 60°), manteniendo la velocidad constante. Prueba: golpear con el centro y con los bordes.
6. Ladrillos: generar la rejilla de 6×10 desde `ROWS` y `BRICK`, dibujarlos con `drawSprite(ctx, 'block_<color>', ...)`. Colisión pelota-ladrillo (AABB, invertir `vx` o `vy` según el lado de menor penetración, un ladrillo por frame). Prueba: los ladrillos desaparecen al golpearlos.
7. Explosiones: al romper un ladrillo añadir entrada a `state.explosions` y dibujar el frame `Math.floor(elapsed / (EXPLOSION_DURATION / 4))` con `drawFrame`; eliminarla al pasar `EXPLOSION_DURATION`. Prueba: ver la animación del color correcto.
8. Puntuación y vidas: sumar `points` al romper, restar vida al perder la pelota, HUD con puntuación (izquierda) y vidas (derecha). `gameover` con 0 vidas, `win` sin ladrillos vivos. Espacio o clic en esas pantallas reinicia (puntuación 0, 3 vidas, rejilla completa). Prueba: perder 3 vidas y ganar.
9. Pausa: tecla P alterna `paused` en `serve`/`playing`; evento `blur` y `visibilitychange` (oculta) pausan. Overlay "PAUSA" sobre el juego congelado. Prueba: pulsar P y cambiar de pestaña.

## Criterios de aceptación

- [ ] Servido con `python -m http.server`, `http://localhost:8000` carga sin errores en consola.
- [ ] No hay dependencias externas: ningún `<script>` ni `<link>` apunta fuera del repo.
- [ ] La paleta, la pelota y los ladrillos se dibujan con sprites del spritesheet, no con formas.
- [ ] Si `assets/spritesheet-breakout.png` no carga, se muestra un mensaje de error en el canvas.
- [ ] El canvas se escala manteniendo 4:3 al redimensionar la ventana, sin barras de scroll.
- [ ] La paleta se mueve con flechas, con A/D y con el ratón, y nunca sale del canvas.
- [ ] La pelota empieza pegada a la paleta y sale al pulsar espacio o hacer clic.
- [ ] La pelota rebota en paredes laterales y techo; golpear el centro de la paleta la manda casi vertical y los bordes con más ángulo.
- [ ] La rapidez de la pelota es la misma tras cualquier rebote.
- [ ] Hay 60 ladrillos en 6 filas de color: red, magenta, hotpink, yellow, cyan, green (de arriba abajo).
- [ ] Romper un ladrillo red suma 60 puntos y uno green suma 10.
- [ ] Al romper un ladrillo se ve una animación de 4 frames de su color durante ~150 ms.
- [ ] El HUD muestra puntuación y vidas en todo momento durante la partida.
- [ ] Perder la pelota resta 1 vida y la devuelve a la paleta; con 0 vidas aparece la pantalla de game over.
- [ ] Romper los 60 ladrillos muestra la pantalla de victoria.
- [ ] Desde game over y victoria, espacio o clic reinicia con 0 puntos, 3 vidas y la rejilla completa.
- [ ] La tecla P pausa y reanuda; cambiar de pestaña pausa el juego.
- [ ] Bajo el canvas aparece el texto "Sprites por Petraheim".
- [ ] No se reproduce ningún sonido.

## Decisiones

- **Sí:** sprites de `assets/spritesheet-breakout.png` vía el helper existente. Los assets ya están en `assets/` con nombres correctos.
- **No:** modificar `assets/spritesheet.js`. Se usa tal cual; si hace falta lógica extra va en `game.js`.
- **Sí:** `index.html` + `style.css` + `game.js` con script clásico. Simple para un MVP sin build.
- **No:** módulos ES. Más archivos sin beneficio real en este tamaño.
- **Sí:** canvas lógico 800×600 escalado por CSS. Física independiente del tamaño de ventana.
- **No:** pantalla completa con física adaptable. Complejidad innecesaria.
- **Sí:** ángulo de rebote según punto de impacto, velocidad constante. Da control al jugador sin complicar el balance.
- **No:** aceleración progresiva. Otro spec si se quiere más dificultad.
- **Sí:** 1 nivel, 3 vidas, puntuación por fila.
- **No:** ladrillos `gray`. Requieren estado de vida o reglas de victoria especiales.
- **Sí:** explosión de 4 frames. Los frames ya están mapeados en el helper.
- **No:** sonido en este spec. Decisión del usuario; los MP3 quedan para un spec posterior.
- **No:** persistencia. Récord en localStorage queda para otro spec.
- **Sí:** pausa con P y pausa automática al perder foco. Evita perder vidas al cambiar de pestaña.
- **Sí:** créditos en pie de página HTML. El autor del spritesheet los pide.
- **No:** controles táctiles. Fuera del MVP.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Abrir con `file://` impide cargar el spritesheet en algunos navegadores | Documentar que se sirve por HTTP; pantalla `error` si la imagen falla. |
| Túnel: la pelota atraviesa un ladrillo con dt grande | dt limitado a 50 ms; con 360 px/s el desplazamiento máximo (18 px) es menor que el alto del ladrillo (24 px). |
| Coordenadas del ratón incorrectas al escalar el canvas | Convertir con `getBoundingClientRect()` y la proporción `WIDTH / rect.width`. |
| Pelota atrapada en rebotes horizontales casi planos | El ángulo de salida de la paleta se limita a 60°, nunca horizontal. |
| `CLAUDE.md` describe los assets como mal nombrados (ya no es cierto) | Fuera de este spec; el usuario decide si actualizarlo. |

## Lo que **no** entra en este spec

- Sonido.
- Varios niveles.
- Ladrillos `gray`.
- Power-ups.
- Aceleración de la pelota.
- Persistencia de récord o ajustes.
- Soporte táctil / móvil.

Cada uno, si llega, va en su propio spec.
