// Entry point: canvas sizing, the frame loop, menu/pause/restart keys and
// the screen-reader status line. Rules live in world.js, drawing in render.js.
import { W, H } from "./config.js";
import { World } from "./world.js";
import { Input } from "./input.js";
import { draw } from "./render.js";
import { applyShot } from "./shots.js";
import { unlockAudio } from "./audio.js";

const canvas = document.getElementById("game");
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const params = new URLSearchParams(location.search);
const world = new World(Number(params.get("seed") || 7));
const input = new Input(canvas);
const shot = params.get("shot");
if (shot) applyShot(world, shot);

let last = performance.now(), statusT = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (input.took("enter") || (world.phase === "end" && input.took("r"))) {
    unlockAudio(); world.startMatch();
  } else if (input.took("r") && world.phase === "play") { unlockAudio(); world.startMatch(); }
  if (input.took("p") && world.phase === "play") world.paused = !world.paused;
  for (const [key, idx] of [["1", 0], ["2", 1], ["3", 2]])
    if (input.took(key) && world.phase === "menu") world.lengthIdx = idx;
  if (input.mouse.clicked) unlockAudio();
  if (!shot) world.update(dt, input);
  draw(ctx, world, now / 1000);
  statusT -= dt;
  if (statusT <= 0) {
    statusT = 1;
    status.textContent = `Lapangan Senja. Senja FC ${world.score[0]}, Ombak United ${world.score[1]}, clock ${world.clockText()}, phase ${world.phase}.`;
  }
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
