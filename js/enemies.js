/* ÓRION — hostis: drones, interceptores, bombardeiros e torretas */
(function () {
  'use strict';

  var JV = window.JV;

  /* ============================ BASE ============================ */

  function Enemy(world, x, y, o) {
    this.world = world;
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.maxHp = o.hp;
    this.hp = o.hp;
    this.radius = o.radius;
    this.type = o.type;
    this.score = o.score;
    this.color = o.color;
    this.angle = Math.PI / 2;
    this.age = 0;
    this.t = Math.random() * 10;
    this.hit = 0;
    this.dead = false;
    this.entering = 0.55;
    this.contact = o.contact || 10;
    this.elite = !!o.elite;
    this.armorMax = o.armorHp || 0;
    this.armorHp = this.armorMax;
    this.xp = o.xp || 1;
    this.hideBar = !!o.hideBar;
    this._lastDmgText = 0;
    this._burn = 0;
  }

  Enemy.prototype.updateBase = function (dt) {
    this.age += dt;
    this.t += dt;
    this.hit = Math.max(0, this.hit - dt * 5.5);
    this.entering = Math.max(0, this.entering - dt);
    if (this._burn > 0) {
      this._burn -= dt;
      if (this._burn <= 0) {
        this._burn = 0.05;
        this.world.fx.particles.spawn({
          x: this.x + JV.rand(-this.radius, this.radius) * 0.6,
          y: this.y + JV.rand(-this.radius, this.radius) * 0.6,
          vx: JV.rand(-20, 20), vy: JV.rand(-50, -10),
          life: JV.rand(0.2, 0.5), size: JV.rand(1.4, 3), color: '#ff9c40', type: 'dot'
        });
      }
    }
  };

  Enemy.prototype.damage = function (amount, sx, sy) {
    if (this.dead) return;
    var total = amount;
    var armorAbsorbed = 0;

    if (this.armorHp > 0) {
      armorAbsorbed = Math.min(this.armorHp, amount);
      this.armorHp -= armorAbsorbed;
      amount -= armorAbsorbed;
      this.hit = 1;
      this.world.stats.damage += armorAbsorbed;
      this.world.audio.sfx('shieldHit');
      this.world.fx.particles.burst(this.x, this.y, 3, {
        color: '#ffb454', speedMin: 30, speedMax: 140, lifeMin: 0.1, lifeMax: 0.3, sizeMin: 0.8, sizeMax: 1.8
      });
      if (this.armorHp <= 0) {
        this.world.fx.texts.add(this.x, this.y - this.radius - 4, 'ARMADURA', JV.C.amber, 9);
        this.world.audio.sfx('lock');
      }
    }

    if (amount > 0) {
      this.hp -= amount;
      this.world.stats.damage += amount;
      this.world.audio.sfx('hit');
      this.hit = 1;
      this.world.fx.particles.burst(this.x, this.y, 3, {
        color: this.type === 'bomber' ? JV.C.amber : JV.C.magenta,
        speedMin: 30, speedMax: 140, lifeMin: 0.1, lifeMax: 0.3, sizeMin: 0.8, sizeMax: 1.8
      });
    }

    if (this.world.time - this._lastDmgText > 0.16 && total > 0) {
      this._lastDmgText = this.world.time;
      this.world.fx.texts.add(
        this.x + JV.rand(-5, 5),
        this.y - this.radius - (this.armorMax > 0 ? 10 : 4),
        '-' + Math.round(total),
        amount <= 0 ? JV.C.amber : JV.C.white,
        9
      );
    }

    if (sx !== undefined && total > 0) {
      var a = Math.atan2(this.y - sy, this.x - sx);
      this.vx += Math.cos(a) * 18;
      this.vy += Math.sin(a) * 18;
    }
    if (this.hp <= 0) this.die();
  };

  Enemy.prototype.die = function () {
    if (this.dead) return;
    this.dead = true;
    var scale = this.type === 'bomber' ? 1.6 : (this.elite ? 1.4 : 1);
    this.world.fx.explosion(this.x, this.y, this.color, scale);
    this.world.audio.sfx('explosion');
    this.world.onEnemyKilled(this);
  };

  Enemy.prototype.drawHit = function (ctx) {
    if (this.hit <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,255,255,' + (this.hit * 0.6).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Enemy.prototype.drawHpBar = function (ctx) {
    if (this.dead || this.hideBar) return;
    var hasArmor = this.armorMax > 0;
    if (this.hp >= this.maxHp && (!hasArmor || this.armorHp >= this.armorMax)) return;
    var w = Math.max(40, this.radius * 2.2);
    var k = Math.max(0, this.hp / this.maxHp);
    var y = this.y - this.radius - (hasArmor ? 14 : 9);
    ctx.save();
    ctx.translate(this.x, y);

    if (hasArmor) {
      var ak = Math.max(0, this.armorHp / this.armorMax);
      ctx.fillStyle = 'rgba(3,10,14,0.86)';
      ctx.fillRect(-w / 2, -5.4, w, 3.2);
      ctx.fillStyle = 'rgba(255,180,84,0.95)';
      ctx.fillRect(-w / 2, -5.4, w * ak, 3.2);
    }

    ctx.fillStyle = 'rgba(3,10,14,0.86)';
    ctx.fillRect(-w / 2, 0, w, 3.0);
    ctx.fillStyle = k > 0.5 ? 'rgba(255,79,123,0.9)' : 'rgba(255,180,84,0.95)';
    ctx.fillRect(-w / 2, 0, w * k, 3.0);
    ctx.restore();
  };

  /* ============================ DRONE ============================ */

  function Drone(world, x, y, o) {
    Enemy.call(this, world, x, y, {
      hp: o.hp, radius: 13, type: 'drone', score: 30, color: '#ff4f7b', contact: 8
    });
    this.speed = 118 + (o.wave || 1) * 3.2;
    this.xp = 1;
    this.fireTimer = JV.rand(0.8, 1.9);
    this.orbitDir = Math.random() < 0.5 ? -1 : 1;
    this.elite = Math.random() < 0.1 && (o.wave || 1) > 3;
    if (this.elite) {
      this.maxHp *= 1.8; this.hp = this.maxHp; this.speed *= 1.15;
      this.armorMax = 8 + (o.wave || 1) * 1.2;
      this.armorHp = this.armorMax;
    }
  }
  Drone.prototype = Object.create(Enemy.prototype);
  Drone.prototype.constructor = Drone;

  Drone.prototype.update = function (dt) {
    this.updateBase(dt);
    var p = this.world.player;
    if (!p || p.dead) return;
    var a = JV.angleTo(this.x, this.y, p.x, p.y);
    var d = JV.dist(this.x, this.y, p.x, p.y);
    var wobble = Math.sin(this.t * 2.6) * 0.55;
    var desired = a + wobble + (d < 150 ? Math.PI : 0);
    this.angle = JV.angleDamp(this.angle, a, 5, dt);

    this.vx = JV.damp(this.vx, Math.cos(desired) * this.speed, 2.2, dt);
    this.vy = JV.damp(this.vy, Math.sin(desired) * this.speed, 2.2, dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && d < 820) {
      this.fireTimer = this.elite ? JV.rand(1.1, 1.5) : JV.rand(1.6, 2.2);
      var shots = this.elite ? 2 : 1;
      for (var i = 0; i < shots; i++) {
        this.world.spawnBullet({
          x: this.x, y: this.y, angle: a + (i - (shots - 1) / 2) * 0.16,
          speed: 250, team: 'enemy', type: 'enemy', damage: this.elite ? 8 : 6,
          radius: 4, life: 3.2, color: '#ff6f95'
        });
      }
      this.world.audio.sfx('laser');
    }
  };

  Drone.prototype.draw = function (ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 24);
    glow.addColorStop(0, 'rgba(255,79,123,0.18)');
    glow.addColorStop(1, 'rgba(255,79,123,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    var spr = JV.Assets.get('enemy-drone');
    if (spr) {
      var size = this.elite ? 40 : 36;
      ctx.drawImage(spr, -size / 2, -size / 2, size, size);
      if (this.elite) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,180,84,' + (0.5 + Math.sin(this.t * 5) * 0.2).toFixed(3) + ')';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.stroke();
      }
      this.drawHit(ctx);
      ctx.restore();
      this.drawHpBar(ctx);
      return;
    }

    ctx.fillStyle = this.elite ? '#522234' : '#3a1523';
    ctx.strokeStyle = this.elite ? '#ff8a5c' : 'rgba(255,79,123,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(4, 9);
    ctx.lineTo(-8, 7);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-8, -7);
    ctx.lineTo(4, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#12060b';
    ctx.beginPath();
    ctx.arc(2, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,79,123,0.95)';
    ctx.beginPath();
    ctx.arc(3, 0, 2.2 + Math.sin(this.t * 6) * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,180,84,0.6)';
    ctx.beginPath();
    ctx.moveTo(-6, 6); ctx.lineTo(-9, 8);
    ctx.moveTo(-6, -6); ctx.lineTo(-9, -8);
    ctx.stroke();

    this.drawHit(ctx);
    ctx.restore();
    this.drawHpBar(ctx);
  };

  /* ============================ INTERCEPTOR ============================ */

  function Interceptor(world, x, y, o) {
    Enemy.call(this, world, x, y, {
      hp: o.hp, radius: 14, type: 'interceptor', score: 55, color: '#ff8a5c', contact: 12
    });
    this.speed = 190 + (o.wave || 1) * 3;
    this.armorMax = 10 + (o.wave || 1) * 1.4;
    this.armorHp = this.armorMax;
    this.xp = 2;
    this.orbit = JV.rand(0.6, 1.4) * (Math.random() < 0.5 ? -1 : 1);
    this.fireTimer = JV.rand(1.2, 2.4);
    this.dashTimer = JV.rand(1.8, 3.4);
    this.dashCd = 0;
    this.dashTime = 0;
  }
  Interceptor.prototype = Object.create(Enemy.prototype);
  Interceptor.prototype.constructor = Interceptor;

  Interceptor.prototype.update = function (dt) {
    this.updateBase(dt);
    var p = this.world.player;
    if (!p || p.dead) return;
    var a = JV.angleTo(this.x, this.y, p.x, p.y);
    var d = JV.dist(this.x, this.y, p.x, p.y);
    this.angle = JV.angleDamp(this.angle, a, 7, dt);

    if (this.dashTime > 0) {
      this.dashTime -= dt;
      this.vx = Math.cos(this.dashLock) * 760;
      this.vy = Math.sin(this.dashLock) * 760;
      this.world.fx.particles.spawn({
        x: this.x, y: this.y, vx: JV.rand(-30, 30), vy: JV.rand(-30, 30),
        life: 0.22, size: 2.4, color: '#ff8a5c', type: 'dot'
      });
    } else {
      var strafe = a + Math.PI / 2 * this.orbit;
      var radial = d > 320 ? 1 : (d < 190 ? -1 : 0);
      var mvx = Math.cos(a) * radial + Math.cos(strafe) * 0.9;
      var mvy = Math.sin(a) * radial + Math.sin(strafe) * 0.9;
      var ml = Math.hypot(mvx, mvy) || 1;
      this.vx = JV.damp(this.vx, (mvx / ml) * this.speed, 3.2, dt);
      this.vy = JV.damp(this.vy, (mvy / ml) * this.speed, 3.2, dt);
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.dashCd -= dt;
    if (this.dashCd <= 0 && d > 90 && d < 620) {
      this.dashCd = JV.rand(2.6, 3.8);
      this.dashTime = 0.3;
      this.dashLock = a;
      this.world.audio.sfx('dash');
    }

    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && d < 900) {
      this.fireTimer = JV.rand(2.1, 3.0);
      for (var i = -1; i <= 1; i++) {
        this.world.spawnBullet({
          x: this.x, y: this.y, angle: a + i * 0.19,
          speed: 330, team: 'enemy', type: 'enemy', damage: 7,
          radius: 3.6, life: 2.6, color: '#ffb08a'
        });
      }
      this.world.audio.sfx('laser');
    }
  };

  Interceptor.prototype.draw = function (ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 26);
    glow.addColorStop(0, 'rgba(255,138,92,0.2)');
    glow.addColorStop(1, 'rgba(255,138,92,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    var spr = JV.Assets.get('enemy-interceptor');
    if (spr) {
      var size = 40;
      ctx.drawImage(spr, -size / 2, -size / 2, size, size);
      this.drawHit(ctx);
      ctx.restore();
      this.drawHpBar(ctx);
      return;
    }

    var g = ctx.createLinearGradient(-12, 0, 14, 0);
    g.addColorStop(0, '#3b1a18');
    g.addColorStop(0.6, '#7a3328');
    g.addColorStop(1, '#ffb08a');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(255,138,92,0.9)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-4, 8.5);
    ctx.lineTo(-10, 3);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-10, -3);
    ctx.lineTo(-4, -8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,240,230,0.9)';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(1, 2);
    ctx.lineTo(1, -2);
    ctx.closePath();
    ctx.fill();

    if (this.dashTime > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,138,92,0.25)';
      ctx.beginPath();
      ctx.moveTo(-8, -7); ctx.lineTo(-34, 0); ctx.lineTo(-8, 7);
      ctx.closePath();
      ctx.fill();
    }

    this.drawHit(ctx);
    ctx.restore();
    this.drawHpBar(ctx);
  };

  /* ============================ BOMBARDEIRO ============================ */

  function Bomber(world, x, y, o) {
    Enemy.call(this, world, x, y, {
      hp: o.hp, radius: 24, type: 'bomber', score: 110, color: '#ffb454', contact: 18
    });
    this.speed = 56 + (o.wave || 1) * 1.6;
    this.armorMax = 26 + (o.wave || 1) * 2.1;
    this.armorHp = this.armorMax;
    this.xp = 5;
    this.fireTimer = JV.rand(1.6, 2.8);
    this.spin = 0;
  }
  Bomber.prototype = Object.create(Enemy.prototype);
  Bomber.prototype.constructor = Bomber;

  Bomber.prototype.update = function (dt) {
    this.updateBase(dt);
    var p = this.world.player;
    if (!p || p.dead) return;
    var a = JV.angleTo(this.x, this.y, p.x, p.y);
    this.angle = JV.angleDamp(this.angle, a, 2.2, dt);
    this.spin += dt * 0.6;

    var d = JV.dist(this.x, this.y, p.x, p.y);
    var speed = d < 240 ? this.speed * 0.35 : this.speed;
    this.vx = JV.damp(this.vx, Math.cos(a) * speed, 1.5, dt);
    this.vy = JV.damp(this.vy, Math.sin(a) * speed, 1.5, dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && d < 900) {
      this.fireTimer = JV.rand(2.9, 3.8);
      var n = 10;
      var offset = this.t * 0.7;
      for (var i = 0; i < n; i++) {
        var ba = offset + (i / n) * Math.PI * 2;
        this.world.spawnBullet({
          x: this.x + Math.cos(ba) * 18,
          y: this.y + Math.sin(ba) * 18,
          angle: ba, speed: 165, team: 'enemy', type: 'enemy',
          damage: 9, radius: 5, life: 3.4, color: '#ffb454'
        });
      }
      this.world.audio.sfx('warning');
      this.world.fx.shocks.add(this.x, this.y, 60, '#ffb454', 0.4, 2);
    }
  };

  Bomber.prototype.draw = function (ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
    glow.addColorStop(0, 'rgba(255,180,84,0.16)');
    glow.addColorStop(1, 'rgba(255,180,84,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    var spr = JV.Assets.get('enemy-bomber');
    if (spr) {
      var size = 64;
      ctx.drawImage(spr, -size / 2, -size / 2, size, size);
      this.drawHit(ctx);
      ctx.restore();
      this.drawHpBar(ctx);
      return;
    }

    ctx.rotate(this.spin * 0.08);
    ctx.fillStyle = '#2b2013';
    ctx.strokeStyle = 'rgba(255,180,84,0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * Math.PI * 2;
      var px = Math.cos(a) * 20, py = Math.sin(a) * 13;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,180,84,0.18)';
    ctx.strokeStyle = 'rgba(255,180,84,0.6)';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(0, 0, 4.6 + Math.sin(this.t * 4) * 0.7, 0, Math.PI * 2);
    ctx.fill();

    for (var s = 0; s < 3; s++) {
      var sa = this.t * 1.4 + (s / 3) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(255,180,84,0.55)';
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * 14, Math.sin(sa) * 9);
      ctx.lineTo(Math.cos(sa) * 22, Math.sin(sa) * 14);
      ctx.stroke();
    }

    this.drawHit(ctx);
    ctx.restore();
    this.drawHpBar(ctx);
  };

  /* ============================ TORRETA ============================ */

  function Turret(world, x, y, o) {
    Enemy.call(this, world, x, y, {
      hp: o.hp, radius: 17, type: 'turret', score: 85, color: '#9a7bff', contact: 14
    });
    this.speed = 100;
    this.armorMax = 22 + (o.wave || 1) * 2;
    this.armorHp = this.armorMax;
    this.xp = 4;
    this.state = 'enter';
    this.anchor = { x: x, y: y };
    this.charge = 0;
    this.fireTime = 0;
    this.cool = JV.rand(1.2, 2.2);
    this.aimAngle = Math.PI / 2;
    this.laserTick = 0;
    this.arrived = false;
  }
  Turret.prototype = Object.create(Enemy.prototype);
  Turret.prototype.constructor = Turret;

  Turret.prototype.update = function (dt) {
    this.updateBase(dt);
    var p = this.world.player;
    if (!p || p.dead) return;

    if (this.state === 'enter') {
      var da = JV.angleTo(this.x, this.y, this.anchor.x, this.anchor.y);
      var dd = JV.dist(this.x, this.y, this.anchor.x, this.anchor.y);
      if (dd > 12) {
        this.x += Math.cos(da) * this.speed * dt;
        this.y += Math.sin(da) * this.speed * dt;
      } else {
        this.state = 'idle';
      }
    }

    this.aimAngle = JV.angleDamp(this.aimAngle, JV.angleTo(this.x, this.y, p.x, p.y), 3.2, dt);

    if (this.state === 'idle') {
      this.cool -= dt;
      if (this.cool <= 0) {
        this.state = 'charge';
        this.charge = 0;
      }
    } else if (this.state === 'charge') {
      this.charge += dt;
      if (this.charge >= 1.25) {
        this.state = 'fire';
        this.fireTime = 0.4;
        this.world.audio.sfx('warning');
        this.world.fx.addShake(0.14);
      }
    } else if (this.state === 'fire') {
      this.fireTime -= dt;
      this.laserTick -= dt;
      if (this.laserTick <= 0) {
        this.laserTick = 0.12;
        if (this.beamHits(p)) p.damage(16, this.x, this.y);
      }
      if (this.fireTime <= 0) {
        this.state = 'idle';
        this.cool = JV.rand(2.4, 3.2);
      }
    }
  };

  Turret.prototype.beamHits = function (p) {
    var bx = this.x + Math.cos(this.aimAngle) * 28;
    var by = this.y + Math.sin(this.aimAngle) * 28;
    var len = 1600;
    var ex = bx + Math.cos(this.aimAngle) * len;
    var ey = by + Math.sin(this.aimAngle) * len;
    var dx = ex - bx, dy = ey - by;
    var t = ((p.x - bx) * dx + (p.y - by) * dy) / (dx * dx + dy * dy);
    t = JV.clamp(t, 0, 1);
    var px = bx + dx * t, py = by + dy * t;
    return JV.dist(p.x, p.y, px, py) < p.radius + 12;
  };

  Turret.prototype.drawLaser = function (ctx) {
    if (this.state !== 'charge' && this.state !== 'fire') return;
    var firing = this.state === 'fire';
    var alpha = firing ? 0.95 : 0.28 + (this.charge / 1.25) * 0.4;
    var width = firing ? 5 + Math.sin(this.t * 40) * 1.2 : 1.2;
    var sx = this.x + Math.cos(this.aimAngle) * 28;
    var sy = this.y + Math.sin(this.aimAngle) * 28;
    var len = 1800;
    var ex = sx + Math.cos(this.aimAngle) * len;
    var ey = sy + Math.sin(this.aimAngle) * len;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createLinearGradient(sx, sy, ex, ey);
    g.addColorStop(0, 'rgba(199,155,255,' + alpha + ')');
    g.addColorStop(0.5, 'rgba(154,123,255,' + (alpha * 0.7) + ')');
    g.addColorStop(1, 'rgba(154,123,255,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    if (firing) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 + Math.random() * 0.2) + ')';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
  };

  Turret.prototype.draw = function (ctx) {
    this.drawLaser(ctx);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 34);
    glow.addColorStop(0, 'rgba(154,123,255,0.2)');
    glow.addColorStop(1, 'rgba(154,123,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    var spr = JV.Assets.get('enemy-turret');
    if (spr) {
      ctx.save();
      ctx.rotate(this.aimAngle);
      var size = 50;
      var off = 7;
      ctx.drawImage(spr, -size / 2 + off, -size / 2, size, size);
      ctx.restore();
      var coreSize = 4 + (this.state === 'charge' ? (this.charge / 1.25) * 4 : 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = this.state === 'fire' ? 'rgba(255,255,255,0.95)' : 'rgba(199,155,255,0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, coreSize, 0, Math.PI * 2);
      ctx.fill();
      this.drawHit(ctx);
      ctx.restore();
      this.drawHpBar(ctx);
      return;
    }

    ctx.strokeStyle = 'rgba(154,123,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#1d1730';
    ctx.strokeStyle = 'rgba(199,155,255,0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2;
      var px = Math.cos(a) * 15, py = Math.sin(a) * 15;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // cano
    ctx.save();
    ctx.rotate(this.aimAngle);
    ctx.fillStyle = '#2e2450';
    ctx.strokeStyle = 'rgba(199,155,255,0.9)';
    ctx.beginPath();
    ctx.rect(4, -4.5, 22, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = this.state === 'fire' ? '#ffffff' : '#c79bff';
    ctx.beginPath();
    ctx.arc(25, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    var core = 4 + (this.state === 'charge' ? (this.charge / 1.25) * 4 : 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = this.state === 'fire' ? 'rgba(255,255,255,0.95)' : 'rgba(199,155,255,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, core, 0, Math.PI * 2);
    ctx.fill();

    this.drawHit(ctx);
    ctx.restore();
    this.drawHpBar(ctx);
  };

  window.ORION_ENEMIES = {
    Enemy: Enemy,
    Drone: Drone,
    Interceptor: Interceptor,
    Bomber: Bomber,
    Turret: Turret
  };
})();
