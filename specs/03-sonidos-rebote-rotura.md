# SPEC 03 — Sonidos de rebote y rotura de ladrillos

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-14
> **Objetivo:** La pelota reproduce `ball-bounce.mp3` al rebotar en paredes, techo y paleta, y `break-sound.mp3` al romper un ladrillo, con la tecla M para silenciar.

## Alcance

**Dentro:**

- Cambios solo en `game.js`. `index.html`, `style.css` y `assets/spritesheet.js` no se modifican.
- Precarga de `assets/sounds/ball-bounce.mp3` y `assets/sounds/break-sound.mp3` con `new Audio(url)` al iniciar `game.js`.
- `ball-bounce.mp3` suena al rebotar en la pared izquierda, la pared derecha, el techo (bajo el HUD) y la paleta.
- `break-sound.mp3` suena al romper un ladrillo, incluido el último (el que pasa a `clearing`).
- Al romper un ladrillo solo suena `break-sound.mp3`, nunca también el rebote. Como mucho suena un sonido por frame; la rotura tiene prioridad.
- Cada disparo reproduce un clon del `Audio` precargado (`cloneNode()`), así los sonidos seguidos se superponen sin cortarse.
- Volumen fijo de 0.5 para ambos sonidos.
- Tecla M (y `m`) alterna silencio en cualquier pantalla. El estado no persiste: al recargar la página vuelve a sonar.
- Con silencio activo, el HUD muestra el texto `SILENCIO` centrado. Sin silencio no se muestra nada nuevo.
- Fallo silencioso: si un MP3 no carga o `play()` rechaza su promesa (autoplay bloqueado), el error se ignora y el juego sigue sin sonido. La carga de audio no bloquea la pantalla `loading`.

**Fuera de alcance (specs futuros):**

- Sonido al perder una vida, al ganar, en game over o en menús.
- Música de fondo.
- Control de volumen en el juego.
- Persistencia del silencio (localStorage).
- Web Audio API.
- Variaciones de tono o volumen según el ladrillo o la velocidad.
- Actualizar `CLAUDE.md` (sigue diciendo que `ball-bounce.mp3` no es audio; ya es un MP3 válido).

## Modelo de datos

```js
// Constantes nuevas (game.js)
const SOUND_VOLUME = 0.5;
const SOUND_URLS = {
  bounce: 'assets/sounds/ball-bounce.mp3',
  break:  'assets/sounds/break-sound.mp3',
};

// Audios precargados: { bounce: HTMLAudioElement, break: HTMLAudioElement }
const sounds = {};

// Estado mutable: campo nuevo
const state = {
  // ...campos de SPEC 01 y SPEC 02
  muted: false,
};
```

Convenciones:

- `playSound(name)` recibe una clave de `SOUND_URLS` (`'bounce'` o `'break'`).
- `playSound` no hace nada si `state.muted` es `true`.
- Cada llamada clona el `Audio` precargado, aplica `SOUND_VOLUME` y llama a `play()` con `.catch(() => {})`.
- `resetGame` no cambia `state.muted`: el silencio se mantiene al reiniciar la partida.

## Plan de implementación

1. Añadir `SOUND_VOLUME`, `SOUND_URLS`, `sounds` y `state.muted = false`. Precargar los dos `Audio` (`preload = 'auto'`). Añadir `playSound(name)` con clonado, volumen y `.catch` vacío. Prueba: el juego funciona igual que antes y la consola no muestra errores.
2. Llamar a `playSound('bounce')` en las ramas de rebote de `updateBall` (pared izquierda, pared derecha, techo) y en `bounceOffPaddle` tras confirmar el impacto. Prueba: se oye el rebote en paredes, techo y paleta.
3. Llamar a `playSound('break')` cuando `hitBrick()` devuelve un ladrillo. Si en ese frame ya sonó un rebote de pared o techo, ese rebote no suena (un sonido por frame, la rotura gana). Prueba: al romper un ladrillo solo se oye la rotura; dos roturas seguidas se oyen superpuestas.
4. Tecla M en el listener de `keydown`: alterna `state.muted` en cualquier pantalla. En `drawHud`, si `state.muted`, dibujar `SILENCIO` centrado en la franja del HUD. Prueba: M silencia y muestra el texto; M de nuevo reactiva el sonido y lo oculta.

## Criterios de aceptación

