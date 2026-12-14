# CLAUDE.md

Este archivo guía a Claude Code (claude.ai/code) al trabajar con el código de este repositorio.

## Idioma

Responder siempre al usuario en español en este proyecto. Los specs, comentarios del código y textos del juego también van en español.

## Proyecto

Juego estilo Arkanoid/Breakout para navegador, hecho con HTML, CSS y JavaScript puros — **cero dependencias** (sin npm, sin bundler, sin framework, sin módulos ES). Se desarrolla con **spec-driven design**: cada funcionalidad se define primero en un spec de `specs/` y después se implementa siguiendo su plan.

No hay herramientas de build, lint ni tests. Para ejecutar, servir la carpeta por HTTP (con `file://` el spritesheet y los MP3 pueden no cargar):

```
python -m http.server
```

y abrir `http://localhost:8000`. La verificación es manual en el navegador, contra los criterios de aceptación del spec. `state` y funciones como `startLevel(n)` son globales y se pueden usar desde la consola para probar.

## Estructura

```
index.html            Canvas 800×600, pie "Sprites por Petraheim", carga assets/spritesheet.js y luego game.js
style.css             Fondo oscuro, canvas centrado y escalado 4:3, image-rendering: pixelated
game.js               Todo el juego (script clásico, un solo archivo)
assets/
  spritesheet.js            Helper de sprites (NO modificar)
  spritesheet-breakout.png  Spritesheet 559×337
  sounds/ball-bounce.mp3    Rebote
  sounds/break-sound.mp3    Rotura de ladrillo
specs/
  .spec-config.yml          Configuración de /spec-impl
  NN-slug.md                Un spec por funcionalidad
```

Los assets ya tienen nombres y contenido correctos.

## Flujo spec-driven

1. **Diseñar** con `/spec <descripción>`: hace preguntas de aclaración y genera `specs/NN-slug.md` en estado `Borrador`. No escribe código.
2. **Aprobar**: el usuario relee el spec y cambia el estado a `Aprobado` a mano. Claude no lo aprueba por su cuenta.
3. **Implementar** con `/spec-impl NN`: solo arranca si el estado es `Aprobado`. Crea la rama `spec-NN-slug` y sigue el *Plan de implementación* paso a paso, pausando tras cada paso para revisar el diff.
4. **Cerrar**: comprobar cada criterio de aceptación, marcarlo `[X]` y cambiar el estado a `Implementado`.

Estados: `Borrador` → `Aprobado` → `Implementado` (también `En revisión`, `Obsoleto`).

`specs/.spec-config.yml`:

- `AutoCreateBranch: true` — `/spec-impl` crea la rama `spec-NN-slug` sin preguntar.
- `AutoCommitSteps: false` — `/spec-impl` no hace commits; los hace el usuario.

### Reglas al trabajar con specs

- No implementar nada fuera del alcance del spec activo. Lo que aparece en *Fuera de alcance* o *Lo que no entra* va en un spec propio.
- No editar specs ya implementados. Si un spec nuevo cambia algo de uno anterior, lo indica en su sección *Decisiones* con una línea `**Nota:**` (p. ej. SPEC 04 sustituye la rejilla fija de SPEC 01).
- Numeración correlativa de dos dígitos y slug en español: `05-<slug>.md`.
- Un spec nuevo lee los dos más recientes y copia su formato y vocabulario.

### Formato de un spec

