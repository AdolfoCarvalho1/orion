/* ÓRION — drones aliados de combate, escudo e reparo */
(function () {
  'use strict';

  var JV = window.JV;

  var COLORS = {
    combat: '#4fe3ff',
    shield: '#79c8ff',
    repair: '#6dffb0',
    laser: '#c79bff',
    missile: '#ffb454',
    collector: '#9a7bff'
  };

  function AllyDrone(world, player, kind, index) {
    this.world = world;
    this.player = player;
    this.kind = kind || 'combat';
    this.index = index || 0;
    this.level = 1;
    this.maxLevel = 6;
    this.xp = 0;
    this.charge = 100;
    this.flight = 'escort';
    this.ring = Math.floor(this.index / 5);
    this.dist = 77 + this.ring * 33;
    this.special = JV.DroneSupport.registry[this.kind] || null;
    this.mines = [];
    this.x = player.x + Math.cos(this.index * 2.39996) * this.dist;
    this.y = player.y + Math.sin(this.index * 2.39996) * this.dist;
    this.face = 0;
    this.t = Math.random() * 10;
    this.fireCd = JV.rand(0.3, 1.0);
    this.color = this.special ? this.special[2] : COLORS[this.kind] || COLORS.combat;
    this._emit = 0;
  }

  AllyDrone.prototype.tag = function () {
    if (this.special) return this.special[1] + this.level;
    var base = this.kind === 'combat' ? 'C' : (this.kind === 'shield' ? 'S' : (this.kind === 'repair' ? 'R' : (this.kind === 'laser' ? 'L' : (this.kind === 'missile' ? 'M' : '◉'))));
    return base + this.level;
  };

  AllyDrone.prototype.upgrade = function () {
    if (this.level >= this.maxLevel) return false;
    this.level += 1;
    this.fireCd = Math.min(this.fireCd, 0.22);
    this.world.fx.shocks.add(this.x, this.y, 48 + this.level * 10, this.color, 0.5, 2);
    this.world.fx.texts.add(this.x, this.y - 36, 'NV ' + this.level, this.color, 12);
    return true;
  };

  AllyDrone.prototype.gainXp = function (amount) {
    if (this.level >= this.maxLevel) return;
    this.xp += amount * 0.55 * this.player.droneXpMult;
    var needed = 18 + this.level * 13;
    while (this.level < this.maxLevel && this.xp >= needed) {
      this.xp -= needed;
      this.upgrade();
      needed = 18 + this.level * 13;
    }
  };

  AllyDrone.prototype.spendCharge = function (amount) {
    this.charge = Math.max(0, this.charge - amount);
  };

  AllyDrone.prototype.service = function (dt) {
    if (this.flight === 'escort' && this.charge > 0) return false;
    var expedition = this.world.expedition;
    if (!expedition) return false;
    var carrier = expedition.carrier;
    var bay = carrier.droneBay(this.index);
    if (carrier.disabled) {
      // Com a Arca avariada, aguarda do lado de fora do convés.
      bay.y += this.index % 2 ? 58 : -58;
      this.flight = 'return';
    }
    if (this.flight === 'escort') this.flight = 'return';

    if (this.flight === 'return') {
      var dx = bay.x - this.x, dy = bay.y - this.y;
      var distance = Math.hypot(dx, dy);
      if (distance > 8) {
        var step = Math.min(distance, dt * (760 + this.level * 24));
        this.face = JV.angleDamp(this.face, Math.atan2(dy, dx), 12, dt);
        this.x += dx / distance * step;
        this.y += dy / distance * step;
      } else if (!carrier.disabled) {
        this.flight = 'recharge';
        this.world.fx.shocks.add(bay.x, bay.y, 21, this.color, 0.38, 1.5);
      }
    }

    if (this.flight === 'recharge') {
      this.x = bay.x;
      this.y = bay.y;
      this.face = 0;
      this.charge = Math.min(100, this.charge + dt * (44 + (carrier.modules.workshop || 0) * 10));
      if (this.charge >= 100) {
        this.flight = 'escort';
        this.fireCd = Math.max(this.fireCd, 0.25);
        this.world.fx.shocks.add(bay.x, bay.y, 29, this.color, 0.45, 1.7);
      }
    }
    return true;
  };

  AllyDrone.prototype.shoot = function (o) {
    this.spendCharge(0.58);
    o.damage *= 1 + 0.15 * Math.max(0, this.level - 3);
    this.world.spawnBullet(o);
    this.world.stats.shots += 1;
  };

  AllyDrone.prototype.update = function (dt) {
    var p = this.player;
    if (!p || p.dead) return;
    this.t += dt;
    this.fireCd -= dt * (1 + 0.12 * Math.max(0, this.level - 3));
    if (this.special) JV.DroneSupport.updateFields(this, dt);
    if (this.flight === 'escort' && this.world.waveState === 'active') this.spendCharge(dt * (0.82 + this.index * 0.025));
    if (this.service(dt)) return;

    var orbit = p.time * (this.ring === 1 ? -0.54 : 0.69) + this.index % 5 * (Math.PI * 2 / 5) + this.ring * 0.85;
    var tx = p.x + Math.cos(orbit) * this.dist;
    var ty = p.y + Math.sin(orbit) * this.dist;
    this.x = JV.damp(this.x, tx, 5.5, dt);
    this.y = JV.damp(this.y, ty, 5.5, dt);

    var target = this.world.findNearestEnemy(this.x, this.y, 780);
    this.face = target
      ? JV.angleTo(this.x, this.y, target.x, target.y)
      : JV.angleTo(this.x, this.y, p.x, p.y);

    if (this.special) {
      JV.DroneSupport.update(this, p, target, dt);
      return;
    }
    var lv = Math.min(3, this.level);

    if (this.kind === 'combat') {
      if (target && this.fireCd <= 0) {
        this.fireCd = [0.68, 0.48, 0.34][lv - 1];
        var shots = lv;
        var dmg = 5.5 + (lv - 1) * 2.4;
        var col = lv >= 3 ? '#6dffb0' : JV.C.cyan;
        for (var s = 0; s < shots; s++) {
          var side = shots === 1 ? 0 : (s - (shots - 1) / 2);
          var a = this.face + side * 0.065;
          var ox = this.x + Math.cos(a) * 12 - Math.sin(a) * side * 4;
          var oy = this.y + Math.sin(a) * 12 + Math.cos(a) * side * 4;
          this.shoot({
            x: ox, y: oy, angle: a,
            speed: lv >= 3 ? 720 : 860,
            team: 'player',
            type: lv >= 3 ? 'ally-plasma' : 'ally',
            damage: dmg,
            radius: lv >= 3 ? 4.4 : 2.4,
            life: lv >= 3 ? 1.8 : 1.25,
            splash: lv >= 3 ? 24 : 0,
            color: col
          });
        }
        this.world.fx.particles.spawn({
          x: this.x + Math.cos(this.face) * 12,
          y: this.y + Math.sin(this.face) * 12,
          vx: Math.cos(this.face) * 40, vy: Math.sin(this.face) * 40,
          life: 0.1, size: 2, color: col, type: 'dot'
        });
      }
    } else if (this.kind === 'shield') {
      if (p.shield < p.shieldMax) this.spendCharge(2.7 * dt);
      p.shield = Math.min(p.shieldMax, p.shield + dt * (4 + (this.level - 1) * 3.2));
      this._emit -= dt;
      if (this._emit <= 0 && p.shield < p.shieldMax) {
        this._emit = 0.22;
        this.world.fx.particles.spawn({
          x: JV.lerp(this.x, p.x, Math.random()), y: JV.lerp(this.y, p.y, Math.random()),
          vx: JV.rand(-6, 6), vy: JV.rand(-10, 2),
          life: JV.rand(0.3, 0.6), size: JV.rand(0.8, 1.8),
          color: '#79c8ff', type: 'dot', drag: 1.2
        });
      }
      if (lv >= 2 && target && this.fireCd <= 0) {
        this.fireCd = 1.8 - (lv - 2) * 0.35;
        this.shoot({
          x: this.x, y: this.y, angle: this.face,
          speed: 760, team: 'player', type: 'ally',
          damage: 1.8 + lv * 0.8, radius: 2.2, life: 1.2, color: '#79c8ff'
        });
      }
    } else if (this.kind === 'repair') {
      if (p.hull < p.hullMax) this.spendCharge(2.8 * dt);
      p.hull = Math.min(p.hullMax, p.hull + dt * (this.level * 0.55));
      this._emit -= dt;
      if (this._emit <= 0 && p.hull < p.hullMax) {
        this._emit = 0.24;
        this.world.fx.particles.spawn({
          x: JV.lerp(this.x, p.x, Math.random()), y: JV.lerp(this.y, p.y, Math.random()),
          vx: JV.rand(-4, 4), vy: JV.rand(-8, 4),
          life: JV.rand(0.3, 0.6), size: JV.rand(0.8, 1.8),
          color: '#6dffb0', type: 'dot', drag: 1.2
        });
      }
      if (lv >= 2 && target && this.fireCd <= 0) {
        this.fireCd = 2.0 - (lv - 2) * 0.35;
        this.shoot({
          x: this.x, y: this.y, angle: this.face,
          speed: 720, team: 'player', type: 'ally',
          damage: 1.5 + lv * 0.7, radius: 2.2, life: 1.2, color: '#6dffb0'
        });
      }
    } else if (this.kind === 'laser') {
      if (target && this.fireCd <= 0) {
        this.fireCd = [1.25, 0.95, 0.72][lv - 1];
        var lshots = lv;
        for (var l = 0; l < lshots; l++) {
          var lside = lshots === 1 ? 0 : (l - (lshots - 1) / 2);
          var la = this.face + lside * 0.022;
          this.shoot({
            x: this.x + Math.cos(la) * 14 - Math.sin(la) * lside * 5,
            y: this.y + Math.sin(la) * 14 + Math.cos(la) * lside * 5,
            angle: la,
            speed: 1180,
            team: 'player',
            type: 'ally-lance',
            damage: 8 + (lv - 1) * 3.2,
            radius: 2.8,
            life: 1.2,
            color: '#c79bff',
            pierce: 2 + (lv - 1)
          });
        }
        this.world.fx.particles.burst(this.x + Math.cos(this.face) * 14, this.y + Math.sin(this.face) * 14, 3 + lv, {
          color: '#c79bff', speedMin: 20, speedMax: 110, lifeMin: 0.1, lifeMax: 0.28
        });
      }
    } else if (this.kind === 'missile') {
      if (target && this.fireCd <= 0) {
        this.fireCd = [2.3, 1.8, 1.4][lv - 1];
        var mshots = lv;
        for (var m = 0; m < mshots; m++) {
          var mside = mshots === 1 ? 0 : (m - (mshots - 1) / 2);
          var ma = this.face + mside * 0.10;
          this.shoot({
            x: this.x + Math.cos(ma) * 14,
            y: this.y + Math.sin(ma) * 14,
            angle: ma,
            speed: 380,
            team: 'player',
            type: 'ally-missile',
            damage: 18 + (lv - 1) * 5,
            radius: 4,
            life: 3.2,
            homing: 3.2,
            target: target,
            splash: 38 + (lv - 1) * 9,
            color: '#ffb454'
          });
        }
        this.world.fx.particles.burst(this.x, this.y, 4 + lv, {
          color: '#ffd9a0', speedMin: 20, speedMax: 100, lifeMin: 0.1, lifeMax: 0.3
        });
      }
    } else if (this.kind === 'collector') {
      p.collector = true;
      p.collectorRange = 240 + (this.level - 1) * 90;
    }
  };

  AllyDrone.prototype.draw = function (ctx) {
    var p = this.player;
    if (!p) return;
    var col = this.color;
    if (this.special) JV.DroneSupport.drawField(this, ctx);
    if (this.flight === 'recharge') {
      this.drawCharge(ctx, 11);
      return;
    }
    ctx.save();

    // enlace com a nave
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = JV.hexToRgba(col, 0.10);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    var escort = this.flight === 'escort';
    var carrier = this.world.expedition && this.world.expedition.carrier;
    if (!escort && carrier) ctx.setLineDash([3, 7]);
    ctx.lineTo(escort || !carrier ? p.x : carrier.x, escort || !carrier ? p.y : carrier.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.translate(this.x, this.y);
    ctx.rotate(this.face);

    // base escura + aro branco: separa aliados de projéteis e hostis
    ctx.fillStyle = 'rgba(2, 10, 14, 0.46)';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 253, 255, 0.48)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();

    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 31);
    glow.addColorStop(0, JV.hexToRgba(col, 0.26));
    glow.addColorStop(1, JV.hexToRgba(col, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.fill();

    // anel de identificação do drone
    ctx.strokeStyle = JV.hexToRgba(col, 0.65);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();

    // rastro curto do propulsor
    ctx.globalCompositeOperation = 'lighter';
    var exhaust = ctx.createLinearGradient(-12, 0, -25, 0);
    exhaust.addColorStop(0, JV.hexToRgba(col, 0.55));
    exhaust.addColorStop(1, JV.hexToRgba(col, 0));
    ctx.fillStyle = exhaust;
    ctx.beginPath();
    ctx.moveTo(-12, -2.6);
    ctx.lineTo(-25 - Math.sin(this.t * 9) * 2, 0);
    ctx.lineTo(-12, 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    var spr = JV.Assets.get('ally-drone-' + this.kind) || JV.DroneSupport.sprite(this.kind) || JV.Assets.get('ally-drone');
    if (spr) {
      spr = JV.FleetArt.evolve(spr, 'drone-' + this.kind, this.level - 1, col, p.shipTrim, true);
      var s = 48 + (this.level - 1) * 2;
      ctx.drawImage(spr, -s / 2, -s / 2, s, s);
    } else {
      ctx.scale(1.35, 1.35);
      ctx.fillStyle = 'rgba(6,22,30,0.92)';
      ctx.strokeStyle = JV.hexToRgba(col, 0.9);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(2, 7);
      ctx.lineTo(-9, 5);
      ctx.lineTo(-12, 0);
      ctx.lineTo(-9, -5);
      ctx.lineTo(2, -7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(2, 0, 2.4 + Math.sin(this.t * 5) * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = JV.hexToRgba(col, 0.55);
      ctx.fillRect(-13, -1.2, 5, 2.4);
    }

    ctx.restore();

    // etiqueta minúscula da função
    ctx.save();
    ctx.fillStyle = JV.hexToRgba(col, 0.92);
    ctx.font = '700 10px "Cascadia Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(escort ? this.tag() : this.tag() + ' · ARCA', this.x, this.y + 32);
    for (var lp = 0; lp < this.level; lp++) {
      ctx.fillStyle = JV.hexToRgba(col, 0.85);
      ctx.fillRect(this.x - (this.level - 1) * 4 + lp * 8, this.y - 40, 4, 2);
    }
    ctx.restore();
    if (this.charge < 85) this.drawCharge(ctx, 29);
  };

  AllyDrone.prototype.drawCharge = function (ctx, gap) {
    var color = this.charge < 25 ? '#ffb46f' : this.color;
    ctx.save();
    var span = this.flight === 'recharge' ? 8 : 20;
    ctx.fillStyle = 'rgba(4,14,24,0.95)';
    ctx.fillRect(this.x - span / 2, this.y - gap, span, 4);
    ctx.fillStyle = color;
    ctx.fillRect(this.x - span / 2, this.y - gap, span * this.charge / 100, 4);
    if (this.flight === 'recharge') {
      ctx.fillRect(this.x - 1.5, this.y - 1.5, 3, 3);
    }
    ctx.restore();
  };

  JV.AllyDrone = AllyDrone;
})();
