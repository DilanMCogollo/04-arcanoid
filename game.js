'use strict';

const WIDTH = 800, HEIGHT = 600;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

ctx.fillStyle = '#000';
ctx.fillRect(0, 0, WIDTH, HEIGHT);
