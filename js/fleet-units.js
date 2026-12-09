/* ÓRION — seis funções da frota e dois comandos de escolta */
(function () {
  'use strict';

  var JV = window.JV;
  var Enemy = window.ORION_ENEMIES.Enemy;
  var types = {
    scout:   { hp: 9,  xp: 1, size: 40, radius: 9,  speed: 205, range: 0,   pace: 2.9, score: 18, hit: 4 },
    raider:  { hp: 24, xp: 2, size: 50, radius: 14, speed: 133, range: 280, pace: 1.8, score: 52, hit: 7 },
    lancer:  { hp: 34, xp: 3, size: 65, radius: 15, speed: 88,  range: 530, pace: 3.0, score: 82, hit: 7 },
    rammer:  { hp: 47, xp: 4, size: 65, radius: 19, speed: 111, range: 70,  pace: 2.8, score: 80, hit: 13 },
    support: { hp: 30, xp: 3, size: 60, radius: 15, speed: 91,  range: 320, pace: 2.6, score: 79, hit: 6 },
    carrier: { hp: 83, xp: 6, size: 83, radius: 26, speed: 62,  range: 420, pace: 4.2, score: 137, hit: 17 },
    warden:  { hp: 235,xp: 10,size: 114,radius: 34, speed: 71,  range: 355, pace: 2.7, score: 430, hit: 17 },
    hunter:  { hp: 185,xp: 10,size: 104,radius: 29, speed: 127, range: 160, pace: 2.5, score: 410, hit: 19 }
  };

  function FleetUnit(world, x, y, role, fleet) {
    var spec = types[role];
    var command = role === 'warden' || role === 'hunter';
    var escalation = Math.min(2.8, 1 + Math.max(0, world.wave - 1) * 0.032);
    Enemy.call(this, world, x, y, {
      hp: Math.round(spec.hp * fleet.toughness * escalation),
      radius: spec.radius, type: 'fleet-' + role, score: spec.score,
      color: fleet.light, contact: spec.hit, xp: spec.xp, elite: command, hideBar: role === 'scout',
      armorHp: command || role === 'carrier' ? Math.round(spec.hp * 0.22 * escalation) : 0
    });
    this.fleet = fleet;
    this.role = role;
    this.name = fleet.ships[role];
    this.spec = spec;
    this.miniBoss = command;
    this.cooldown = spec.pace * JV.rand(0.55, 1.12);
    this.telegraph = 0;
    this.chargeTime = 0;
    this.attackAngle = 0;
    this.strafe = Math.random() < 0.5 ? -1 : 1;
    this.reserve = role === 'carrier' ? 3 : 0;
  }
  FleetUnit.prototype = Object.create(Enemy.prototype);
  FleetUnit.prototype.constructor = FleetUnit;

  FleetUnit.prototype.steer = function (angle, distance, dt) {
    var range = this.spec.range;
    var closing = distance > range + 42 ? 1 : (distance < range - 52 ? -0.66 : 0);
    var flank = this.role === 'scout' ? Math.sin(this.t * 3) * 0.36 : 0.62 * this.strafe;
    var speed = this.spec.speed * this.fleet.speed;
    this.vx = JV.damp(this.vx, (Math.cos(angle) * closing - Math.sin(angle) * flank) * speed, 4.3, dt);
    this.vy = JV.damp(this.vy, (Math.sin(angle) * closing + Math.cos(angle) * flank) * speed, 4.3, dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle = JV.angleDamp(this.angle, angle, 7, dt);
  };

  FleetUnit.prototype.round = function (angle, speed, damage, type) {
    var lead = this.radius * 0.77;
    this.world.spawnBullet({
      x: this.x + Math.cos(angle) * lead, y: this.y + Math.sin(angle) * lead,
      angle: angle, speed: speed, team: 'enemy', type: type || 'fleet-orb',
      damage: damage, color: this.color, radius: type === 'hostile-rail' ? 4 : 4.2,
      life: type === 'hostile-rail' ? 1.1 : 3.8
    });
  };

  FleetUnit.prototype.volley = function (angle, wide) {
    var pattern = this.fleet.shot;
    var count = wide ? 9 : (pattern === 'orbit' ? 5 : (pattern === 'dart' ? 1 : 3));
    var spacing = pattern === 'orbit' ? 2 * Math.PI / count : (pattern === 'fork' ? 0.21 : 0.14);
    var speed = (pattern === 'dart' ? 500 : (pattern === 'fork' ? 330 : 255)) * this.fleet.speed;
    if (pattern === 'orbit' && !wide) angle += this.t * 0.55;
    if (wide && pattern === 'orbit') count = 12;
    for (var i = 0; i < count; i++) this.round(angle + (i - (count - 1) / 2) * spacing, speed,
      wide ? 7 : (pattern === 'dart' ? 8 : 4.5), pattern === 'dart' ? 'laser' : 'fleet-orb');
  };

  FleetUnit.prototype.repairEscort = function () {
    var nearest = null, range = 175 * 175;
    for (var i = 0; i < this.world.enemies.length; i++) {
      var ally = this.world.enemies[i];
      if (ally === this || ally.dead || ally.type === 'boss' || ally.hp >= ally.maxHp || ally.fleet !== this.fleet) continue;
      var distance = JV.dist2(this.x, this.y, ally.x, ally.y);
      if (distance < range) { range = distance; nearest = ally; }
    }
    if (!nearest) return;
    nearest.hp = Math.min(nearest.maxHp, nearest.hp + 13);
    this.world.fx.shocks.add(nearest.x, nearest.y, 32, this.color, 0.32, 1.5);
  };

  FleetUnit.prototype.deployEscort = function () {
    if (this.reserve <= 0 || this.world.enemySlots() < 2) return false;
    var bounds = this.world.bounds;
    this.reserve--;
    for (var side = -1; side <= 1; side += 2) {
      var angle = this.angle + side * Math.PI / 2;
      var x = JV.clamp(this.x + Math.cos(angle) * 32, bounds.x + 18, bounds.x + bounds.w - 18);
      var y = JV.clamp(this.y + Math.sin(angle) * 32, bounds.y + 18, bounds.y + bounds.h - 18);
      this.world.spawnPortal('fleet-scout', x, y, 0.5);
    }
    return true;
  };

  FleetUnit.prototype.act = function (angle, distance) {
    if (this.role === 'scout' || distance > 870) return;
    this.cooldown = this.spec.pace * this.fleet.cadence * JV.rand(0.9, 1.15);
    if (this.role === 'rammer' || this.role === 'hunter' || this.role === 'lancer') {
      this.attackAngle = angle;
      this.telegraph = this.role === 'lancer' ? 0.8 : 0.57;
    } else {
      if (this.role === 'support') this.repairEscort();
      if (this.role === 'carrier' && this.deployEscort()) return;
      this.volley(angle, this.miniBoss);
      this.strafe = -this.strafe;
    }
  };

  FleetUnit.prototype.update = function (dt) {
    this.updateBase(dt);
    var p = this.world.player;
    if (!p || p.dead) return;
    var decoy = this.world.decoy;
    if (decoy && decoy.until > this.world.time && !this.miniBoss &&
        JV.dist2(this.x, this.y, decoy.x, decoy.y) < 520 * 520) p = decoy;
    var distance = JV.dist(this.x, this.y, p.x, p.y);
    var angle = JV.angleTo(this.x, this.y, p.x, p.y);
    if (this.telegraph > 0) {
      this.telegraph = Math.max(0, this.telegraph - dt);
      this.angle = this.attackAngle;
      this.vx = this.vy = 0;
      if (!this.telegraph) {
        if (this.role === 'lancer') this.round(this.attackAngle, 1080, 12, 'hostile-rail');
        else {
          this.chargeTime = this.role === 'hunter' ? 0.4 : 0.32;
          if (this.miniBoss) this.volley(this.attackAngle, true);
        }
      }
      return;
    }
    if (this.chargeTime > 0) {
      this.chargeTime -= dt;
      this.vx = Math.cos(this.attackAngle) * 580 * this.fleet.speed;
      this.vy = Math.sin(this.attackAngle) * 580 * this.fleet.speed;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      return;
    }
    this.steer(angle, distance, dt);
    this.cooldown -= dt;
    if (this.cooldown <= 0) this.act(angle, distance);
  };

  FleetUnit.prototype.draw = function (ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    if (this.telegraph > 0) {
      ctx.strokeStyle = JV.hexToRgba(this.color, 0.62);
      ctx.setLineDash([7, 9]);
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(this.radius, 0);
      ctx.lineTo(this.role === 'lancer' ? 850 : 245, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    var size = this.spec.size;
    ctx.drawImage(JV.FleetArt.sprite(this.fleet, this.role), -size / 2, -size / 2, size, size);
    this.drawHit(ctx);
    ctx.restore();
    this.drawHpBar(ctx);
  };

  JV.FleetUnit = FleetUnit;
})();
