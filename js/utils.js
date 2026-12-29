export const TWO_PI = Math.PI * 2;

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function randRange(min, max) {
  return min + Math.random() * (max - min);
}

export function randInt(min, max) {
  return Math.floor(randRange(min, max + 1));
}

export function normalizeAngle(angle) {
  let a = angle % TWO_PI;
  if (a > Math.PI) a -= TWO_PI;
  if (a < -Math.PI) a += TWO_PI;
  return a;
}

export function angleDiff(from, to) {
  return normalizeAngle(to - from);
}

export function lerpAngle(from, to, t) {
  return normalizeAngle(from + angleDiff(from, to) * clamp(t, 0, 1));
}

export function distSq(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function loadHighScore(storageKey) {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(storageKey);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Number.isFinite(parsed?.highScore) ? parsed.highScore : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(storageKey, highScore) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(storageKey, JSON.stringify({ highScore }));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
