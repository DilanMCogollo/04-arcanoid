# CLAUDE.md

Este archivo guía a Claude Code (claude.ai/code) al trabajar con el código de este repositorio.

## Idioma

Responder siempre al usuario en español en este proyecto.

## Proyecto

Juego estilo Arkanoid/Breakout para navegador, hecho con HTML, CSS y JavaScript puros — **cero dependencias** (sin npm, sin bundler, sin framework). El juego aún no está implementado; el repo solo contiene assets y un helper de sprites (ver Readme.md).

No hay herramientas de build, lint ni tests. Para ejecutar el juego cuando exista un `index.html`, servir la carpeta por HTTP (cargar sprites en canvas lo necesita, con `file://` puede fallar), por ejemplo `python -m http.server` y abrir `http://localhost:8000`.

## Los archivos de assets tienen nombres incorrectos — revisar antes de usarlos

El contenido de los archivos no coincide con sus nombres:

- `spritesheet-breakout.png` **no es una imagen**: contiene el helper de sprites en JavaScript (el código que debería estar en `spritesheet.js`).
- `spritesheet.js` es un archivo `.DS_Store` de macOS, no JavaScript.
- `sounds/ball-bounce.mp3` también es un archivo `.DS_Store`, no audio.
- `sounds/break-sound.mp3` es un MP3 válido.

Faltan el PNG real del spritesheet y el sonido de rebote; el usuario debe proporcionarlos. Confirmar con el usuario antes de renombrar o sobrescribir estos archivos.

## Arquitectura del helper de sprites (contenido de `spritesheet-breakout.png`)

- `SPRITES` asocia nombres con rectángulos de origen `{ sx, sy, sw, sh }` en el spritesheet: `paddle`, `ball` y `blocks.<color>` (gray, red, yellow, cyan, magenta, hotpink, green).
- `EXPLOSION_FRAMES.<color>` tiene 4 frames de animación por color de bloque para el efecto de romper ladrillos; `EXPLOSION_DURATION = 150` (ms). `gray` reutiliza los frames de `red`.
- `loadSpritesheet(cb)` carga la imagen una sola vez, la copia a un canvas offscreen y luego llama a todos los callbacks en cola. Carga desde `assets/spritesheet-breakout.png`, así que espera los assets en una carpeta `assets/` (no en la raíz actual).
- `drawSprite(ctx, name, x, y, w, h)` dibuja por nombre; los sprites de bloques usan el prefijo `block_<color>` (p. ej. `block_red`). `drawFrame(ctx, frame, ...)` dibuja un rectángulo de frame directo (para los frames de explosión). Ambas no hacen nada hasta que el spritesheet termina de cargar.
