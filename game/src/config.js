// Lapangan Senja — pitch geometry, kits and match tuning in one place.
export const W = 1280, H = 720;
export const PITCH = { x: 110, y: 124, w: 1060, h: 492 };
export const CX = PITCH.x + PITCH.w / 2, CY = PITCH.y + PITCH.h / 2;
export const GOAL_HALF = 58;              // goal mouth half-height in pixels
export const MATCH_LENGTHS = [60, 120, 180]; // real seconds, shown as 90 minutes

export const TEAMS = [
  { id: 0, name: "SENJA FC", short: "SEN", shirt: "#e8442e", trim: "#fff3e0", shorts: "#7a1f14", skin: "#c98a5a", dir: 1 },
  { id: 1, name: "OMBAK UTD", short: "OMB", shirt: "#0e7c86", trim: "#d9f6f2", shorts: "#083b4c", skin: "#8a5a3b", dir: -1 },
];

// 7v7 formation as fractions of the pitch from a team's own goal (x) and
// across it (y): keeper, two defenders, three midfielders, one striker.
export const FORMATION = [
  { role: "GK", fx: 0.035, fy: 0.50, num: 1 },
  { role: "DF", fx: 0.20, fy: 0.28, num: 4 },
  { role: "DF", fx: 0.20, fy: 0.72, num: 5 },
  { role: "MF", fx: 0.40, fy: 0.18, num: 7 },
  { role: "MF", fx: 0.38, fy: 0.50, num: 8 },
  { role: "MF", fx: 0.40, fy: 0.82, num: 10 },
  { role: "FW", fx: 0.47, fy: 0.50, num: 9 },
];

export const TUNING = {
  playerSpeed: 218, sprintSpeed: 312, aiSpeed: 196, keeperSpeed: 250,
  ballFriction: 0.55,          // velocity kept per second while rolling
  passSpeed: 560, shotSpeed: 760, dribbleGap: 20,
  tackleRange: 34, stealRange: 26, pickupRange: 20,
  staminaDrain: 0.30, staminaRegen: 0.16,
};
