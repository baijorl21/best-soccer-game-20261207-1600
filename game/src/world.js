// Match simulation: players, ball physics, passing, shooting, pressing AI,
// goalkeepers, stamina, goals, kickoffs and the match clock.
import { PITCH, CX, CY, GOAL_HALF, TEAMS, FORMATION, TUNING, MATCH_LENGTHS } from "./config.js";
import { clamp, dist, makeRandom } from "./random.js";
import { sfx } from "./audio.js";

export class World {
  constructor(seed = 7) {
    this.rand = makeRandom(seed);
    this.lengthIdx = 1;               // 120 real seconds = a 90-minute match
    this.resetMatch();
    this.phase = "menu";              // menu | play | goal | end
    this.paused = false;
  }
  get duration() { return MATCH_LENGTHS[this.lengthIdx]; }
  clockText() {
    const mins = Math.min(90, (this.elapsed / this.duration) * 90);
    const m = Math.floor(mins), s = Math.floor((mins - m) * 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  homeSpot(team, slot) {
    const f = FORMATION[slot], dir = TEAMS[team].dir;
    const fx = dir > 0 ? f.fx : 1 - f.fx;
    return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.fy * PITCH.h };
  }
  resetMatch() {
    this.score = [0, 0]; this.elapsed = 0; this.banner = ""; this.bannerT = 0;
    this.confetti = []; this.shotCharge = 0; this.charging = false;
    this.players = [];
    for (let team = 0; team < 2; team++)
      FORMATION.forEach((f, slot) => {
        const home = this.homeSpot(team, slot);
        this.players.push({ team, slot, role: f.role, num: f.num, x: home.x, y: home.y,
          vx: 0, vy: 0, home, face: TEAMS[team].dir, stamina: 1, aiT: this.rand() * 0.4,
          tx: home.x, ty: home.y, dive: 0, kickCd: 0 });
      });
    this.ball = { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0, trail: [] };
    this.controlled = this.players.find((p) => p.team === 0 && p.role === "FW");
    this.kickoff(0);
  }
  kickoff(team) {
    for (const p of this.players) { const h = this.homeSpot(p.team, p.slot); p.x = h.x; p.y = h.y; p.vx = p.vy = 0; }
    const fw = this.players.find((p) => p.team === team && p.role === "FW");
    fw.x = CX - TEAMS[team].dir * 26; fw.y = CY;
    Object.assign(this.ball, { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: fw, lastTouch: team, trail: [] });
    if (team === 0) this.controlled = fw;
    this.shotCharge = 0; this.charging = false;
  }
  startMatch() { this.resetMatch(); this.phase = "play"; this.paused = false; sfx.whistle(); }
  goalX(team) { return team === 0 ? PITCH.x + PITCH.w : PITCH.x; }        // goal a team attacks
  ownGoalX(team) { return team === 0 ? PITCH.x : PITCH.x + PITCH.w; }

  // ---- actions -----------------------------------------------------------
  pass(p, aim = null) {
    const mates = this.players.filter((q) => q.team === p.team && q !== p && q.role !== "GK");
    let best = null, bestScore = -1e9;
    for (const q of mates) {
      const d = dist(p, q); if (d < 40) continue;
      let s = -d * 0.6 + (q.x - p.x) * TEAMS[p.team].dir * 0.9;         // favour forward options
      if (aim) s -= Math.hypot(q.x - aim.x, q.y - aim.y) * 1.6;          // mouse picks the receiver
      if (s > bestScore) { bestScore = s; best = q; }
    }
    if (!best) return;
    const lead = 0.35, tx = best.x + best.vx * lead, ty = best.y + best.vy * lead;
    const d = Math.hypot(tx - p.x, ty - p.y) || 1, sp = clamp(d * 2.4, 300, TUNING.passSpeed);
    this.ball.owner = null; this.ball.lastTouch = p.team; this.ball.passTo = best;
    this.ball.vx = ((tx - p.x) / d) * sp; this.ball.vy = ((ty - p.y) / d) * sp;
    this.ball.z = 0; this.ball.vz = 0; p.kickCd = 0.35;
    if (p.team === 0) this.controlled = best;
    sfx.pass();
  }
  shoot(p, power) {
    const gx = this.goalX(p.team), gy = CY + (this.rand() * 2 - 1) * GOAL_HALF * 0.82;
    const d = Math.hypot(gx - p.x, gy - p.y) || 1, sp = TUNING.shotSpeed * (0.55 + power * 0.75);
    this.ball.owner = null; this.ball.lastTouch = p.team; this.ball.passTo = null;
    this.ball.vx = ((gx - p.x) / d) * sp; this.ball.vy = ((gy - p.y) / d) * sp;
    this.ball.vz = 90 + power * 260; p.kickCd = 0.5;               // a shot that rises
    sfx.kick(power);
  }
  tackle(p) {
    const owner = this.ball.owner;
    if (!owner || owner.team === p.team) return;
    if (dist(p, owner) < TUNING.tackleRange + 14) {
      sfx.tackle();
      if (this.rand() < 0.72) {                                     // win it clean
        this.ball.owner = p; this.ball.lastTouch = p.team;
        if (p.team === 0) this.controlled = p;
      } else {                                                      // poke it loose
        this.ball.owner = null; this.ball.passTo = null;
        this.ball.vx = TEAMS[p.team].dir * 260; this.ball.vy = (this.rand() * 2 - 1) * 220;
        owner.kickCd = 0.4;
      }
      p.stamina = clamp(p.stamina - 0.05, 0, 1);
    }
  }
  switchPlayer() {
    const cands = this.players.filter((p) => p.team === 0 && p.role !== "GK")
      .sort((a, b) => dist(a, this.ball) - dist(b, this.ball));
    const next = cands.find((p) => p !== this.controlled) || cands[0];
    if (next) this.controlled = next;
  }

  // ---- per-frame update ----------------------------------------------------
  update(dt, input) {
    if (this.bannerT > 0) this.bannerT -= dt;
    for (const c of this.confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; c.life -= dt; }
    this.confetti = this.confetti.filter((c) => c.life > 0);
    if (this.phase === "goal") {
      this.goalT -= dt;
      if (this.goalT <= 0) { this.kickoff(this.conceded); this.phase = "play"; sfx.whistle(); }
      return;
    }
    if (this.phase !== "play" || this.paused) return;
    this.elapsed += dt;
    if (this.elapsed >= this.duration) {
      this.phase = "end"; this.ball.owner = null; sfx.whistle(true);
      return;
    }
    this.updateHuman(dt, input);
    for (const p of this.players) if (p !== this.controlled) this.updateAI(p, dt);
    this.updateBall(dt);
    for (const p of this.players) {
      p.kickCd = Math.max(0, p.kickCd - dt); p.dive = Math.max(0, p.dive - dt * 2.2);
      if (p !== this.controlled) p.stamina = clamp(p.stamina + TUNING.staminaRegen * dt * 0.5, 0, 1);
    }
  }
  moveToward(p, tx, ty, speed, dt) {
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
    const sp = Math.min(speed, d / Math.max(dt, 0.001));
    p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (Math.abs(dx) > 2) p.face = Math.sign(dx);
  }
  updateHuman(dt, input) {
    const p = this.controlled, ax = input.axis();
    const sprint = input.held("shift") && p.stamina > 0.03 && (ax.x || ax.y);
    const speed = sprint ? TUNING.sprintSpeed : TUNING.playerSpeed;
    p.stamina = clamp(p.stamina + (sprint ? -TUNING.staminaDrain : TUNING.staminaRegen) * dt, 0, 1);
    p.vx = ax.x * speed; p.vy = ax.y * speed;
    p.x = clamp(p.x + p.vx * dt, PITCH.x - 6, PITCH.x + PITCH.w + 6);
    p.y = clamp(p.y + p.vy * dt, PITCH.y - 6, PITCH.y + PITCH.h + 6);
    if (ax.x) p.face = Math.sign(ax.x);
    if (this.ball.owner === p) {
      if (input.took("x", "j") || input.mouse.clicked) this.pass(p, input.mouse.clicked ? input.mouse : null);
      else if (input.held(" ", "k")) { this.charging = true; this.shotCharge = clamp(this.shotCharge + dt * 1.5, 0, 1); }
      else if (this.charging) { this.shoot(p, 0.25 + this.shotCharge * 0.75); this.charging = false; this.shotCharge = 0; }
    } else {
      this.charging = false; this.shotCharge = 0;
      if (input.took("e", "x", "j") || input.mouse.clicked) this.tackle(p);
      if (input.took("q", "tab")) this.switchPlayer();
    }
    if (input.took("q", "tab") && this.ball.owner !== p) this.switchPlayer();
  }
  updateAI(p, dt) {
    const ball = this.ball, owner = ball.owner, mine = owner && owner.team === p.team;
    const dir = TEAMS[p.team].dir;
    if (p.role === "GK") {                                          // keeper tracks the ball line
      const gx = this.ownGoalX(p.team) + dir * 34;
      const ty = clamp(CY + (ball.y - CY) * 0.55, CY - GOAL_HALF, CY + GOAL_HALF);
      const rush = !owner && Math.abs(ball.x - gx) < 150 && Math.abs(ball.y - CY) < 130;
      this.moveToward(p, rush ? ball.x : gx, rush ? ball.y : ty, TUNING.keeperSpeed, dt);
      if (owner === p) { p.aiT -= dt; if (p.aiT <= 0) { this.pass(p); p.aiT = 0.8; } }
      return;
    }
    if (owner === p) {                                              // dribble, pass or shoot (opponents)
      const gx = this.goalX(p.team), dGoal = Math.abs(gx - p.x);
      const presser = this.players.some((q) => q.team !== p.team && dist(q, p) < 74);
      p.aiT -= dt;
      if (dGoal < 300 && Math.abs(p.y - CY) < 190 && this.rand() < dt * 1.6) this.shoot(p, 0.45 + this.rand() * 0.5);
      else if ((presser && this.rand() < dt * 2.4) || p.aiT <= 0) { this.pass(p); p.aiT = 1.6 + this.rand() * 1.6; }
      else this.moveToward(p, gx, CY + Math.sin(this.elapsed * 1.7 + p.slot) * 120, TUNING.aiSpeed * 0.92, dt);
      return;
    }
    // Off the ball: shift the formation with play; nearest two press, one covers.
    const shift = (ball.x - CX) * 0.34;
    let tx = clamp(p.home.x + shift, PITCH.x + 16, PITCH.x + PITCH.w - 16);
    let ty = p.home.y + (ball.y - CY) * 0.22;
    const mates = this.players.filter((q) => q.team === p.team && q.role !== "GK")
      .sort((a, b) => dist(a, ball) - dist(b, ball));
    const rank = mates.indexOf(p);
    if (!mine && rank === 0) { tx = ball.x; ty = ball.y; }                       // first presser
    else if (!mine && rank === 1) { tx = (ball.x + this.ownGoalX(p.team)) / 2; ty = (ball.y + CY) / 2; } // cover
    else if (!owner && rank === 0) { tx = ball.x; ty = ball.y; }                 // chase a loose ball
    else if (mine && p.role === "FW") { tx = clamp(ball.x + dir * 190, PITCH.x + 30, PITCH.x + PITCH.w - 30); ty = CY + (p.slot - 3) * 40; }
    const speed = (!mine && rank <= 1) || (!owner && rank === 0) ? TUNING.aiSpeed * 1.08 : TUNING.aiSpeed * 0.82;
    this.moveToward(p, tx, ty, speed, dt);
    if (!mine && owner && dist(p, owner) < TUNING.stealRange && this.rand() < dt * 1.1) this.tackle(p);
  }
  updateBall(dt) {
    const b = this.ball;
    b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 14) b.trail.shift();
    if (b.owner) {
      const o = b.owner, sp = Math.hypot(o.vx, o.vy);
      const gap = TUNING.dribbleGap + sp * 0.045;
      const ang = sp > 12 ? Math.atan2(o.vy, o.vx) : (o.face > 0 ? 0 : Math.PI);
      b.x = o.x + Math.cos(ang) * gap; b.y = o.y + Math.sin(ang) * gap;
      b.vx = o.vx; b.vy = o.vy; b.z = 0;
      return;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    const keep = Math.pow(TUNING.ballFriction, dt); b.vx *= keep; b.vy *= keep;
    b.vz -= 620 * dt; b.z = Math.max(0, b.z + b.vz * dt); if (b.z === 0) b.vz = 0;
    // Goals first: crossing a goal line inside the mouth scores.
    for (let team = 0; team < 2; team++) {
      const gx = this.goalX(team), crossed = team === 0 ? b.x >= gx + 8 : b.x <= gx - 8;
      if (crossed && Math.abs(b.y - CY) < GOAL_HALF) return this.onGoal(team);
    }
    // Keeper saves: a fast ball near a keeper is caught or parried away.
    for (const gk of this.players.filter((p) => p.role === "GK")) {
      const sp = Math.hypot(b.vx, b.vy);
      if (dist(gk, b) < 30 && b.z < 46 && gk.kickCd <= 0) {
        gk.dive = 1;
        if (sp < 430) { b.owner = gk; b.vx = b.vy = 0; gk.aiT = 0.7; this.banner = "DITANGKAP KIPER!"; }
        else {
          b.vx = TEAMS[gk.team].dir * (240 + this.rand() * 160);
          b.vy = (b.y < CY ? -1 : 1) * (200 + this.rand() * 180); b.vz = 120;
          this.banner = "TEPISAN KIPER!";
        }
        this.bannerT = 1.4; sfx.save(); return;
      }
    }
    // Pickups: the intended receiver, or anyone reaching a slow loose ball.
    const speed = Math.hypot(b.vx, b.vy);
    for (const p of this.players) {
      if (p.kickCd > 0 || b.z > 30) continue;
      const range = p === b.passTo ? 30 : TUNING.pickupRange;
      if (dist(p, b) < range && (speed < 520 || p === b.passTo)) {
        b.owner = p; b.passTo = null; b.lastTouch = p.team; b.vx = b.vy = 0;
        if (p.team === 0 && p.role !== "GK") this.controlled = p;
        if (p.role === "GK") p.aiT = 0.7;
        return;
      }
    }
    // Out of bounds: throw-in / goal kick / corner, simplified to a restart
    // with the other team so play never stalls.
    const outX = b.x < PITCH.x - 14 || b.x > PITCH.x + PITCH.w + 14;
    const outY = b.y < PITCH.y - 14 || b.y > PITCH.y + PITCH.h + 14;
    if (outX || outY) {
      const team = 1 - b.lastTouch;
      const taker = this.players.filter((p) => p.team === team && p.role !== "GK")
        .sort((a, c) => dist(a, b) - dist(c, b))[0];
      taker.x = clamp(b.x, PITCH.x + 24, PITCH.x + PITCH.w - 24);
      taker.y = clamp(b.y, PITCH.y + 24, PITCH.y + PITCH.h - 24);
      Object.assign(b, { x: taker.x, y: taker.y, vx: 0, vy: 0, z: 0, vz: 0, owner: taker, passTo: null });
      if (team === 0) this.controlled = taker;
      this.banner = outY ? "LEMPARAN KE DALAM" : "TENDANGAN GAWANG / SUDUT";
      this.bannerT = 1.2; sfx.whistle();
    }
  }
  onGoal(team) {
    this.score[team]++; this.conceded = 1 - team; this.phase = "goal"; this.goalT = 2.6;
    this.banner = team === 0 ? "GOL! SENJA FC!" : "GOL! OMBAK UTD!";
    this.bannerT = 2.6; sfx.goal(); sfx.whistle();
    const cols = ["#e8442e", "#ffd166", "#0e7c86", "#fff3e0", "#ff8fa3"];
    for (let i = 0; i < 130; i++)
      this.confetti.push({ x: this.goalX(team), y: CY, vx: (this.rand() * 2 - 1) * 340,
        vy: -120 - this.rand() * 320, life: 1.6 + this.rand(), col: cols[i % cols.length], r: 3 + this.rand() * 4 });
  }
  resultText() {
    if (this.score[0] > this.score[1]) return "SENJA FC MENANG!";
    if (this.score[1] > this.score[0]) return "OMBAK UTD MENANG";
    return "SERI — ADU PENALTI DI WARUNG KOPI";
  }
}