```markdown
# SPEC NN — Título

> **Estado:** Borrador | Aprobado | Implementado
> **Depende de:** SPEC 01, SPEC 02 (o —)
> **Fecha:** AAAA-MM-DD
> **Objetivo:** Una sola frase.

## Alcance
**Dentro:** … (incluye qué archivos cambian y cuáles no)
**Fuera de alcance (specs futuros):** …

## Modelo de datos
Bloque `js` con constantes y campos nuevos de `state`, más *Convenciones*.

## Plan de implementación
Pasos numerados; cada uno termina con "Prueba: …" verificable en el navegador.

## Criterios de aceptación
Checklist `- [ ]` observable. Siempre incluye "carga sin errores en consola"
y "`git diff` vacío" para los archivos que no deben cambiar.

## Decisiones
Líneas `**Sí:**` / `**No:**` con su motivo; `**Nota:**` si reemplaza algo de otro spec.

## Riesgos
Tabla | Riesgo | Mitigación |.

## Lo que **no** entra en este spec
Lista. Termina con "Cada uno, si llega, va en su propio spec."
```

## Specs implementados

| Spec | Contenido |
| --- | --- |
| 01 — MVP jugable | Canvas, paleta, pelota, ladrillos, puntuación, 3 vidas, pausa (P), pantallas |
| 02 — Explosión de ladrillos | Animación de 4 frames por color, estado `clearing` |
| 03 — Sonidos | Rebote y rotura con `Audio.cloneNode()`, silencio con M |
| 04 — Niveles y multibola | 5 niveles en mapas de texto, velocidad por nivel, ladrillo gris crea pelota extra (máx. 3) |

## Arquitectura de `game.js`

- Constantes en MAYÚSCULAS al principio (`WIDTH`, `PADDLE`, `BALL`, `BRICK`, `LEVELS`, `COLOR_POINTS`, `SOUND_URLS`…). Valores ajustables van aquí, no dispersos.
- Un único objeto mutable `state` con `screen`, `score`, `lives`, `level`, `paddle`, `balls[]`, `bricks[]`, `explosions[]`, `muted`, `input`.
- Máquina de pantallas en `state.screen`: `loading` | `error` | `start` | `levelstart` | `serve` | `playing` | `paused` | `clearing` | `gameover` | `win`. `update(dt)` y `render()` hacen `switch` sobre ella.
- Bucle con `requestAnimationFrame` y `dt` en segundos, limitado por `MAX_DT` (50 ms). Velocidades en px/s.
- Coordenadas en píxeles lógicos del canvas 800×600, origen arriba-izquierda. El ratón se convierte con `getBoundingClientRect()`.
- Niveles como mapas de texto de 10 columnas en `LEVELS`; letras en `BRICK_COLORS` (R rojo, M magenta, P rosa, A amarillo, C cian, V verde, G gris, `.` hueco).
- Funciones clave: `startLevel(i)`, `resetGame()`, `updateBalls(dt)`, `hitBrick(ball)`, `bounceOffPaddle(ball)`, `extraBall(brick)`, `updateExplosions(dt)`, `playSound(name)`, `drawGame()`, `drawHud()`, `drawOverlay()`.
- Como mucho un sonido por frame; la rotura tiene prioridad sobre el rebote. Los fallos de audio se ignoran.
- Los arrays (`balls`, `explosions`) se recorren y luego se filtran; no se borra durante el recorrido.

## Helper de sprites (`assets/spritesheet.js`, no modificar)

- `SPRITES` asocia nombres con rectángulos `{ sx, sy, sw, sh }`: `paddle`, `ball` y `blocks.<color>` (gray, red, yellow, cyan, magenta, hotpink, green).
- `EXPLOSION_FRAMES.<color>`: 4 frames por color; `gray` reutiliza los de `red`. `EXPLOSION_DURATION = 150` se usa en `game.js` como ms **por frame** (600 ms en total).
- `loadSpritesheet(cb)` carga `assets/spritesheet-breakout.png` una vez y llama a los callbacks en cola.
- `drawSprite(ctx, name, x, y, w, h)` dibuja por nombre; los bloques usan `block_<color>` (p. ej. `block_red`). `drawFrame(ctx, frame, ...)` dibuja un rectángulo directo (explosiones). No dibujan nada hasta que termina la carga.
- Si hace falta lógica extra de sprites, va en `game.js`.
