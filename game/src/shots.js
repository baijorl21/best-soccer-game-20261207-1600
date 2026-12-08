// Deterministic screenshot scenes (?shot=start|play|goal|end&seed=7): real
// match states staged through the same World the player uses, so every
// screenshot is a genuine render of the game itself.
import { CX, CY, PITCH } from "./config.js";

export function applyShot(world, name) {
  if (name === "start") { world.phase = "menu"; return true; }
  if (name === "play") {
    world.phase = "play"; world.score = [1, 1];
    world.elapsed = world.duration * (63.4 / 90);            // clock reads 63:24
    const fw = world.players.find((p) => p.team === 0 && p.role === "FW");
    const mf = world.players.find((p) => p.team === 0 && p.num === 10);
    const df = world.players.find((p) => p.team === 1 && p.num === 4);
    const df2 = world.players.find((p) => p.team === 1 && p.num === 5);
    fw.x = PITCH.x + PITCH.w - 268; fw.y = CY - 46; fw.face = 1;
    mf.x = fw.x - 150; mf.y = CY + 128;
    df.x = fw.x + 66; df.y = CY - 88; df.face = -1;
    df2.x = fw.x + 96; df2.y = CY + 42; df2.face = -1;
    world.ball.owner = fw; world.ball.x = fw.x + 24; world.ball.y = fw.y;
    world.controlled = fw; world.charging = true; world.shotCharge = 0.72;
    fw.stamina = 0.64;
    return true;
  }
  if (name === "goal") {
    world.phase = "play"; world.score = [1, 1];
    world.elapsed = world.duration * (78.2 / 90);
    const fw = world.players.find((p) => p.team === 0 && p.role === "FW");
    fw.x = PITCH.x + PITCH.w - 150; fw.y = CY + 30;
    world.ball.owner = null;
    world.ball.x = PITCH.x + PITCH.w - 4; world.ball.y = CY - 18; world.ball.z = 26;
    world.onGoal(0);                                          // banner, confetti, crowd surge
    for (let i = 0; i < 26; i++) world.update(1 / 30, null);  // let confetti spread
    world.phase = "goal"; world.goalT = 99; world.bannerT = 99;
    return true;
  }
  if (name === "end") {
    world.phase = "end"; world.score = [2, 1]; world.elapsed = world.duration;
    world.ball.owner = null; world.ball.x = CX + 40; world.ball.y = CY + 60;
    return true;
  }
  return false;
}
