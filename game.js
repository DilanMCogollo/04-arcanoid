'use strict';

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

const WIDTH = 800, HEIGHT = 600;
const SPRITESHEET_URL = 'assets/spritesheet-breakout.png';
const MAX_DT = 0.05;              // s; evita saltos tras pausas o pestañas en segundo plano
const HUD_HEIGHT = 40;            // franja superior para puntuación y vidas
const PADDLE = { w: 120, h: 14, y: 560, speed: 480 };   // speed en px/s (teclado)
const BALL = { size: 12 };                              // rapidez: LEVELS[state.level].speed
const LAUNCH_ANGLE = Math.PI / 6;                       // 30° respecto a la vertical
const MAX_BOUNCE_ANGLE = Math.PI / 3;                   // 60°
const LIVES = 3;
const MAX_BALLS = 3;
const EXTRA_BALL_MAX_ANGLE = Math.PI / 4;   // 45° a cada lado de la vertical, hacia abajo
const BRICK = { cols: 10, w: 70, h: 24, gap: 4, top: 80, left: 32 };

// Letra del mapa -> color del sprite ('.' = hueco)
const BRICK_COLORS = {
  R: 'red', M: 'magenta', P: 'hotpink', A: 'yellow', C: 'cyan', V: 'green', G: 'gray',
};

const COLOR_POINTS = {
  red: 60, magenta: 50, hotpink: 40, yellow: 30, cyan: 20, green: 10, gray: 100,
};

// Cada mapa: hasta 8 filas de 10 caracteres, de arriba abajo. speed en px/s.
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
const EXPLOSION_FRAME_MS = EXPLOSION_DURATION;      // 150 ms por frame (del helper)
const EXPLOSION_TOTAL_MS = EXPLOSION_FRAME_MS * 4;  // 600 ms
const SOUND_VOLUME = 0.5;
const SOUND_URLS = {
  bounce: 'assets/sounds/ball-bounce.mp3',
  break:  'assets/sounds/break-sound.mp3',
};

// Pelota quieta; en 'serve' stickBallToPaddle la coloca sobre la paleta.
function newBall() {
  return { x: 0, y: 0, vx: 0, vy: 0 };
}

// Crea los ladrillos del mapa del nivel. '.' y letras desconocidas no crean ladrillo.
function createBricks(levelIndex) {
  const bricks = [];
  LEVELS[levelIndex].map.forEach((row, r) => {
    for (let c = 0; c < Math.min(row.length, BRICK.cols); c++) {
      const color = BRICK_COLORS[row[c]];
      if (!color) continue;
      bricks.push({
        x: BRICK.left + c * (BRICK.w + BRICK.gap),
        y: BRICK.top + r * (BRICK.h + BRICK.gap),
        color,
        points: COLOR_POINTS[color],
        alive: true,
      });
    }
  });
  return bricks;
}

// Rapidez de todas las pelotas en el nivel actual (px/s).
function ballSpeed() {
  return LEVELS[state.level].speed;
}

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------

const state = {
  screen: 'loading',  // 'loading' | 'error' | 'start' | 'levelstart' | 'serve' | 'playing' | 'paused' | 'clearing' | 'gameover' | 'win'
  score: 0,
  lives: LIVES,
  level: 0,                                // índice en LEVELS; el HUD muestra level + 1
  paddle: { x: (WIDTH - PADDLE.w) / 2 },   // borde izquierdo; y fija en PADDLE.y
  balls: [newBall()],                      // { x, y, vx, vy } — centro; velocidad en px/s
  bricks: createBricks(0),                 // { x, y, color, points, alive }
  explosions: [],                          // { x, y, color, elapsed } — elapsed en ms
  prevScreen: null,                        // pantalla a la que vuelve 'paused' al reanudar
  muted: false,                            // alterna con la tecla M; no persiste
  input: { left: false, right: false, mouseX: null },
};

// ---------------------------------------------------------------------------
// Canvas
// ---------------------------------------------------------------------------

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// ---------------------------------------------------------------------------
// Carga del spritesheet
// ---------------------------------------------------------------------------

// El helper no notifica los fallos de carga (su onerror solo escribe en consola)
// y no se modifica, así que se detectan con una imagen de prueba a la misma URL.
function loadAssets() {
  loadSpritesheet(() => {
    if (state.screen === 'loading') state.screen = 'start';
  });

  const probe = new Image();
  probe.onerror = () => {
    if (state.screen === 'loading') state.screen = 'error';
  };
  probe.src = SPRITESHEET_URL;
}

// ---------------------------------------------------------------------------
// Sonido
// ---------------------------------------------------------------------------

