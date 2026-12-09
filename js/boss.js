/* ÓRION — chefe: Nó de Comando */
(function () {
  'use strict';

  var JV = window.JV;
  var E = window.ORION_ENEMIES;

  function Boss(world, x, y, wave, fleet) {
    fleet = fleet || JV.fleetForWave(wave);
    this.fleet = fleet;
    this.name = fleet.ships.boss;
    this.anchorX = x;
    E.Enemy.call(this, world, x, y, {
      hp: (690 + Math.min(2740, wave * 39)) * fleet.toughness,
      radius: 58,
      type: 'boss',
      score: 1400,
      color: fleet.light,
      contact: 26
    });
    this.wave = wave || 5;
    this.phase = 1;
    this.state = 'enter';
    this.targetY = JV.clamp(y + 90, world.bounds.y + 90, world.bounds.y + world.bounds.h - 95);
    this.fireTimer = 1.8;
    this.specialTimer = 5.5;
    this.spawnTimer = 6.5;
    this.spiralAngle = 0;
    this.spiralTimer = 0;
    this.invuln = 1.2;
    this.transition = 0;
    this.beam = { active: false, telegraph: 0, firing: 0, angle: 0, arms: fleet.beams };
    this.beamHitCd = 0;
    this.dashTimer = 6;
    this.dashTime = 0;
    this.dashAngle = 0;
    this.angle = Math.PI / 2;
    this.orbit = 0;
    this.enterY = y;
  }
  Boss.prototype = Object.create(E.Enemy.prototype);
  Boss.prototype.constructor = Boss;

  Boss.prototype.updateBoss = function (dt) {
    this.age += dt;
    this.t += dt;
    this.hit = Math.max(0, this.hit - dt * 5);
    if (this.invuln > 0) this.invuln -= dt;
    if (this.transition > 0) this.transition -= dt;
    this.orbit += dt * 0.5;

    var p = this.world.player;
    if (!p || p.dead) return;

    if (this.state === 'enter') {
      this.y += (this.targetY - this.y) * Math.min(1, dt * 1.6);
      this.x += (this.anchorX - this.x) * Math.min(1, dt * 1.2);
      if (Math.abs(this.y - this.targetY) < 20) {
        this.state = 'combat';
        this.invuln = 0;
        this.world.audio.sfx('boss');
        this.world.hud.announce(this.name, 'CHEFE · ' + this.fleet.name, 'danger', 2.2);
        this.world.log('Assinatura de comando detectada. Algo grande e mal-intencionado, Senhor.', 'bad');
      }
      return;
    }

    // movimento
    var cx = this.anchorX;
    var driftX = JV.clamp(cx + Math.sin(this.t * 0.55) * 230, this.world.bounds.x + 60, this.world.bounds.x + this.world.bounds.w - 60);
    var driftY = this.targetY + Math.sin(this.t * 0.9) * 22;
    if (this.dashTime > 0) {
      this.dashTime -= dt;
      this.x += Math.cos(this.dashAngle) * 680 * dt;
      this.y += Math.sin(this.dashAngle) * 680 * dt;
      if (this.dashTime <= 0) {
        this.x = JV.clamp(this.x, this.world.bounds.x + 60, this.world.bounds.x + this.world.bounds.w - 60);
        this.y = this.targetY;
      }
    } else {
      this.x = JV.damp(this.x, driftX, 1.8, dt);
      this.y = JV.damp(this.y, driftY, 2, dt);
    }
    this.angle = JV.angleDamp(this.angle, JV.angleTo(this.x, this.y, p.x, p.y), 1.6, dt);

    // fases
    var ratio = this.hp / this.maxHp;
    var wantPhase = ratio > 0.66 ? 1 : (ratio > 0.33 ? 2 : 3);
    if (wantPhase > this.phase) {
      this.phase = wantPhase;
      this.invuln = 1.1;
      this.transition = 1.1;
      this.world.fx.shocks.add(this.x, this.y, 340, this.color, 1.1, 4);
      this.world.fx.addFlash(0.3, '255,79,123');
      this.world.fx.addShake(0.5);
      this.world.audio.sfx('warning');
      this.world.audio.sfx('bigExplosion');
      this.world.clearEnemyBullets();
      this.world.hud.announce('FASE ' + this.phase, this.phase === 2 ? 'NÚCLEO EXPOSTO' : 'PROTOCOLO DE EXTERMÍNIO', 'danger', 1.8);
      this.phaseBurst();
      return;
    }

    if (this.transition > 0) return;

    this.fireTimer -= dt;
    this.specialTimer -= dt;
    this.spawnTimer -= dt;
    this.dashTimer -= dt;

    // ataques básicos
    if (this.fireTimer <= 0) {
      this.fireTimer = (this.phase === 1 ? 1.45 : (this.phase === 2 ? 1.15 : 0.95)) * this.fleet.cadence;
      this.aimedVolley();
    }

    if (this.phase >= 2) {
      this.spiralTimer -= dt;
      if (this.phase === 2 && this.spiralTimer <= 0) {
        this.spiralTimer = 2.6;
        this.ringAttack();
      }
      if (this.phase === 3 && this.spiralTimer <= 0) {
        this.spiralTimer = 0.1;
        this.spiralAttack();
      }
    }

    if (this.specialTimer <= 0 && this.phase >= 2) {
      this.specialTimer = this.phase === 2 ? 6.4 : 5.2;
      this.startBeam();
    }

    this.updateBeam(dt);

    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.phase === 1 ? 7.5 : (this.phase === 2 ? 6.2 : 5.4);
      this.summon();
    }

    if (this.phase === 3 && this.dashTimer <= 0) {
      this.dashTimer = 5.6;
      this.dashTime = 0.42;
      this.dashAngle = JV.angleTo(this.x, this.y, p.x, p.y);
      this.world.audio.sfx('dash');
      this.world.fx.addShake(0.25);
    }

    // dano por contato é tratado no mundo; aqui só o rastro
    if (this.hp / this.maxHp < 0.15) {
      this._burn = 0.16;
    }
  };

  Boss.prototype.aimedVolley = function () {
    var p = this.world.player;
    var base = JV.angleTo(this.x, this.y, p.x, p.y);
    var n = 5 + this.phase * 2 + this.fleet.id % 3;
    var spread = this.fleet.shot === 'orbit' ? 0.26 : (this.fleet.shot === 'dart' ? 0.065 : 0.13);
    for (var i = 0; i < n; i++) {
      var a = base + (i - (n - 1) / 2) * spread;
      this.world.spawnBullet({
        x: this.x + Math.cos(a) * 46,
        y: this.y + Math.sin(a) * 46,
        angle: a,
        speed: this.phase === 1 ? 240 : (this.phase === 2 ? 275 : 310),
        team: 'enemy', type: 'fleet-orb', damage: 10, radius: 5.5,
        life: 4, color: this.color
      });
    }
    this.world.audio.sfx('laser');
  };

  Boss.prototype.ringAttack = function () {
    var n = 18;
    var off = this.t;
    for (var i = 0; i < n; i++) {
      var a = off + (i / n) * Math.PI * 2;
      this.world.spawnBullet({
        x: this.x + Math.cos(a) * 40, y: this.y + Math.sin(a) * 40,
        angle: a, speed: 190, team: 'enemy', type: 'fleet-orb',
        damage: 9, radius: 5, life: 4.2, color: this.color
      });
    }
    this.world.fx.shocks.add(this.x, this.y, 90, '#ff8a5c', 0.5, 2);
    this.world.audio.sfx('warning');
  };

  Boss.prototype.spiralAttack = function () {
    this.spiralAngle += 0.28;
    for (var s = 0; s < 2; s++) {
      var a = this.spiralAngle + s * Math.PI;
      this.world.spawnBullet({
        x: this.x + Math.cos(a) * 36, y: this.y + Math.sin(a) * 36,
        angle: a, speed: 240, team: 'enemy', type: 'fleet-orb',
        damage: 8, radius: 4.6, life: 3.4, color: this.color
      });
    }
  };

  Boss.prototype.startBeam = function () {
    this.beam.active = true;
    this.beam.telegraph = 0.85;
    this.beam.firing = 0;
    this.beam.angle = this.t * 0.8;
    this.world.audio.sfx('alert');
    this.world.log('Feixe de supressão carregando. Recomendo sair da linha, Senhor.', 'warn');
  };

  Boss.prototype.updateBeam = function (dt) {
    var b = this.beam;
    if (!b.active) return;
    if (b.telegraph > 0) {
      b.telegraph -= dt;
      if (b.telegraph <= 0) {
        b.firing = this.phase === 3 ? 1.5 : 1.1;
        this.world.audio.sfx('warning');
        this.world.fx.addShake(0.3);
      }
      return;
    }
    if (b.firing > 0) {
      b.firing -= dt;
      b.angle += dt * (this.phase === 3 ? 0.55 : 0.35);
      this.beamHitCd -= dt;
      var p = this.world.player;
      if (p && !p.dead) {
        for (var i = 0; i < b.arms; i++) {
          var a = b.angle + (i / b.arms) * Math.PI * 2;
          if (this.beamHits(a, p)) {
            if (this.beamHitCd <= 0) {
              p.damage(14, this.x, this.y);
              this.beamHitCd = 0.55;
            }
            break;
          }
        }
      }
      if (b.firing <= 0) {
        b.active = false;
        this.world.audio.sfx('alert');
      }
    }
  };

  Boss.prototype.beamHits = function (angle, p) {
    var sx = this.x + Math.cos(angle) * 50;
    var sy = this.y + Math.sin(angle) * 50;
    var len = 1800;
    var ex = sx + Math.cos(angle) * len;
    var ey = sy + Math.sin(angle) * len;
    var dx = ex - sx, dy = ey - sy;
    var t = ((p.x - sx) * dx + (p.y - sy) * dy) / (dx * dx + dy * dy);
    t = JV.clamp(t, 0, 1);
    var px = sx + dx * t, py = sy + dy * t;
    return JV.dist(p.x, p.y, px, py) < p.radius + 14;
  };

  Boss.prototype.summon = function () {
    var p = this.world.player;
    if (!p) return;
    var count = this.phase === 1 ? 3 : (this.phase === 2 ? 4 : 5);
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var x = JV.clamp(p.x + Math.cos(a) * JV.rand(180, 340), this.world.bounds.x + 60, this.world.bounds.x + this.world.bounds.w - 60);
      var y = JV.clamp(p.y + Math.sin(a) * JV.rand(180, 340), this.world.bounds.y + 40, this.world.bounds.y + this.world.bounds.h - 40);
      var type = this.phase === 3 && i === 0 ? 'fleet-rammer' : (i % 2 === 0 ? 'fleet-scout' : 'fleet-raider');
      this.world.spawnPortal(type, x, y, 0.7);
    }
    this.world.log('O nó está replicando unidades. Que eficiente da parte dele.', 'warn');
  };

  Boss.prototype.phaseBurst = function () {
    var n = 26;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      this.world.spawnBullet({
        x: this.x, y: this.y, angle: a, speed: 210,
        team: 'enemy', type: 'fleet-orb', damage: 7, radius: 4.4,
        life: 3.6, color: this.color
      });
    }
    for (var d = 0; d < 14; d++) {
      var da = Math.random() * Math.PI * 2;
      this.world.fx.particles.spawn({
        x: this.x, y: this.y,
        vx: Math.cos(da) * JV.rand(80, 380), vy: Math.sin(da) * JV.rand(80, 380),
        life: JV.rand(0.4, 1), size: JV.rand(1.4, 3.6), color: '#ffd0a0', type: 'shard'
      });
    }
  };

  Boss.prototype.damage = function (amount, sx, sy) {
    if (this.dead || this.invuln > 0 || this.state === 'enter') return;
    E.Enemy.prototype.damage.call(this, amount, sx, sy);
  };

  Boss.prototype.die = function () {
    if (this.dead) return;
    this.dead = true;
    this.world.bigBossDeath(this);
  };

  Boss.prototype.draw = function (ctx) {
    if (this.state === 'enter') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,47,98,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 70 + Math.sin(this.t * 4) * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, this.y);

    // halo
    ctx.globalCompositeOperation = 'lighter';
    var halo = ctx.createRadialGradient(0, 0, 20, 0, 0, 130);
    halo.addColorStop(0, JV.hexToRgba(this.color, 0.22));
    halo.addColorStop(0.5, 'rgba(255,47,98,0.08)');
    halo.addColorStop(1, JV.hexToRgba(this.color, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // anéis externos
    for (var r = 0; r < 3; r++) {
      var rr = 62 + r * 14;
      var dir = r % 2 === 0 ? 1 : -1;
      ctx.save();
      ctx.rotate(this.orbit * dir * (0.5 + r * 0.2));
      ctx.strokeStyle = JV.hexToRgba(this.color, 0.35 - r * 0.08);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0.2, Math.PI * 1.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, rr, Math.PI * 1.3, Math.PI * 1.8);
      ctx.stroke();
      ctx.restore();
    }

    var bossSprite = JV.FleetArt.sprite(this.fleet, 'boss');
    ctx.save();
    ctx.rotate(this.orbit * 0.12);
    ctx.drawImage(bossSprite, -96, -96, 192, 192);
    ctx.restore();

    // dano
    if (this.hit > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,255,255,' + (this.hit * 0.45) + ')';
      ctx.beginPath();
      ctx.arc(0, 0, bossSprite ? 82 : 50, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    // escudo de fase
    if (this.invuln > 0 || this.transition > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(168,244,255,' + (0.35 + Math.sin(this.t * 20) * 0.2) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 56 + Math.sin(this.t * 8) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // feixes
    if (this.beam.active) {
      var arms = this.beam.arms;
      for (var bi = 0; bi < arms; bi++) {
        var ba = this.beam.angle + (bi / arms) * Math.PI * 2;
        var sx = Math.cos(ba) * 50;
        var sy = Math.sin(ba) * 50;
        var ex = Math.cos(ba) * 1600;
        var ey = Math.sin(ba) * 1600;
        ctx.globalCompositeOperation = 'lighter';
        if (this.beam.firing > 0) {
          ctx.strokeStyle = JV.hexToRgba(this.color, 0.8);
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(255,79,123,' + (0.2 + Math.sin(this.t * 18) * 0.12) + ')';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        }
      }
    }

    ctx.restore();
  };

  window.ORION_BOSS = Boss;
})();
