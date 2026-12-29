import { Game } from './game.js';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;

  const game = new Game(canvas);
  const bind = (id, handler) => {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing game control: #${id}`);
    element.addEventListener('click', handler);
  };

  bind('btn-start', () => game.startGame());
  bind('btn-instructions', () => game.showInstructions());
  bind('btn-start-instructions', () => game.startGame());
  bind('btn-back-menu', () => game.returnToStartMenu());
  bind('btn-pause', () => {
    if (game.state === 'playing') game.pauseGame();
    else game.resumeGame();
  });
  bind('btn-resume', () => game.resumeGame());
  bind('btn-restart-pause', () => game.startGame());
  bind('btn-pause-menu', () => game.returnToMenu());
  bind('btn-level-continue', () => game.continueAfterLevel());
  bind('btn-level-restart', () => game.startGame());
  bind('btn-level-menu', () => game.returnToMenu());
  bind('btn-restart', () => game.startGame());
  bind('btn-gameover-menu', () => game.returnToMenu());
  bind('btn-victory-restart', () => game.startGame());
  bind('btn-victory-menu', () => game.returnToMenu());
  bind('btn-mute', () => game.toggleMute());
  bind('btn-touch-pulse', () => game.input.queuePulse());

  game.startLoop();
  window.__ISOTOPE_GAME__ = game;
});