// Audios precargados: { bounce, break }. Si un MP3 no carga, el juego sigue sin él.
const sounds = {};
for (const [name, url] of Object.entries(SOUND_URLS)) {
  const audio = new Audio(url);
  audio.preload = 'auto';
  sounds[name] = audio;
}

// Cada disparo clona el audio precargado para que los sonidos seguidos se superpongan.
// Los rechazos de play() (autoplay bloqueado, archivo ausente) se ignoran.
function playSound(name) {
  if (state.muted) return;
  const audio = sounds[name].cloneNode();
  audio.volume = SOUND_VOLUME;
  audio.play().catch(() => {});
}

// ---------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------

const LEFT_KEYS = ['ArrowLeft', 'a', 'A'];
const RIGHT_KEYS = ['ArrowRight', 'd', 'D'];

function onAction() {
  if (state.screen === 'start') resetGame();
  else if (state.screen === 'levelstart') state.screen = 'serve';
  else if (state.screen === 'serve') launchBall();
  else if (state.screen === 'gameover' || state.screen === 'win') resetGame();
}

// Nueva partida: 0 puntos, vidas completas y nivel 1.
function resetGame() {
  state.score = 0;
  state.lives = LIVES;
  startLevel(0);
}

// Prepara un nivel: su rejilla, paleta centrada y una pelota sobre ella.
// Puntos y vidas no cambian. Muestra la pantalla 'levelstart'.
function startLevel(levelIndex) {
  state.level = levelIndex;
  state.bricks = createBricks(levelIndex);
  state.explosions = [];
  state.paddle.x = (WIDTH - PADDLE.w) / 2;
  state.balls = [newBall()];
  stickBallToPaddle();
  state.screen = 'levelstart';
}

function pause() {
  if (!isInGame()) return;
  state.prevScreen = state.screen;
  state.screen = 'paused';
  // Al perder el foco puede no llegar el keyup: se sueltan las teclas.
  state.input.left = false;
  state.input.right = false;
}

function resume() {
  if (state.screen !== 'paused') return;
  state.screen = state.prevScreen;
  state.prevScreen = null;
}

window.addEventListener('keydown', (e) => {
  if (LEFT_KEYS.includes(e.key)) state.input.left = true;
  else if (RIGHT_KEYS.includes(e.key)) state.input.right = true;
  else if (e.key === ' ') onAction();
  else if (e.key === 'p' || e.key === 'P') {
    if (state.screen === 'paused') resume();
    else pause();
  }
  else if (e.key === 'm' || e.key === 'M') state.muted = !state.muted;   // en cualquier pantalla
  else return;
  e.preventDefault();
});

window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

window.addEventListener('keyup', (e) => {
  if (LEFT_KEYS.includes(e.key)) state.input.left = false;
  else if (RIGHT_KEYS.includes(e.key)) state.input.right = false;
});

// Convierte la posición del ratón al espacio lógico del canvas (escalado por CSS).
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  state.input.mouseX = (e.clientX - rect.left) * (WIDTH / rect.width);
});

canvas.addEventListener('click', onAction);

// ---------------------------------------------------------------------------
// Actualización
// ---------------------------------------------------------------------------

function isInGame() {
  return state.screen === 'serve' || state.screen === 'playing';
}

function updatePaddle(dt) {
  const { input, paddle } = state;

  // El ratón coloca el centro de la paleta en su posición; se consume para
  // que el teclado siga funcionando mientras el ratón está quieto.
  if (input.mouseX !== null) {
    paddle.x = input.mouseX - PADDLE.w / 2;
    input.mouseX = null;
  }

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  paddle.x += dir * PADDLE.speed * dt;

  paddle.x = Math.max(0, Math.min(WIDTH - PADDLE.w, paddle.x));
}

// En 'serve' hay una sola pelota, pegada al centro de la paleta, apoyada encima.
function stickBallToPaddle() {
  const { paddle } = state;
  const ball = state.balls[0];
  ball.x = paddle.x + PADDLE.w / 2;
  ball.y = PADDLE.y - BALL.size / 2;
  ball.vx = 0;
  ball.vy = 0;
}

// Sale hacia arriba con LAUNCH_ANGLE, hacia la izquierda o la derecha al azar.
function launchBall() {
  const side = Math.random() < 0.5 ? -1 : 1;
  const ball = state.balls[0];
  ball.vx = side * ballSpeed() * Math.sin(LAUNCH_ANGLE);
  ball.vy = -ballSpeed() * Math.cos(LAUNCH_ANGLE);
  state.screen = 'playing';
}