- [X] Servido con `python -m http.server`, `http://localhost:8000` carga sin errores en consola.
- [X] `index.html`, `style.css` y `assets/spritesheet.js` no tienen cambios (`git diff` vacío para esos archivos).
- [X] Al rebotar la pelota en la pared izquierda, la pared derecha o el techo suena `ball-bounce.mp3`.
- [X] Al rebotar la pelota en la paleta suena `ball-bounce.mp3`.
- [X] Al romper un ladrillo suena `break-sound.mp3` y no suena `ball-bounce.mp3`.
- [X] Al romper el último ladrillo suena `break-sound.mp3` antes de la pantalla de victoria.
- [X] Dos ladrillos rotos en rápida sucesión producen dos sonidos superpuestos; el segundo no corta al primero.
- [X] Lanzar la pelota con espacio o clic no produce sonido.
- [X] Perder la pelota no produce sonido.
- [X] Pulsar M silencia todos los sonidos y muestra `SILENCIO` centrado en el HUD.
- [X] Pulsar M otra vez reactiva los sonidos y oculta `SILENCIO`.
- [X] La tecla M funciona en `start`, `serve`, `playing`, `paused`, `gameover` y `win`.
- [X] Reiniciar la partida no cambia el estado de silencio.
- [X] Recargar la página deja el sonido activado.
- [X] Renombrando temporalmente un MP3, el juego carga y se juega sin errores visibles; solo falta ese sonido.

## Decisiones

- **Sí:** `ball-bounce.mp3` en paredes, techo y paleta. Todo rebote que no rompe ladrillo tiene sonido.
- **No:** rebote y rotura a la vez al romper un ladrillo. Se solapan y ensucian el sonido; la rotura basta.
- **Sí:** un sonido por frame con prioridad a la rotura. Evita dos sonidos cuando pared y ladrillo coinciden en el mismo frame.
- **Sí:** `cloneNode()` del `Audio` precargado. Superpone sonidos seguidos sin dependencias y con poco código.
- **No:** reiniciar el mismo `Audio` (`currentTime = 0`). Corta el sonido anterior en roturas seguidas.
- **No:** Web Audio API. Menos latencia, pero más código y otra ruta de carga; innecesario para dos efectos.
- **Sí:** volumen fijo 0.5 en constante. Ajustable a mano sin interfaz.
- **No:** control de volumen en el juego. Otro spec si hace falta.
- **Sí:** tecla M en todas las pantallas, sin persistir. Simple y siempre disponible.
- **No:** guardar el silencio en localStorage. Persistencia queda para otro spec.
- **Sí:** indicador `SILENCIO` centrado en el HUD solo cuando está silenciado. El HUD solo se dibuja en pantallas de juego; en `start` el silencio funciona pero no se ve.
- **Sí:** fallo silencioso del audio. El sonido es secundario; no debe impedir jugar.
- **No:** esperar a los MP3 en `loading` ni pantalla de error por audio. Bloquearía el juego por un efecto opcional.
- **No:** sonido al perder una vida. No hay MP3 para eso; reusar el rebote confundiría.
- **Sí:** todo en `game.js`. Coherente con SPEC 01 y SPEC 02; no hace falta tocar `index.html`.
- **Nota:** este spec deja obsoleto el criterio de SPEC 01 "No se reproduce ningún sonido". SPEC 01 no se edita; este spec lo reemplaza.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El navegador bloquea `play()` antes de la primera interacción (autoplay) | El primer sonido ocurre tras lanzar la pelota con espacio o clic, que ya es interacción. Si aun así falla, `.catch(() => {})` lo ignora. |
| Sonido de pared repetido cada frame si la pelota queda pegada al borde | La rama de rebote solo entra cuando la pelota está fuera del límite; tras recolocarla y fijar el signo de la velocidad se aleja, así que suena una vez por contacto. |
| Muchos clones de `Audio` acumulados | Cada clon se libera al terminar; con 60 ladrillos y rebotes normales no hay acumulación relevante. |
| Abrir con `file://` impide cargar los MP3 en algunos navegadores | Ya documentado: el juego se sirve por HTTP. El fallo es silencioso. |
| `CLAUDE.md` describe `ball-bounce.mp3` como un `.DS_Store` | Fuera de este spec; el usuario decide si actualizarlo. |

## Lo que **no** entra en este spec

- Sonido al perder vida, ganar, game over o menús.
- Música de fondo.
- Control de volumen.
- Persistencia del silencio.
- Web Audio API.
- Variaciones de sonido por ladrillo o velocidad.
- Actualizar `CLAUDE.md`.

Cada uno, si llega, va en su propio spec.
