// Canvas rendering: dusk sky, crowd, marked pitch, both goals, kits,
// scoreboard + clock, stamina / shot-power bars and match banners.
import { W, H, PITCH, CX, CY, GOAL_HALF, TEAMS } from "./config.js";
import { clamp, makeRandom } from "./random.js";

const crowdRand = makeRandom(42);
const CROWD = Array.from({ length: 520 }, () => ({
  x: crowdRand() * W, row: crowdRand(), col: ["#f4d35e", "#ee964b", "#faf0ca", "#9ad1d4", "#f95738", "#e8e8e8"][Math.floor(crowdRand() * 6)],
  ph: crowdRand() * 6.28,
}));

export function draw(ctx, world, t) {
  drawBackdrop(ctx, world, t);
  drawPitch(ctx);
  drawGoals(ctx);
  drawTrail(ctx, world);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, world, t);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  drawHud(ctx, world);
  if (world.phase === "menu") drawMenu(ctx, world);
  if (world.phase === "end") drawEnd(ctx, world);
  if (world.paused && world.phase === "play") banner(ctx, "JEDA", "P untuk lanjut · R mulai ulang");
  else if (world.bannerT > 0 && world.phase !== "menu") banner(ctx, world.banner, world.phase === "goal" ? `SEN ${world.score[0]} — ${world.score[1]} OMB` : "");
}

function drawBackdrop(ctx, world, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#2b2a5e"); sky.addColorStop(0.35, "#7a3b69");
  sky.addColorStop(0.62, "#e76f51"); sky.addColorStop(1, "#17351f");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // setting sun + string lights over the kampung pitch
  const sun = ctx.createRadialGradient(CX, 96, 8, CX, 96, 150);
  sun.addColorStop(0, "rgba(255,214,140,.95)"); sun.addColorStop(1, "rgba(255,150,80,0)");
  ctx.fillStyle = sun; ctx.fillRect(CX - 170, -60, 340, 300);
  ctx.fillStyle = "#ffd98e"; ctx.beginPath(); ctx.arc(CX, 96, 30, 0, 7); ctx.fill();
  for (const y0 of [26, 52]) {
    ctx.strokeStyle = "rgba(20,16,40,.55)"; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= W; x += 32) ctx.lineTo(x, y0 + Math.sin((x / W) * Math.PI * 4) * 9);
    ctx.stroke();
    for (let x = 24; x < W; x += 64) {
      const y = y0 + Math.sin((x / W) * Math.PI * 4) * 9 + 7;
      ctx.fillStyle = (x / 64) % 2 ? "#ffd166" : "#ff8fa3";
      ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
    }
  }
  // crowd on both touchlines, bouncing harder after a goal
  const excitement = world.phase === "goal" ? 7 : 2.2;
  for (const c of CROWD) {
    const top = c.row < 0.55;
    const y = top ? 66 + c.row * 88 : H - 58 + (c.row - 0.55) * 96;
    const bounce = Math.abs(Math.sin(t * 3 + c.ph)) * excitement;
    ctx.fillStyle = c.col;
    ctx.beginPath(); ctx.arc(c.x, y - bounce, 5, 0, 7); ctx.fill();
    ctx.fillRect(c.x - 5, y + 4 - bounce, 10, 9);
  }
  ctx.fillStyle = "rgba(16,40,24,.92)"; ctx.fillRect(0, PITCH.y - 14, W, PITCH.h + 28);
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH, stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? "#2e8b47" : "#35a355";
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  ctx.strokeStyle = "rgba(255,255,255,.92)"; ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(CX, y); ctx.lineTo(CX, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, 74, 0, 7); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(CX, CY, 4, 0, 7); ctx.fill();
  for (const side of [0, 1]) {                       // boxes, spots and arcs, both ends
    const gx = side ? x + w : x, dir = side ? -1 : 1;
    ctx.strokeRect(side ? gx - 132 : gx, CY - 132, 132, 264);
    ctx.strokeRect(side ? gx - 54 : gx, CY - 66, 54, 132);
    ctx.beginPath(); ctx.arc(gx + dir * 96, CY, 4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(gx + dir * 96, CY, 58, dir > 0 ? -0.95 : Math.PI - 0.95, dir > 0 ? 0.95 : Math.PI + 0.95); ctx.stroke();
  }
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 7); ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const gx = side ? PITCH.x + PITCH.w : PITCH.x, dir = side ? 1 : -1, depth = 34;
    ctx.fillStyle = "rgba(240,248,255,.30)";
    ctx.fillRect(side ? gx : gx - depth, CY - GOAL_HALF, depth, GOAL_HALF * 2);
    ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(gx + dir * (depth / 5) * i, CY - GOAL_HALF);
      ctx.lineTo(gx + dir * (depth / 5) * i, CY + GOAL_HALF); ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      const yy = CY - GOAL_HALF + (GOAL_HALF * 2 / 7) * i;
      ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + dir * depth, yy); ctx.stroke();
    }
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(gx, CY - GOAL_HALF); ctx.lineTo(gx, CY + GOAL_HALF); ctx.stroke();
    ctx.fillStyle = "#fff";
    for (const yy of [CY - GOAL_HALF, CY + GOAL_HALF]) { ctx.beginPath(); ctx.arc(gx, yy, 5, 0, 7); ctx.fill(); }
  }
}