// El ángulo de salida depende del punto de impacto: centro = vertical,
// bordes = MAX_BOUNCE_ANGLE. La rapidez se mantiene en la del nivel.
// Devuelve true si hubo rebote.
function bounceOffPaddle(ball) {
  const { paddle } = state;
  const r = BALL.size / 2;

  if (ball.vy <= 0) return false;   // solo cuando baja
  if (ball.x + r < paddle.x || ball.x - r > paddle.x + PADDLE.w) return false;
  if (ball.y + r < PADDLE.y || ball.y - r > PADDLE.y + PADDLE.h) return false;

  const offset = (ball.x - (paddle.x + PADDLE.w / 2)) / (PADDLE.w / 2);
  const angle = Math.max(-1, Math.min(1, offset)) * MAX_BOUNCE_ANGLE;

  ball.vx = ballSpeed() * Math.sin(angle);
  ball.vy = -ballSpeed() * Math.cos(angle);
  ball.y = PADDLE.y - r;
  return true;
}

// Colisión AABB pelota-ladrillo, como mucho un ladrillo por frame. Rebota en el
// eje de menor penetración y saca la pelota del ladrillo por ese lado.
function hitBrick(ball) {
  const r = BALL.size / 2;

  for (const brick of state.bricks) {
    if (!brick.alive) continue;

    const overlapLeft = ball.x + r - brick.x;
    const overlapRight = brick.x + BRICK.w - (ball.x - r);
    const overlapTop = ball.y + r - brick.y;
    const overlapBottom = brick.y + BRICK.h - (ball.y - r);
    if (overlapLeft <= 0 || overlapRight <= 0 || overlapTop <= 0 || overlapBottom <= 0) continue;

    brick.alive = false;

    const penX = Math.min(overlapLeft, overlapRight);
    const penY = Math.min(overlapTop, overlapBottom);
    if (penX < penY) {
      if (overlapLeft < overlapRight) { ball.x -= overlapLeft; ball.vx = -Math.abs(ball.vx); }
      else { ball.x += overlapRight; ball.vx = Math.abs(ball.vx); }
    } else {
      if (overlapTop < overlapBottom) { ball.y -= overlapTop; ball.vy = -Math.abs(ball.vy); }
      else { ball.y += overlapBottom; ball.vy = Math.abs(ball.vy); }
    }
    return brick;
  }
  return null;
}

// Pelota extra: nace en el centro del ladrillo y sale hacia abajo con un ángulo
// al azar en ±EXTRA_BALL_MAX_ANGLE respecto a la vertical, a la rapidez del nivel.
function extraBall(brick) {
  const angle = (Math.random() * 2 - 1) * EXTRA_BALL_MAX_ANGLE;
  return {
    x: brick.x + BRICK.w / 2,
    y: brick.y + BRICK.h / 2,
    vx: ballSpeed() * Math.sin(angle),
    vy: ballSpeed() * Math.cos(angle),
  };
}

// Mueve todas las pelotas. Como mucho un sonido por frame entre todas:
// la rotura de ladrillo tiene prioridad sobre el rebote.
function updateBalls(dt) {
  const r = BALL.size / 2;
  let bounced = false;
  let brokeAny = false;
  const spawned = [];   // pelotas extra de ladrillos grises; se añaden tras recorrer todas

  for (const ball of state.balls) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Paredes laterales
    if (ball.x - r < 0) {
      ball.x = r;
      ball.vx = Math.abs(ball.vx);
      bounced = true;
    } else if (ball.x + r > WIDTH) {
      ball.x = WIDTH - r;
      ball.vx = -Math.abs(ball.vx);
      bounced = true;
    }

    // Techo (bajo el HUD)
    if (ball.y - r < HUD_HEIGHT) {
      ball.y = HUD_HEIGHT + r;
      ball.vy = Math.abs(ball.vy);
      bounced = true;
    }

    const broken = hitBrick(ball);
    if (broken) {
      brokeAny = true;
      state.score += broken.points;
      state.explosions.push({ x: broken.x, y: broken.y, color: broken.color, elapsed: 0 });
      if (!state.bricks.some((b) => b.alive)) {
        playSound('break');
        state.screen = 'clearing';  // pelotas ocultas y quietas hasta que acaben las explosiones
        return;
      }
      if (broken.color === 'gray' && state.balls.length + spawned.length < MAX_BALLS) {
        spawned.push(extraBall(broken));
      }
    }
    if (bounceOffPaddle(ball)) bounced = true;
  }

  state.balls.push(...spawned);

  if (brokeAny) playSound('break');
  else if (bounced) playSound('bounce');

  // Pelotas perdidas: salen por debajo del canvas. Solo se pierde vida con la última.
  state.balls = state.balls.filter((ball) => ball.y - r <= HEIGHT);
  if (state.balls.length === 0) {
    state.lives--;
    state.balls = [newBall()];
    state.screen = state.lives > 0 ? 'serve' : 'gameover';
  }
}

