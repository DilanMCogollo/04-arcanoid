'use strict';

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

const WIDTH = 800, HEIGHT = 600;
const SPRITESHEET_URL = 'assets/spritesheet-breakout.png';
const MAX_DT = 0.05;              // s; evita saltos tras pausas o pestañas en segundo plano
const HUD_HEIGHT = 40;            // franja superior para puntuación y vidas
const PADDLE = { w: 120, h: 14, y: 560, speed: 480 };   // speed en px/s (teclado)
const BALL = { size: 12, speed: 360 };                  // px/s, constante
const LAUNCH_ANGLE = Math.PI / 6;                       // 30° respecto a la vertical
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
const EXPLOSION_FRAME_MS = EXPLOSION_DURATION;      // 150 ms por frame (del helper)
const EXPLOSION_TOTAL_MS = EXPLOSION_FRAME_MS * 4;  // 600 ms
const SOUND_VOLUME = 0.5;
const SOUND_URLS = {
  bounce: 'assets/sounds/ball-bounce.mp3',
  break:  'assets/sounds/break-sound.mp3',
};

function createBricks() {
  const bricks = [];
  ROWS.forEach((row, r) => {
    for (let c = 0; c < BRICK.cols; c++) {
      bricks.push({
        x: BRICK.left + c * (BRICK.w + BRICK.gap),
        y: BRICK.top + r * (BRICK.h + BRICK.gap),
        color: row.color,
        points: row.points,
        alive: true,
      });
    }
  });
  return bricks;
}

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------

const state = {
  screen: 'loading',  // 'loading' | 'error' | 'start' | 'serve' | 'playing' | 'paused' | 'clearing' | 'gameover' | 'win'
  score: 0,
  lives: LIVES,
  paddle: { x: (WIDTH - PADDLE.w) / 2 },   // borde izquierdo; y fija en PADDLE.y
  ball: { x: 0, y: 0, vx: 0, vy: 0 },      // centro de la pelota; velocidad en px/s
  bricks: createBricks(),                  // { x, y, color, points, alive }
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
  if (state.screen === 'start') state.screen = 'serve';
  else if (state.screen === 'serve') launchBall();
  else if (state.screen === 'gameover' || state.screen === 'win') resetGame();
}

// Nueva partida: 0 puntos, vidas completas, rejilla completa y pelota en la paleta.
function resetGame() {
  state.score = 0;
  state.lives = LIVES;
  state.bricks = createBricks();
  state.explosions = [];
  state.paddle.x = (WIDTH - PADDLE.w) / 2;
  state.screen = 'serve';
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

// En 'serve' la pelota va pegada al centro de la paleta, apoyada encima.
function stickBallToPaddle() {
  const { ball, paddle } = state;
  ball.x = paddle.x + PADDLE.w / 2;
  ball.y = PADDLE.y - BALL.size / 2;
  ball.vx = 0;
  ball.vy = 0;
}

// Sale hacia arriba con LAUNCH_ANGLE, hacia la izquierda o la derecha al azar.
function launchBall() {
  const side = Math.random() < 0.5 ? -1 : 1;
  state.ball.vx = side * BALL.speed * Math.sin(LAUNCH_ANGLE);
  state.ball.vy = -BALL.speed * Math.cos(LAUNCH_ANGLE);
  state.screen = 'playing';
}

// El ángulo de salida depende del punto de impacto: centro = vertical,
// bordes = MAX_BOUNCE_ANGLE. La rapidez se mantiene en BALL.speed.
// Devuelve true si hubo rebote.
function bounceOffPaddle() {
  const { ball, paddle } = state;
  const r = BALL.size / 2;

  if (ball.vy <= 0) return false;   // solo cuando baja
  if (ball.x + r < paddle.x || ball.x - r > paddle.x + PADDLE.w) return false;
  if (ball.y + r < PADDLE.y || ball.y - r > PADDLE.y + PADDLE.h) return false;

  const offset = (ball.x - (paddle.x + PADDLE.w / 2)) / (PADDLE.w / 2);
  const angle = Math.max(-1, Math.min(1, offset)) * MAX_BOUNCE_ANGLE;

  ball.vx = BALL.speed * Math.sin(angle);
  ball.vy = -BALL.speed * Math.cos(angle);
  ball.y = PADDLE.y - r;
  return true;
}

// Colisión AABB pelota-ladrillo, como mucho un ladrillo por frame. Rebota en el
// eje de menor penetración y saca la pelota del ladrillo por ese lado.
function hitBrick() {
  const { ball } = state;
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

function updateBall(dt) {
  const { ball } = state;
  const r = BALL.size / 2;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Como mucho un sonido por frame: la rotura de ladrillo tiene prioridad sobre el rebote.
  let bounced = false;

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

  const broken = hitBrick();
  if (broken) {
    playSound('break');
    state.score += broken.points;
    state.explosions.push({ x: broken.x, y: broken.y, color: broken.color, elapsed: 0 });
    if (!state.bricks.some((b) => b.alive)) {
      state.screen = 'clearing';  // pelota oculta y quieta hasta que acaben las explosiones
      return;
    }
  }
  if (bounceOffPaddle()) bounced = true;
  if (bounced && !broken) playSound('bounce');

  // Pelota perdida: sale por debajo del canvas
  if (ball.y - r > HEIGHT) {
    state.lives--;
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
    if (state.explosions.length === 0) state.screen = 'win';
    return;
  }
  if (!isInGame()) return;
  updateExplosions(dt);
  updatePaddle(dt);

  if (state.screen === 'playing') updateBall(dt);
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
  if (state.muted) {
    ctx.textAlign = 'center';
    ctx.fillText('SILENCIO', WIDTH / 2, HUD_HEIGHT / 2);
  }

  ctx.fillStyle = '#333';
  ctx.fillRect(0, HUD_HEIGHT - 1, WIDTH, 1);
}

function drawGame(showBall = true) {
  for (const brick of state.bricks) {
    if (brick.alive) drawSprite(ctx, `block_${brick.color}`, brick.x, brick.y, BRICK.w, BRICK.h);
  }
  for (const explosion of state.explosions) {
    const frame = Math.min(Math.floor(explosion.elapsed / EXPLOSION_FRAME_MS), 3);
    drawFrame(ctx, EXPLOSION_FRAMES[explosion.color][frame], explosion.x, explosion.y, BRICK.w, BRICK.h);
  }
  drawSprite(ctx, 'paddle', state.paddle.x, PADDLE.y, PADDLE.w, PADDLE.h);
  if (showBall) {
    drawSprite(ctx, 'ball', state.ball.x - BALL.size / 2, state.ball.y - BALL.size / 2, BALL.size, BALL.size);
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