function drawTrail(ctx, world) {
  world.ball.trail.forEach((pt, i) => {
    ctx.fillStyle = `rgba(255,255,255,${(i / world.ball.trail.length) * 0.35})`;
    ctx.beginPath(); ctx.arc(pt.x, pt.y - pt.z * 0.55, 3 + i * 0.35, 0, 7); ctx.fill();
  });
}

function drawPlayer(ctx, p, world, t) {
  const kit = TEAMS[p.team], run = Math.hypot(p.vx, p.vy);
  const bob = run > 20 ? Math.sin(t * 14 + p.slot * 2 + p.team * 5) * 2.2 : 0;
  const diveX = p.dive > 0 ? p.face * p.dive * 16 : 0;
  ctx.fillStyle = "rgba(0,0,0,.30)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 15, 15, 5, 0, 0, 7); ctx.fill();
  if (p === world.controlled && world.phase === "play") {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 15, 20, 8, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.moveTo(p.x - 7, p.y - 34 + bob); ctx.lineTo(p.x + 7, p.y - 34 + bob);
    ctx.lineTo(p.x, p.y - 25 + bob); ctx.fill();
  }
  const x = p.x + diveX, y = p.y + bob - p.dive * 4;
  // legs, shorts, striped shirt, head — readable kits at screenshot size
  ctx.strokeStyle = kit.skin; ctx.lineWidth = 6; ctx.lineCap = "round";
  const stride = run > 20 ? Math.sin(t * 14 + p.slot * 2) * 9 : 4;
  ctx.beginPath(); ctx.moveTo(x - 4, y + 6); ctx.lineTo(x - 4 - stride * 0.5, y + 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 4, y + 6); ctx.lineTo(x + 4 + stride * 0.5, y + 16); ctx.stroke();
  ctx.fillStyle = kit.shorts; ctx.fillRect(x - 9, y + 1, 18, 9);
  ctx.fillStyle = p.role === "GK" ? "#ffd166" : kit.shirt;
  ctx.beginPath(); ctx.roundRect(x - 11, y - 15, 22, 18, 6); ctx.fill();
  ctx.fillStyle = kit.trim; ctx.fillRect(x - 11, y - 8, 22, 4);
  ctx.strokeStyle = kit.skin; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 11, y - 11); ctx.lineTo(x - 16, y - 1 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 11, y - 11); ctx.lineTo(x + 16, y - 1 - bob); ctx.stroke();
  ctx.fillStyle = kit.skin; ctx.beginPath(); ctx.arc(x, y - 21, 8, 0, 7); ctx.fill();
  ctx.fillStyle = "#241a12"; ctx.beginPath(); ctx.arc(x, y - 24, 8, Math.PI, 7); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
  ctx.fillText(String(p.num), x, y - 1);
}

function drawBall(ctx, world) {
  const b = world.ball, lift = b.z * 0.55;
  ctx.fillStyle = "rgba(0,0,0,.32)";
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 8, 10 - clamp(b.z / 26, 0, 4), 4, 0, 0, 7); ctx.fill();
  const r = 10 + clamp(b.z / 90, 0, 2.5);
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(b.x, b.y - lift, r, 0, 7); ctx.fill();
  ctx.strokeStyle = "#222"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#222";
  ctx.beginPath(); ctx.arc(b.x, b.y - lift, r * 0.34, 0, 7); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + world.elapsed * 2;
    ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * r * 0.72, b.y - lift + Math.sin(a) * r * 0.72, r * 0.20, 0, 7); ctx.fill();
  }
}

function drawConfetti(ctx, world) {
  for (const c of world.confetti) { ctx.fillStyle = c.col; ctx.fillRect(c.x, c.y, c.r, c.r * 0.6); }
}