// Avanza las explosiones (dt en s, elapsed en ms) y elimina las terminadas.
function updateExplosions(dt) {
  for (const explosion of state.explosions) explosion.elapsed += dt * 1000;
  state.explosions = state.explosions.filter((e) => e.elapsed < EXPLOSION_TOTAL_MS);
}

function update(dt) {
  if (state.screen === 'clearing') {
    updateExplosions(dt);
    if (state.explosions.length === 0) {
      if (state.level < LEVELS.length - 1) startLevel(state.level + 1);
      else state.screen = 'win';
    }
    return;
  }
  if (!isInGame()) return;
  updateExplosions(dt);
  updatePaddle(dt);

  if (state.screen === 'playing') updateBalls(dt);
  if (state.screen === 'serve') stickBallToPaddle();
}

// ---------------------------------------------------------------------------
// Dibujo
// ---------------------------------------------------------------------------

function drawCenteredText(text, y, size, color) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, WIDTH / 2, y);
}

function drawHud() {
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`PUNTOS ${state.score}`, 16, HUD_HEIGHT / 2);
  ctx.textAlign = 'right';
  ctx.fillText(`VIDAS ${state.lives}`, WIDTH - 16, HUD_HEIGHT / 2);
  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${state.level + 1}`, WIDTH / 2, HUD_HEIGHT / 2);
  if (state.muted) ctx.fillText('SILENCIO', 600, HUD_HEIGHT / 2);

  ctx.fillStyle = '#333';
  ctx.fillRect(0, HUD_HEIGHT - 1, WIDTH, 1);
}

function drawGame(showBalls = true) {
  for (const brick of state.bricks) {
    if (brick.alive) drawSprite(ctx, `block_${brick.color}`, brick.x, brick.y, BRICK.w, BRICK.h);
  }
  for (const explosion of state.explosions) {
    const frame = Math.min(Math.floor(explosion.elapsed / EXPLOSION_FRAME_MS), 3);
    drawFrame(ctx, EXPLOSION_FRAMES[explosion.color][frame], explosion.x, explosion.y, BRICK.w, BRICK.h);
  }
  drawSprite(ctx, 'paddle', state.paddle.x, PADDLE.y, PADDLE.w, PADDLE.h);
  if (showBalls) {
    for (const ball of state.balls) {
      drawSprite(ctx, 'ball', ball.x - BALL.size / 2, ball.y - BALL.size / 2, BALL.size, BALL.size);
    }
  }
  drawHud();
}

// Capa semitransparente con título y subtítulo sobre el juego.
function drawOverlay(title, subtitle, color) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(0, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);
  drawCenteredText(title, HEIGHT / 2 - 30, 48, color);
  if (subtitle) drawCenteredText(subtitle, HEIGHT / 2 + 30, 20, '#aaa');
}

function render() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  switch (state.screen) {
    case 'loading':
      drawCenteredText('Cargando...', HEIGHT / 2, 28, '#fff');
      break;
    case 'error':
      drawCenteredText('Error al cargar los sprites', HEIGHT / 2 - 20, 28, '#f55');
      drawCenteredText('Sirve el juego por HTTP (python -m http.server)', HEIGHT / 2 + 20, 18, '#aaa');
      break;
    case 'start':
      drawCenteredText('ARKANOID', HEIGHT / 2 - 40, 48, '#fff');
      drawCenteredText('Pulsa espacio o haz clic para empezar', HEIGHT / 2 + 20, 20, '#aaa');
      break;
    case 'levelstart':
      drawGame();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(0, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);
      drawCenteredText(`NIVEL ${state.level + 1}`, HEIGHT / 2 - 50, 48, '#fff');
      drawCenteredText(LEVELS[state.level].name, HEIGHT / 2 + 5, 28, '#ff5');
      drawCenteredText('Pulsa espacio o haz clic para empezar', HEIGHT / 2 + 50, 20, '#aaa');
      break;
    case 'serve':
    case 'playing':
      drawGame();
      break;
    case 'paused':
      drawGame();
      drawOverlay('PAUSA', 'Pulsa P para continuar', '#fff');
      break;
    case 'clearing':
      drawGame(false);
      break;
    case 'gameover':
      drawGame();
      drawOverlay('GAME OVER', 'Pulsa espacio o haz clic para reiniciar', '#f55');
      break;
    case 'win':
      drawGame();
      drawOverlay('¡VICTORIA!', 'Pulsa espacio o haz clic para reiniciar', '#5f5');
      break;
  }
}

// ---------------------------------------------------------------------------
// Bucle principal
// ---------------------------------------------------------------------------

let lastTime = null;

function frame(now) {
  const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);
  lastTime = now;

  update(dt);
  render();

  requestAnimationFrame(frame);
}

loadAssets();
requestAnimationFrame(frame);
