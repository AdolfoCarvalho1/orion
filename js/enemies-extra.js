/* ÓRION — hostis de horda: enxame, cuspidor, investidor e reparador */
(function () {
  'use strict';

  var JV = window.JV;
  var E = window.ORION_ENEMIES;
  var TAU = Math.PI * 2;

  /* ============================ ENXAME ============================ */

  function Swarm(world, x, y, o) {
    E.Enemy.call(this, world, x, y, {
      hp: o.hp, radius: 7, type: 'swarm', score: 12, color: '#ff4f7b', contact: 4
    });
    this.speed = 175 + (o.wave || 1) * 4.5;
    this.xp = 1;
    this.hideBar = true;
    this.phase = Math.random() * TAU;
    this.angle = Math.random() * TAU;
  }
  Swarm.prototype = Object.create(E.Enemy.prototype);
  Swarm.prototype.constructor = Swarm;

  Swarm.prototype.update = function (dt) {
    this.updateBase(dt);
    var p = this.world.player;
    if (!p || p.dead) return;
    var a = JV.angleTo(this.x, this.y, p.x, p.y);
    var wobble = Math.sin(this.t * 4.4 + this.phase) * 0.55;
    this.angle = JV.angleDamp(this.angle, a + wobble, 8, dt);
    this.vx = JV.damp(this.vx, Math.cos(a + wobble) * this.speed, 4, dt);
    this.vy = JV.damp(this.vy, Math.sin(a + wobble) * this.speed, 4, dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  };

  Swarm.prototype.draw = function (ctx) {
    var spr = JV.Assets.get('enemy-swarm');
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 16);
    glow.addColorStop(0, 'rgba(255,79,123,0.22)');
    glow.addColorStop(1, 'rgba(255,79,123,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    if (spr) {
      ctx.drawImage(spr, -15, -15, 30, 30);
    } else {
      ctx.fillStyle = 'rgba(44, 10, 20, 0.92)';
      ctx.strokeStyle = 'rgba(255,79,123,0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-5, 5.5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-5, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff9ab4';
      ctx.beginPath();
      ctx.arc(2, 0, 1.8, 0, TAU);
      ctx.fill();
    }
    this.drawHit(ctx);
    ctx.restore();
  };

  /* ============================ CUSPIDOR ============================ */

  function Spitter(world, x, y, o) {
    E.Enemy.call(this, world, x, y, {
      hp: o.hp, radius: 16, type: 'spitter', score: 65, color: '#ff8a5c', contact: 8,
      armorHp: 6 + (o.wave || 1) * 0.8
    });
    this.speed = 74 + (o.wave || 1) * 1.4;
    this.xp = 3;
    this.fireTimer = JV.rand(0.8, 1.8);
    this.strafe = Math.random() < 0.5 ? -1 : 1;
  }
  Spitter.prototype = Object.create(E.Enemy.prototype);
  Spitter.prototype.constructor = Spitter;

  Spitter.prototype.update = function (dt) {
    this.updateBase(dt);
    var p = this.world.player;
    if (!p || p.dead) return;
    var a = JV.angleTo(this.x, this.y, p.x, p.y);
    var d = JV.dist(this.x, this.y, p.x, p.y);
    this.angle = JV.angleDamp(this.angle, a, 4, dt);

    var radial = d > 350 ? 1 : (d < 250 ? -1 : 0);
    var strafe = a + Math.PI / 2 * this.strafe;
    this.vx = JV.damp(this.vx, (Math.cos(a) * radial + Math.cos(strafe) * 0.8) * this.speed, 2.5, dt);
    this.vy = JV.damp(this.vy, (Math.sin(a) * radial + Math.sin(strafe) * 0.8) * this.speed, 2.5, dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && d < 780) {
      this.fireTimer = JV.rand(1.9, 2.8);
      for (var i = -1; i <= 1; i++) {
        this.world.spawnBullet({
          x: this.x + Math.cos(a) * 16,
          y: this.y + Math.sin(a) * 16,
          angle: a + i * 0.12,
          speed: 250,
          team: 'enemy',
          type: 'enemy',
          damage: 5,
          radius: 4.2,
          life: 3.0,
          color: '#ff8a5c'
        });
      }
      this.world.audio.sfx('laser');
      this.world.fx.particles.burst(this.x, this.y, 3, {
        color: '#ff8a5c', speedMin: 20, speedMax: 90, lifeMin: 0.1, lifeMax: 0.3
      });
    }
  };

  Spitter.prototype.draw = function (ctx) {
    var spr = JV.Assets.get('enemy-spitter');
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
    glow.addColorStop(0, 'rgba(255,138,92,0.18)');
    glow.addColorStop(1, 'rgba(255,138,92,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    if (spr) {
      ctx.drawImage(spr, -24, -24, 48, 48);
    } else {
      ctx.fillStyle = 'rgba(48, 22, 12, 0.94)';
      ctx.strokeStyle = 'rgba(255,180,84,0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 15, 12, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,138,92,0.9)';
      ctx.fillRect(9, -3.4, 16, 6.8);
      ctx.fillStyle = '#ffd0a0';
      ctx.beginPath();
      ctx.arc(24, 0, 3.2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,79,123,0.5)';
      ctx.beginPath();
      ctx.arc(-2, 0, 9, 0, TAU);
      ctx.stroke();
    }
    this.drawHit(ctx);
    ctx.restore();
    this.drawHpBar(ctx);
  };

  /* ============================ INVESTIDOR ============================ */

  function Charger(world, x, y, o) {
    E.Enemy.call(this, world, x, y, {
      hp: o.hp, radius: 15, type: 'charger', score: 75, color: '#ff5c5c', contact: 16,
      armorHp: 8 + (o.wave || 1) * 1.1
    });
    this.speed = 92 + (o.wave || 1) * 1.5;
    this.xp = 4;
    this.state = 'stalk';
    this.timer = JV.rand(1.6, 2.8);
    this.telegraph = 0;
    this.dashTime = 0;
    this.dashLock = 0;
  }
  Charger.prototype = Object.create(E.Enemy.prototype);
  Charger.prototype.constructor = Charger;

  Charger.prototype.update = function (dt) {
    this.updateBase(dt);
    var p = this.world.player;
    if (!p || p.dead) return;
    var a = JV.angleTo(this.x, this.y, p.x, p.y);
    var d = JV.dist(this.x, this.y, p.x, p.y);

    if (this.state === 'stalk') {
      this.angle = JV.angleDamp(this.angle, a, 5, dt);
      this.vx = JV.damp(this.vx, Math.cos(a) * this.speed, 3, dt);
      this.vy = JV.damp(this.vy, Math.sin(a) * this.speed, 3, dt);
      this.timer -= dt;
      if (this.timer <= 0 && d < 620) {
        this.state = 'telegraph';
        this.telegraph = 0.72;
        this.world.audio.sfx('warning');
      }
    } else if (this.state === 'telegraph') {
      this.telegraph -= dt;
      this.angle = JV.angleDamp(this.angle, a, 8, dt);
      this.vx = JV.damp(this.vx, 0, 8, dt);
      this.vy = JV.damp(this.vy, 0, 8, dt);
      if (this.telegraph <= 0) {
        this.state = 'dash';
        this.dashTime = 0.38;
        this.dashLock = this.angle;
      }
    } else if (this.state === 'dash') {
      this.dashTime -= dt;
      this.vx = Math.cos(this.dashLock) * 780;
      this.vy = Math.sin(this.dashLock) * 780;
      this.world.fx.particles.spawn({
        x: this.x, y: this.y, vx: JV.rand(-20, 20), vy: JV.rand(-20, 20),
        life: 0.16, size: 2.2, color: '#ff5c5c', type: 'dot'
      });
      if (this.dashTime <= 0) {
        this.state = 'stalk';
        this.timer = JV.rand(2.0, 3.2);
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
  };

  Charger.prototype.draw = function (ctx) {
    var spr = JV.Assets.get('enemy-charger');
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    if (this.state === 'telegraph') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,79,123,' + (0.25 + Math.sin(this.t * 20) * 0.2).toFixed(3) + ')';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(260, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 26);
    glow.addColorStop(0, 'rgba(255,92,92,0.2)');
    glow.addColorStop(1, 'rgba(255,92,92,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    if (spr) {
      ctx.drawImage(spr, -23, -23, 46, 46);
    } else {
      ctx.fillStyle = 'rgba(46, 12, 16, 0.94)';
      ctx.strokeStyle = 'rgba(255,92,92,0.9)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-2, 10);
      ctx.lineTo(-12, 5);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-12, -5);
      ctx.lineTo(-2, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffb0b0';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(2, 3);
      ctx.lineTo(2, -3);
      ctx.closePath();
      ctx.fill();
    }
    this.drawHit(ctx);
    ctx.restore();
    this.drawHpBar(ctx);
  };

  /* ============================ REPARADOR ============================ */

  function Healer(world, x, y, o) {
    E.Enemy.call(this, world, x, y, {
      hp: o.hp, radius: 14, type: 'healer', score: 70, color: '#ff7ad9', contact: 6,
      armorHp: 4 + (o.wave || 1) * 0.7
    });
    this.speed = 58 + (o.wave || 1) * 1.1;
    this.xp = 4;
    this.healTimer = JV.rand(0.5, 1.2);
    this.orbit = Math.random() < 0.5 ? -1 : 1;
  }
  Healer.prototype = Object.create(E.Enemy.prototype);
  Healer.prototype.constructor = Healer;

  Healer.prototype.update = function (dt) {
    this.updateBase(dt);
    var p = this.world.player;
    if (!p || p.dead) return;
    var a = JV.angleTo(this.x, this.y, p.x, p.y);
    var d = JV.dist(this.x, this.y, p.x, p.y);
    this.angle = JV.angleDamp(this.angle, a, 3, dt);

    var radial = d > 330 ? 1 : (d < 230 ? -1 : 0);
    var strafe = a + Math.PI / 2 * this.orbit;
    this.vx = JV.damp(this.vx, (Math.cos(a) * radial + Math.cos(strafe) * 0.7) * this.speed, 2, dt);
    this.vy = JV.damp(this.vy, (Math.sin(a) * radial + Math.sin(strafe) * 0.7) * this.speed, 2, dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.healTimer -= dt;
    if (this.healTimer <= 0) {
      this.healTimer = 1.1;
      var healed = 0;
      for (var i = 0; i < this.world.enemies.length; i++) {
        var e = this.world.enemies[i];
        if (e === this || e.dead || e.type === 'boss') continue;
        if (JV.dist(this.x, this.y, e.x, e.y) < 230 && e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + 5);
          healed += 1;
          if (healed <= 2) {
            this.world.fx.particles.spawn({
              x: e.x + JV.rand(-8, 8), y: e.y + JV.rand(-8, 8),
              vx: JV.rand(-10, 10), vy: JV.rand(-30, -5),
              life: 0.35, size: 1.6, color: '#ff7ad9', type: 'dot'
            });
          }
        }
      }
      if (healed > 0) {
        this.world.fx.shocks.add(this.x, this.y, 120, '#ff7ad9', 0.35, 1.2);
      }
    }
  };

  Healer.prototype.draw = function (ctx) {
    var spr = JV.Assets.get('enemy-healer');
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 34);
    glow.addColorStop(0, 'rgba(255,122,217,0.2)');
    glow.addColorStop(1, 'rgba(255,122,217,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,122,217,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + Math.sin(this.t * 3) * 2, 0, TAU);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';

    if (spr) {
      ctx.drawImage(spr, -23, -23, 46, 46);
    } else {
      ctx.fillStyle = 'rgba(8, 36, 26, 0.94)';
      ctx.strokeStyle = 'rgba(255,122,217,0.9)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,122,217,0.9)';
      ctx.fillRect(-2.4, -8, 4.8, 16);
      ctx.fillRect(-8, -2.4, 16, 4.8);
    }
    this.drawHit(ctx);
    ctx.restore();
    this.drawHpBar(ctx);
  };

  function steerAtRange(enemy, player, distance, near, far, speed, turn, dt) {
    var angle = JV.angleTo(enemy.x, enemy.y, player.x, player.y);
    var radial = distance > far ? 1 : (distance < near ? -0.8 : 0);
    var side = angle + Math.PI * 0.5 * enemy.strafe;
    enemy.angle = JV.angleDamp(enemy.angle, angle, turn, dt);
    enemy.vx = JV.damp(enemy.vx, (Math.cos(angle) * radial + Math.cos(side) * 0.58) * speed, 4, dt);
    enemy.vy = JV.damp(enemy.vy, (Math.sin(angle) * radial + Math.sin(side) * 0.58) * speed, 4, dt);
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
  }

  function drawFleetUnit(ctx, enemy, size) {
    var sprite = JV.Assets.get('enemy-' + enemy.type);
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle);
    if (sprite) {
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    } else {
      var radius = enemy.radius;
      ctx.fillStyle = '#401c26';
      ctx.strokeStyle = enemy.color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(radius * 1.3, 0);
      ctx.lineTo(radius * 0.3, radius * 0.5);
      ctx.lineTo(-radius, radius);
      ctx.lineTo(-radius * 0.62, 0);
      ctx.lineTo(-radius, -radius);
      ctx.lineTo(radius * 0.3, -radius * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = enemy.color;
      ctx.fillRect(-radius * 0.36, -1, radius * 0.72, 2);
    }
    enemy.drawHit(ctx);
    ctx.restore();
    enemy.drawHpBar(ctx);
  }

  function Scout(world, x, y, wave) {
    E.Enemy.call(this, world, x, y, {
      hp: 18 + wave * 1.4, radius: 11, type: 'scout', score: 44, color: '#ff9f65', contact: 6, xp: 2
    });
    this.speed = Math.min(235, 140 + wave * 6);
    this.cooldown = JV.rand(0.7, 1.3);
    this.strafe = Math.random() < 0.5 ? -1 : 1;
  }
  Scout.prototype = Object.create(E.Enemy.prototype);
  Scout.prototype.constructor = Scout;
  Scout.prototype.update = function (dt) {
    this.updateBase(dt);
    var player = this.world.player;
    if (!player || player.dead) return;
    var distance = JV.dist(this.x, this.y, player.x, player.y);
    steerAtRange(this, player, distance, 130, 225, this.speed, 9, dt);
    this.cooldown -= dt;
    if (this.cooldown <= 0 && distance < 420) {
      this.cooldown = JV.rand(1.65, 2.15);
      var angle = JV.angleTo(this.x, this.y, player.x, player.y);
      for (var side = -1; side <= 1; side += 2) {
        this.world.spawnBullet({
          x: this.x, y: this.y, angle: angle + side * 0.09, speed: 395,
          team: 'enemy', type: 'laser', damage: 4, radius: 3.5, life: 1.35, color: this.color
        });
      }
      this.strafe = -this.strafe;
    }
  };
  Scout.prototype.draw = function (ctx) { drawFleetUnit(ctx, this, 44); };

  function Lancer(world, x, y, wave) {
    E.Enemy.call(this, world, x, y, {
      hp: 32 + wave * 2.3, radius: 15, type: 'lancer', score: 95, color: '#ff7ae0',
      contact: 8, xp: 4, armorHp: 8 + wave
    });
    this.speed = 84;
    this.cooldown = JV.rand(1.25, 2.2);
    this.charge = 0;
    this.strafe = Math.random() < 0.5 ? -1 : 1;
  }
  Lancer.prototype = Object.create(E.Enemy.prototype);
  Lancer.prototype.constructor = Lancer;
  Lancer.prototype.update = function (dt) {
    this.updateBase(dt);
    var player = this.world.player;
    if (!player || player.dead) return;
    if (this.charge > 0) {
      this.charge = Math.max(0, this.charge - dt);
      if (this.charge === 0) {
        this.world.spawnBullet({
          x: this.x + Math.cos(this.angle) * 24, y: this.y + Math.sin(this.angle) * 24,
          angle: this.angle, speed: 1080, team: 'enemy', type: 'hostile-rail',
          damage: 12, radius: 4, life: 1.15, color: this.color
        });
        this.world.audio.sfx('laser');
        this.cooldown = JV.rand(2.7, 3.5);
      }
      return;
    }
    var distance = JV.dist(this.x, this.y, player.x, player.y);
    steerAtRange(this, player, distance, 360, 540, this.speed, 4, dt);
    this.cooldown -= dt;
    if (this.cooldown <= 0 && distance < 850) {
      this.angle = JV.angleTo(this.x, this.y, player.x, player.y);
      this.charge = 0.84;
    }
  };
  Lancer.prototype.draw = function (ctx) {
    if (this.charge > 0) {
      ctx.save();
      ctx.strokeStyle = JV.hexToRgba(this.color, 0.27 + (1 - this.charge / 0.84) * 0.55);
      ctx.setLineDash([8, 10]);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(this.x + Math.cos(this.angle) * 24, this.y + Math.sin(this.angle) * 24);
      ctx.lineTo(this.x + Math.cos(this.angle) * 1000, this.y + Math.sin(this.angle) * 1000);
      ctx.stroke();
      ctx.restore();
    }
    drawFleetUnit(ctx, this, 64);
  };

  function Carrier(world, x, y, wave) {
    E.Enemy.call(this, world, x, y, {
      hp: 80 + wave * 5, radius: 28, type: 'carrier', score: 155, color: '#ffcf78',
      contact: 18, xp: 7, armorHp: 24 + wave * 2
    });
    this.cooldown = JV.rand(2.2, 3.2);
    this.launches = 3;
    this.strafe = Math.random() < 0.5 ? -1 : 1;
  }
  Carrier.prototype = Object.create(E.Enemy.prototype);
  Carrier.prototype.constructor = Carrier;
  Carrier.prototype.update = function (dt) {
    this.updateBase(dt);
    var player = this.world.player;
    if (!player || player.dead) return;
    var distance = JV.dist(this.x, this.y, player.x, player.y);
    steerAtRange(this, player, distance, 310, 480, 62, 3, dt);
    this.cooldown -= dt;
    if (this.cooldown > 0 || distance > 730 || this.launches <= 0 || this.world.enemySlots() < 2) return;
    this.cooldown = 4.5;
    this.launches--;
    var bounds = this.world.bounds;
    for (var side = -1; side <= 1; side += 2) {
      var angle = this.angle + side * Math.PI * 0.5;
      var x = JV.clamp(this.x + Math.cos(angle) * 34, bounds.x + 12, bounds.x + bounds.w - 12);
      var y = JV.clamp(this.y + Math.sin(angle) * 34, bounds.y + 12, bounds.y + bounds.h - 12);
      this.world.spawnPortal('swarm', x, y, 0.5);
    }
  };
  Carrier.prototype.draw = function (ctx) { drawFleetUnit(ctx, this, 82); };

  window.ORION_ENEMIES_EXTRA = {
    Swarm: Swarm,
    Spitter: Spitter,
    Charger: Charger,
    Healer: Healer,
    Scout: Scout,
    Lancer: Lancer,
    Carrier: Carrier
  };
})();