function drawHud(ctx, world) {
  // scoreboard + clock, top centre, readable when the sheet is shrunk
  ctx.fillStyle = "rgba(12,14,34,.88)";
  ctx.beginPath(); ctx.roundRect(CX - 268, 12, 536, 52, 14); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "center"; ctx.fillStyle = "#fff";
  ctx.font = "bold 25px system-ui";
  ctx.fillText(`SENJA FC  ${world.score[0]} — ${world.score[1]}  OMBAK UTD`, CX, 40);
  ctx.font = "bold 17px system-ui"; ctx.fillStyle = "#ffd166";
  ctx.fillText(world.phase === "end" ? "FULL TIME" : `⏱ ${world.clockText()}`, CX, 60);
  for (const [i, kit] of TEAMS.entries()) {
    ctx.fillStyle = kit.shirt;
    ctx.beginPath(); ctx.roundRect(CX - 258 + i * 486, 22, 30, 32, 6); ctx.fill();
    ctx.fillStyle = kit.trim; ctx.fillRect(CX - 258 + i * 486, 34, 30, 6);
  }
  // stamina + shot power, bottom left, on a dark strip clear of the crowd
  ctx.fillStyle = "rgba(10,12,28,.88)"; ctx.fillRect(0, H - 34, W, 34);
  const p = world.controlled;
  bar(ctx, 26, H - 26, 190, 15, p.stamina, "#7be495", "STAMINA");
  if (world.charging || world.shotCharge > 0)
    bar(ctx, 230, H - 26, 190, 15, world.shotCharge, world.shotCharge > 0.8 ? "#ff5252" : "#ffd166", "SHOT POWER");
  ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.font = "600 15px system-ui"; ctx.textAlign = "center";
  ctx.fillText("WASD move · Shift sprint · X / click pass · hold Space shoot · E tackle · Q switch · P pause", CX + 90, H - 13);
  ctx.textAlign = "right"; ctx.font = "600 14px system-ui"; ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillText(`match ${world.duration}s (1/2/3)`, W - 24, H - 13);
}

function bar(ctx, x, y, w, h, frac, col, label) {
  ctx.fillStyle = "rgba(10,12,28,.82)"; ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, 5); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "left";
  ctx.fillText(label, x + 8, y + h - 4);
}

function banner(ctx, title, sub) {
  ctx.fillStyle = "rgba(10,12,34,.72)"; ctx.fillRect(0, CY - 78, W, 156);
  ctx.textAlign = "center"; ctx.fillStyle = "#ffd166";
  ctx.font = "900 64px system-ui"; ctx.fillText(title, CX, CY + 8);
  if (sub) { ctx.fillStyle = "#fff"; ctx.font = "bold 26px system-ui"; ctx.fillText(sub, CX, CY + 48); }
}

function drawMenu(ctx, world) {
  ctx.fillStyle = "rgba(12,10,36,.55)"; ctx.fillRect(0, 150, W, 330);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166"; ctx.font = "900 76px system-ui";
  ctx.fillText("LAPANGAN SENJA", CX, 246);
  ctx.fillStyle = "#fff"; ctx.font = "600 25px system-ui";
  ctx.fillText("7v7 soccer at dusk — Senja FC vs Ombak United", CX, 292);
  ctx.font = "500 21px system-ui"; ctx.fillStyle = "#ffe9c9";
  ctx.fillText("Pass into space, press together, charge a rising shot, mind your stamina.", CX, 332);
  ctx.fillStyle = "#7be495"; ctx.font = "bold 30px system-ui";
  ctx.fillText("▶  Press ENTER to kick off", CX, 396);
  ctx.fillStyle = "#fff"; ctx.font = "500 18px system-ui";
  ctx.fillText(`Match length: ${world.duration} seconds = 90 minutes  ·  keys 1 / 2 / 3 to change`, CX, 434);
}

function drawEnd(ctx, world) {
  ctx.fillStyle = "rgba(12,10,36,.68)"; ctx.fillRect(0, 170, W, 300);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166"; ctx.font = "900 58px system-ui";
  ctx.fillText("FULL TIME", CX, 252);
  ctx.fillStyle = "#fff"; ctx.font = "bold 44px system-ui";
  ctx.fillText(`SENJA FC  ${world.score[0]} — ${world.score[1]}  OMBAK UTD`, CX, 316);
  ctx.fillStyle = "#7be495"; ctx.font = "bold 32px system-ui";
  ctx.fillText(world.resultText(), CX, 372);
  ctx.fillStyle = "#fff"; ctx.font = "500 21px system-ui";
  ctx.fillText("Press ENTER or R for a rematch", CX, 422);
}
