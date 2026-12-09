/* ÓRION — jogador, projéteis, coletáveis e portais */
(function () {
  'use strict';

  var JV = window.JV;
  var MODULES = [
    { id: 'pulse', label: 'PULSO', fire: 'firePulse', color: '#4fe3ff' },
    { id: 'spread', label: 'LEQUE', fire: 'fireSpread', color: '#ffb454' },
    { id: 'lance', label: 'LANÇA', fire: 'fireLance', color: '#c79bff' },
    { id: 'plasma', label: 'PLASMA', fire: 'firePlasma', color: '#6dffb0' },
    { id: 'arc', label: 'ARCO', fire: 'fireArc', color: '#dcfaff' }
  ];
  JV.WEAPON_MODULES = MODULES;
  JV.SHIP_COLORS = { cyan: '#4fe3ff', amber: '#ffb454', violet: '#c79bff', mint: '#6dffb0' };
  JV.FLIGHT_PROFILES = {
    standard: { hull: 100, shield: 100, speed: 1, desc: '100 de casco e 100 de escudo.' },
    agile: { hull: 100, shield: 85, speed: 1.12, desc: '+12% de velocidade, com 85 de escudo.' },
    armored: { hull: 120, shield: 100, speed: 0.91, desc: '120 de casco e 100 de escudo, com −9% de velocidade.' }
  };

  /* ============================ JOGADOR ============================ */

  function Player(world, x, y) {
    this.world = world;
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.angle = -Math.PI / 2;
    this.aim = -Math.PI / 2;
    this.autoAim = true;
    this.aimTarget = null;
    this.radius = 15;
    if (typeof document !== 'undefined' && document.body) document.body.dataset.aim = 'auto';

    var profile = JV.FLIGHT_PROFILES[world.game.flightProfile] || JV.FLIGHT_PROFILES.standard;
    this.hullMax = profile.hull; this.hull = profile.hull;
    this.shieldMax = profile.shield; this.shield = profile.shield;
    this.energyMax = 100; this.energy = 100;
    this.heat = 0;

    this.missiles = 12;
    this.maxMissiles = 24;
    this.overdrive = 0;
    this.odTime = 0;
    this.odMax = 7;

    this.weapon = 'pulse';
    this.weapons = { pulse: false, spread: false, lance: false, plasma: false, arc: false };
    this.weaponCooldowns = { pulse: 0, spread: 0, lance: 0, plasma: 0, arc: 0 };
    this.weaponCount = 0;
    this.superCharge = { pulse: 0, spread: 0, lance: 0, plasma: 0, arc: 0 };
    this.superUntil = Object.create(null);
    this.shipColor = world.game.shipColor || JV.C.cyan;
    this.shipTrim = world.game.shipTrim || 'titanium';
    this.speedMult = profile.speed;
    this.dashRecovery = 1.05;
    this.chillShots = 0;
    this.ricochetShots = 0;
    this.weaponTier = 1;
    this.damageMult = 1;
    this.fireRateMult = 1;
    this.heatMult = 1;
    this.heatDissipation = 32;
    this.ventCd = 0;
    this.ventFlash = 0;
    this.heatWarned = false;
    this.shieldRegenMult = 1;
    this.shieldOnBreak = 0;
    this.deflectChance = 0;
    this.overdriveGain = 1;
    this.pickupRadius = 170;
    this.collector = false;
    this.collectorRange = 0;
    this.xpMult = 1;
    this.drones = [];
    this.droneXpMult = 1;
    this.hullArmor = 0;
    this.cockpitWear = 0;
    this.cockpitImpact = null;
    this.dashCost = 30;
    this.shieldDelay = 3.4;
    this.energyRegen = 1;
    this.missilePower = 0;
    this.serviceHull = 0;
    this.plasmaCapacity = 0;
    this.upgradeCounts = {};

    this.missileCd = 0;
    this.dashCd = 0;
    this.dashTime = 0;
    this.dashAngle = 0;
    this.invuln = 0;
    this.hitFlash = 0;
    this.shieldPulse = 0;
    this.exhaust = 0;
    this.lastDamage = -10;
    this.lastDash = -10;
    this.time = 0;
    this.overheat = false;
    this.dead = false;
    this.touchMode = false;
    this.killsThisLife = 0;
    this._trail = 0;
    this._side = 1;
  }

  Player.prototype.update = function (dt, input) {
    this.time += dt;
    for (var slot = 0; slot < MODULES.length; slot++) {
      var weapon = MODULES[slot].id;
      this.weaponCooldowns[weapon] -= dt;
    }
    this.missileCd -= dt;
    this.dashCd -= dt;
    this.ventCd -= dt;
    this.ventFlash = Math.max(0, this.ventFlash - dt * 4);
    this.invuln -= dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt * 5);
    this.shieldPulse = Math.max(0, this.shieldPulse - dt * 3.2);

    if (this.odTime > 0) {
      this.odTime -= dt;
      if (this.odTime <= 0) {
        this.odTime = 0;
        this.world.log('Overdrive encerrado. Níveis retornando ao nominal.', '');
      }
    }

    var bounds = this.world.bounds;
    var ax = 0, ay = 0;
    var target = null;

    if (input.pointer.type === 'touch' || this.touchMode) {
      this.touchMode = true;
      if (input.pointer.down) {
        target = { x: input.pointer.x + this.world.camX, y: input.pointer.y - 64 + this.world.camY };
      }
    }

    if (target) {
      var dx = target.x - this.x;
      var dy = target.y - this.y;
      var d = Math.hypot(dx, dy);
      if (d > 14) {
        ax = dx / d;
        ay = dy / d;
      }
    } else {
      var axis = input.axis();
      ax = axis.x; ay = axis.y;
    }

    // mira: por padrão, travamento automático no hostil mais próximo.
    // O mouse só volta a mandar quando o Senhor desliga a mira automática com T.
    var pointerFresh = input.pointer.active && (performance.now() - input.pointer.lastMove < 60000);
    var autoTarget = null;
    if (this.autoAim || this.touchMode || !input.pointer.active) {
      var held = this.aimTarget;
      if (held && !held.dead && JV.dist2(this.x, this.y, held.x, held.y) <= 1150 * 1150) {
        autoTarget = held;
      } else {
        autoTarget = this.world.findNearestEnemy(this.x, this.y, 1000);
      }
    }
    if (autoTarget) {
      this.aimTarget = autoTarget;
      var td = Math.sqrt(JV.dist2(this.x, this.y, autoTarget.x, autoTarget.y));
      var lead = Math.min(0.18, td / 1500);
      var tx = autoTarget.x + (autoTarget.vx || 0) * lead;
      var ty = autoTarget.y + (autoTarget.vy || 0) * lead;
      this.aim = JV.angleTo(this.x, this.y, tx, ty);
    } else {
      this.aimTarget = null;
      if (!this.autoAim && pointerFresh && input.pointer.type !== 'touch') {
        this.aim = JV.angleTo(this.x, this.y, input.pointer.x + this.world.camX, input.pointer.y + this.world.camY);
      } else if (!this.autoAim && (ax !== 0 || ay !== 0)) {
        this.aim = Math.atan2(ay, ax);
      }
      // sem alvo e em modo automático: mantém a última direção, sem girar à toa.
    }
    this.angle = JV.angleDamp(this.angle, this.aim, 14, dt);

    // impulso vetorial
    if (this.dashTime > 0) {
      this.dashTime -= dt;
      this.vx = Math.cos(this.dashAngle) * 1480;
      this.vy = Math.sin(this.dashAngle) * 1480;
      this.spawnTrail(dt, true);
      if (this.dashTime <= 0) {
        this.vx *= 0.34;
        this.vy *= 0.34;
      }
    } else {
      if (input.wasPressed('ShiftLeft', 'ShiftRight') && this.dashCd <= 0 && this.energy >= this.dashCost) {
        var mvx = ax, mvy = ay;
        if (mvx === 0 && mvy === 0) { mvx = Math.cos(this.angle); mvy = Math.sin(this.angle); }
        var ml = Math.hypot(mvx, mvy) || 1;
        this.dashAngle = Math.atan2(mvy / ml, mvx / ml);
        this.dashTime = 0.155;
        this.dashCd = this.dashRecovery;
        this.invuln = Math.max(this.invuln, 0.42);
        this.energy -= this.dashCost;
        this.lastDash = this.time;
        this.world.audio.sfx('dash');
        this.world.fx.particles.burst(this.x, this.y, 16, {
          angle: this.dashAngle + Math.PI, spread: 1.1, speedMin: 60, speedMax: 300,
          color: JV.C.cyan, lifeMin: 0.15, lifeMax: 0.4, type: 'spark'
        });
      } else {
        var maxSpeed = 382 * this.speedMult * (this.odTime > 0 ? 1.14 : 1);
        var tvx = ax * maxSpeed;
        var tvy = ay * maxSpeed;
        this.vx = JV.damp(this.vx, tvx, ax || ay ? 11 : 6.5, dt);
        this.vy = JV.damp(this.vy, tvy, ax || ay ? 11 : 6.5, dt);
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.spawnTrail(dt, false);
      }
    }

    if (this.dashTime > 0) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }

    var m = this.radius + 8;
    this.x = JV.clamp(this.x, bounds.x + m, bounds.x + bounds.w - m);
    this.y = JV.clamp(this.y, bounds.y + m, bounds.y + bounds.h - m);

    // escudo / energia
    if (this.time - this.lastDamage > this.shieldDelay && this.shield < this.shieldMax) {
      this.shield = Math.min(this.shieldMax, this.shield + dt * (this.odTime > 0 ? 15 : 9) * this.shieldRegenMult);
    }
    if (this.time - this.lastDash > 0.55 && this.energy < this.energyMax) {
      this.energy = Math.min(this.energyMax, this.energy + dt * (this.odTime > 0 ? 30 : 20) * this.energyRegen);
    }

    // calor
    if (!this.firingThisFrame) {
      this.heat = Math.max(0, this.heat - dt * this.heatDissipation);
    }
    this.firingThisFrame = false;
    if (this.heat > 74 && !this.heatWarned) {
      this.heatWarned = true;
      this.world.audio.sfx('warning');
      this.world.throttledLog('heat-high', 'Térmica acima de 75%. A purga manual é R, Senhor.', 'warn', 8);
    }
    if (this.heat < 60) this.heatWarned = false;
    if (this.overheat && this.heat <= 45) {
      this.overheat = false;
      this.world.log('Dissipação concluída. Canhão liberado.', 'good');
    }

    // purga térmica manual
    if (input.wasPressed('KeyR') && this.ventCd <= 0 && this.heat > 8) {
      var beforeHeat = this.heat;
      var purge = this.overheat ? 42 : 35;
      this.heat = Math.max(0, this.heat - purge);
      this.ventCd = 1.15;
      this.ventFlash = 1;
      if (this.overheat && this.heat <= 58) this.overheat = false;
      this.world.audio.sfx('vent');
      this.world.fx.particles.burst(this.x, this.y, 14, {
        color: '#a8f4ff', speedMin: 20, speedMax: 130, lifeMin: 0.2, lifeMax: 0.55, type: 'smoke'
      });
      this.world.throttledLog('vent', 'Purga térmica: ' + Math.round(beforeHeat) + '% → ' + Math.round(this.heat) + '%.', 'good', 2);
    }

    // disparo primário: no modo automático, dispara sozinho quando há alvo travado
    var wantFire = input.isDown('Space') || input.pointer.down || ((this.autoAim || this.touchMode) && !!this.aimTarget);
    if (wantFire && !this.overheat) {
      this.firePrimary();
    }

    // mísseis
    if ((input.wasPressed('KeyE') || input.wasPressed('KeyF')) || (input.pointer.rightDown && this.missileCd <= 0)) {
      this.fireMissile();
    }

    // overdrive
    if (input.wasPressed('KeyQ') && this.overdrive >= 100 && this.odTime <= 0) {
      this.overdrive = 0;
      this._odReadyNotified = false;
      this.odTime = this.odMax;
      this.world.audio.sfx('overdrive');
      this.world.fx.shocks.add(this.x, this.y, 220, JV.C.amber, 0.8, 3);
      this.world.fx.addFlash(0.12, '255,180,84');
      this.world.hud.announce('OVERDRIVE', 'PROTOCOLO DE COMBATE TOTAL', 'good', 1.6);
      this.world.log('Overdrive autorizado. Tente manter o entusiasmo sob controle, Senhor.', 'good');
    }

    this.collector = false;
    this.collectorRange = 0;
    for (var di = 0; di < this.drones.length; di++) this.drones[di].update(dt);
    this.exhaust = Math.max(0, this.exhaust - dt);
  };

  Player.prototype.toggleAutoAim = function () {
    this.autoAim = !this.autoAim;
    this.aimTarget = null;
    if (document.body) document.body.dataset.aim = this.autoAim ? 'auto' : 'manual';
    this.world.audio.sfx('lock');
    this.world.hud.announce(
      this.autoAim ? 'MIRA AUTOMÁTICA' : 'MIRA MANUAL',
      this.autoAim ? 'TRAVA NO HOSTIL MAIS PRÓXIMO' : 'MOUSE COMANDO',
      this.autoAim ? 'good' : 'warn',
      1.1
    );
    this.world.log(
      this.autoAim
        ? 'Mira automática ativa. O sistema escolhe o alvo; o Senhor só precisa sobreviver.'
        : 'Mira manual ativa. O mouse voltou ao comando — cuidado com a tontura.',
      this.autoAim ? 'good' : 'warn'
    );
  };

  Player.prototype.spawnTrail = function (dt, dash) {
    this._trail -= dt;
    if (this._trail > 0) return;
    this._trail = dash ? 0.012 : 0.035;
    var back = this.angle + Math.PI;
    var ex = this.x + Math.cos(back) * 17;
    var ey = this.y + Math.sin(back) * 17;
    this.world.fx.particles.spawn({
      x: ex + JV.rand(-2, 2), y: ey + JV.rand(-2, 2),
      vx: Math.cos(back) * JV.rand(60, 150) + this.vx * 0.1,
      vy: Math.sin(back) * JV.rand(60, 150) + this.vy * 0.1,
      life: JV.rand(0.12, 0.3),
      size: dash ? 2.2 : 1.5,
      color: this.odTime > 0 ? JV.C.amber : this.shipColor,
      type: 'dot', drag: 3
    });
  };

  Player.prototype.firePulse = function (basic) {
    var count = 1 + Math.min(3, this.weaponTier - 1);
    var step = 0.045;
    var color = this.odTime > 0 ? JV.C.amber : JV.C.cyan;
    var baseDamage = (this.odTime > 0 ? 9.5 : 7) * (basic ? 0.86 : 1.12) * (1 + (this.weaponTier - 1) * 0.08) * this.weaponDamage('pulse');
    for (var i = 0; i < count; i++) {
      var side = count === 1 ? (this._side > 0 ? 1 : -1) : (i - (count - 1) / 2);
      var ang = this.angle + side * step;
      var nx = this.x + Math.cos(this.angle) * 18 - Math.sin(this.angle) * side * 5;
      var ny = this.y + Math.sin(this.angle) * 18 + Math.cos(this.angle) * side * 5;
      this.world.spawnBullet({
        x: nx, y: ny, angle: ang,
        speed: 1080,
        team: 'player',
        type: 'pulse',
        chill: this.chillShots,
        bounces: this.ricochetShots,
        damage: baseDamage,
        radius: 3.2,
        life: 1.3,
        color: color
      });
      this.world.stats.shots += 1;
      this.world.fx.particles.spawn({
        x: nx, y: ny, vx: Math.cos(ang) * 60, vy: Math.sin(ang) * 60,
        life: 0.09, size: 2.4, color: color, type: 'dot'
      });
    }
    this._side *= -1;
    this.vx -= Math.cos(this.angle) * 8;
    this.vy -= Math.sin(this.angle) * 8;
    this.firingThisFrame = true;
    this.world.audio.sfx('laser');

    this.addHeat((this.odTime > 0 ? 3.0 : 4.2) * (1 + (count - 1) * 0.22) * this.heatMult);
    this.weaponCooldowns.pulse = (this.odTime > 0 ? 0.058 : 0.094) * this.fireRateMult;
  };

  Player.prototype.superLimit = function (id) {
    return JV.SuperWeapons.specs[id].limit - (id === 'plasma' ? this.plasmaCapacity : 0);
  };

  Player.prototype.weaponDamage = function (id) {
    return this.damageMult * (1 + (this.upgradeCounts['amplifier_' + id] || 0) * 0.18);
  };

  Player.prototype.firePrimary = function () {
    if (!this.weaponCount) {
      if (this.weaponCooldowns.pulse <= 0) this.firePulse(true);
      return;
    }
    for (var i = 0; i < MODULES.length; i++) {
      var weapon = MODULES[i];
      var id = weapon.id;
      if (!this.weapons[id] || this.weaponCooldowns[id] > 0) continue;
      var shots = this.world.stats.shots;
      this[weapon.fire]();
      if (this.world.stats.shots === shots) continue;
      this.superCharge[id]++;
      if (this.superCharge[id] >= this.superLimit(id)) {
        this.superCharge[id] = 0;
        this.superUntil[id] = this.world.time + 0.9;
        JV.SuperWeapons.fire(this, id);
      }
    }
  };

  Player.prototype.installWeapon = function (weapon) {
    if (this.weapons[weapon]) return;
    this.weapons[weapon] = true;
    this.weaponCount++;
    this.weapon = weapon;
    this.weaponCooldowns[weapon] = 0;
  };

  Player.prototype.weaponLabel = function () {
    if (!this.weaponCount) return 'TIRO BÁSICO';
    return this.weaponCount + (this.weaponCount === 1 ? ' ATAQUE' : ' ATAQUES');
  };

  Player.prototype.addHeat = function (gain) {
    var sharing = 1 + Math.max(0, this.weaponCount - 1) * 0.64;
    this.heat = Math.min(100, this.heat + gain / sharing);
    if (this.heat >= 100 && !this.overheat) {
      this.overheat = true;
      this.world.audio.sfx('overheat');
      this.world.log('Canhão superaquecido. Use R para purgar, Senhor.', 'bad');
    }
  };

  Player.prototype.fireSpread = function () {
    var count = 5 + Math.min(2, this.weaponTier - 1) * 2;
    var base = this.angle;
    var color = this.odTime > 0 ? JV.C.amber : JV.C.cyan;
    var spreadStep = 0.085;
    for (var i = 0; i < count; i++) {
      var a = base + (i - (count - 1) / 2) * spreadStep;
      this.world.spawnBullet({
        x: this.x + Math.cos(base) * 16 - Math.sin(base) * (i - (count - 1) / 2) * 3,
        y: this.y + Math.sin(base) * 16 + Math.cos(base) * (i - (count - 1) / 2) * 3,
        angle: a,
        speed: 920,
        team: 'player',
        type: 'spread',
        chill: this.chillShots,
        bounces: this.ricochetShots,
        damage: (4.2 + (this.weaponTier - 1) * 0.35) * this.weaponDamage('spread'),
        radius: 2.6,
        life: 0.9,
        color: color
      });
      this.world.stats.shots += 1;
    }
    this.world.fx.particles.spawn({
      x: this.x + Math.cos(base) * 18, y: this.y + Math.sin(base) * 18,
      vx: Math.cos(base) * 60, vy: Math.sin(base) * 60,
      life: 0.1, size: 2.6, color: color, type: 'dot'
    });
    this.vx -= Math.cos(base) * 14;
    this.vy -= Math.sin(base) * 14;
    this.firingThisFrame = true;
    this.world.audio.sfx('laser');
    this.addHeat((10.0 + (this.weaponTier - 1) * 1.4) * this.heatMult);
    this.weaponCooldowns.spread = 0.22 * this.fireRateMult;
  };

  Player.prototype.fireLance = function () {
    var count = 1 + Math.min(2, this.weaponTier - 1);
    var pierce = 3 + (this.weaponTier - 1);
    var color = '#c79bff';
    for (var i = 0; i < count; i++) {
      var side = count === 1 ? 0 : (i - (count - 1) / 2);
      var ang = this.angle + side * 0.022;
      var nx = this.x + Math.cos(ang) * 20 - Math.sin(ang) * side * 7;
      var ny = this.y + Math.sin(ang) * 20 + Math.cos(ang) * side * 7;
      this.world.spawnBullet({
        x: nx, y: ny, angle: ang,
        speed: 1500,
        team: 'player',
        type: 'lance',
        chill: this.chillShots,
        damage: (22 + (this.weaponTier - 1) * 2.5) * this.weaponDamage('lance'),
        radius: 4.2,
        life: 1.35,
        color: color,
        pierce: pierce
      });
      this.world.stats.shots += 1;
      this.world.fx.particles.burst(nx, ny, 8, {
        angle: ang + Math.PI, spread: 1.1, speedMin: 40, speedMax: 180,
        color: color, lifeMin: 0.12, lifeMax: 0.3, type: 'spark'
      });
    }
    this.vx -= Math.cos(this.angle) * 12;
    this.vy -= Math.sin(this.angle) * 12;
    this.firingThisFrame = true;
    this.world.audio.sfx('laser');
    this.addHeat((13.0 + (this.weaponTier - 1) * 1.6) * this.heatMult);
    this.weaponCooldowns.lance = 0.34 * this.fireRateMult;
  };

  Player.prototype.firePlasma = function () {
    var count = 1 + Math.min(2, this.weaponTier - 1);
    var color = '#6dffb0';
    for (var i = 0; i < count; i++) {
      var side = count === 1 ? 0 : (i - (count - 1) / 2);
      var ang = this.angle + side * 0.075;
      var nx = this.x + Math.cos(ang) * 16 - Math.sin(ang) * side * 8;
      var ny = this.y + Math.sin(ang) * 16 + Math.cos(ang) * side * 8;
      this.world.spawnBullet({
        x: nx, y: ny, angle: ang,
        speed: 600 + (this.weaponTier - 1) * 40,
        team: 'player',
        type: 'plasma',
        damage: (18 + (this.weaponTier - 1) * 4.5) * this.weaponDamage('plasma'),
        radius: 7,
        life: 2.0,
        splash: 52 + (this.weaponTier - 1) * 8,
        color: color
      });
      this.world.stats.shots += 1;
      this.world.fx.particles.burst(nx, ny, 5, {
        angle: ang, spread: 0.35, speedMin: 20, speedMax: 90,
        color: color, lifeMin: 0.15, lifeMax: 0.35
      });
    }
    this.vx -= Math.cos(this.angle) * 10;
    this.vy -= Math.sin(this.angle) * 10;
    this.firingThisFrame = true;
    this.world.audio.sfx('plasma');
    this.addHeat((9.0 + (this.weaponTier - 1) * 1.5) * this.heatMult);
    this.weaponCooldowns.plasma = (0.62 - (this.weaponTier - 1) * 0.035) * this.fireRateMult;
  };

  Player.prototype.fireArc = function () {
    var jumps = 2 + this.weaponTier;
    var from = { x: this.x, y: this.y };
    var points = [{ x: this.x + Math.cos(this.angle) * 18, y: this.y + Math.sin(this.angle) * 18 }];
    var used = [];
    var hitAny = false;
    for (var step = 0; step < jumps; step++) {
      var best = null, bestD = 900 * 900;
      for (var i = 0; i < this.world.enemies.length; i++) {
        var e = this.world.enemies[i];
        if (!e || e.dead || used.indexOf(e) >= 0) continue;
        var d = JV.dist2(from.x, from.y, e.x, e.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (!best) break;
      used.push(best);
      points.push({ x: best.x, y: best.y });
      var dmg = (9 + this.weaponTier * 3) * this.weaponDamage('arc') * Math.pow(0.82, step);
      best.damage(dmg, from.x, from.y);
      this.world.fx.particles.burst(best.x, best.y, 7, {
        color: '#a8f4ff', speedMin: 20, speedMax: 130, lifeMin: 0.12, lifeMax: 0.3
      });
      hitAny = true;
      from = { x: best.x, y: best.y };
    }
    if (!hitAny) return;
    this.world.bolts.push({ points: points, life: 0.28, maxLife: 0.28, color: '#a8f4ff' });
    this.world.stats.shots += 1;
    this.world.stats.hits += 1;
    this.firingThisFrame = true;
    this.world.audio.sfx('arc');
    this.addHeat((8.0 + this.weaponTier * 1.2) * this.heatMult);
    this.weaponCooldowns.arc = 0.85 * this.fireRateMult;
  };

  Player.prototype.fireMissile = function () {
    if (this.missileCd > 0) return;
    if (this.missiles <= 0) {
      this.world.throttledLog('missiles-empty', 'Sem mísseis. A engenharia não acompanha a sua cadência.', 'warn', 4);
      return;
    }
    this.missiles -= 1;
    this.missileCd = 0.5;
    var target = this.world.findNearestEnemy(this.x, this.y, 1400);
    var ang = target ? JV.angleTo(this.x, this.y, target.x, target.y) : this.angle;
    this.world.spawnBullet({
      x: this.x + Math.cos(ang) * 14,
      y: this.y + Math.sin(ang) * 14,
      angle: ang,
      speed: 420,
      team: 'player',
      type: 'missile',
      damage: 44 + this.missilePower * 12,
      radius: 5,
      life: 3.4,
      homing: target ? 3.6 : 0,
      target: target,
      splash: 66 + this.missilePower * 12,
      color: JV.C.amber
    });
    this.world.stats.shots += 1;
    this.world.audio.sfx('missile');
    this.world.fx.particles.burst(this.x + Math.cos(ang) * 12, this.y + Math.sin(ang) * 12, 8, {
      angle: ang + Math.PI, spread: 1.2, speedMin: 40, speedMax: 180,
      color: '#ffd9a0', lifeMin: 0.12, lifeMax: 0.3, type: 'spark'
    });
    this.world.log('Míssil liberado. Alvo adquirido.', '');
  };

  Player.prototype.addOverdrive = function (amount) {
    if (this.odTime > 0) return;
    this.overdrive = Math.min(100, this.overdrive + amount * this.overdriveGain);
    if (this.overdrive >= 100 && !this._odReadyNotified) {
      this._odReadyNotified = true;
      this.world.log('Overdrive disponível. Pressione Q quando tiver coragem.', 'good');
      this.world.audio.sfx('lock');
    }
  };

  Player.prototype.addDrone = function (kind) {
    if (!JV.AllyDrone) return false;
    if (this.hasDrone(kind)) return false;
    if (this.drones.length >= 15) return false;
    this.drones.push(new JV.AllyDrone(this.world, this, kind, this.drones.length));
    var d = this.drones[this.drones.length - 1];
    this.world.fx.shocks.add(d.x, d.y, 64, '#e6fdff', 0.55, 2);
    this.world.fx.texts.add(d.x, d.y - 28, 'DRONE', '#a8f4ff', 11);
    this.world.log('Drone ' + this.droneName(kind) + ' acoplado.', 'good');
    return true;
  };

  Player.prototype.hasDrone = function (kind) {
    for (var i = 0; i < this.drones.length; i++) {
      if (this.drones[i].kind === kind) return true;
    }
    return false;
  };

  Player.prototype.getDrone = function (kind) {
    for (var i = 0; i < this.drones.length; i++) {
      if (this.drones[i].kind === kind) return this.drones[i];
    }
    return null;
  };

  Player.prototype.addOrUpgradeDrone = function (kind) {
    var d = this.getDrone(kind);
    if (!d) return this.addDrone(kind);
    if (!d.upgrade()) return false;
    this.world.fx.texts.add(d.x, d.y - 42, 'NV ' + d.level, d.color, 13);
    this.world.log('Drone ' + this.droneName(kind) + ' atingiu o nível ' + d.level + '.', 'good');
    return true;
  };

  Player.prototype.droneName = function (kind) {
    var special = JV.DroneSupport.registry[kind];
    if (special) return special[0].toLowerCase();
    return kind === 'combat' ? 'de combate' : (kind === 'shield' ? 'de escudo' : (kind === 'repair' ? 'de reparo' : (kind === 'laser' ? 'de laser' : (kind === 'missile' ? 'de mísseis' : 'coletor'))));
  };

  Player.prototype.droneLevelTotal = function () {
    var total = 0;
    for (var i = 0; i < this.drones.length; i++) total += this.drones[i].level || 1;
    return total;
  };

  Player.prototype.drawDrones = function (ctx) {
    for (var i = 0; i < this.drones.length; i++) this.drones[i].draw(ctx);
  };

  Player.prototype.reactToImpact = function (kind, sourceX, strength) {
    var now = this.world.time;
    if (kind === 'shield' && this.cockpitImpact && this.cockpitImpact.until > now) return;
    var offset = Number.isFinite(sourceX) ? sourceX - this.x : 0;
    this.cockpitImpact = {
      kind: kind,
      direction: offset < -6 ? 'left' : offset > 6 ? 'right' : 'front',
      until: now + (kind === 'shield' ? 0.32 : strength >= 22 ? 0.67 : 0.51)
    };
  };

  Player.prototype.damage = function (amount, sx, sy) {
    if (this.dead || this.invuln > 0) return false;

    if (this.shield > 0 && this.deflectChance > 0 && Math.random() < this.deflectChance) {
      this.shieldPulse = 1;
      this.reactToImpact('shield', sx, 0);
      this.world.audio.sfx('shieldHit');
      this.world.fx.shocks.add(this.x, this.y, 36, JV.C.cyanSoft, 0.3, 1.5);
      this.world.fx.texts.add(this.x + JV.rand(-8, 8), this.y - 32, 'DEFLECT', JV.C.cyanSoft, 9);
      return true;
    }

    var absorbed = 0;
    if (this.shield > 0) {
      absorbed = Math.min(this.shield, amount);
      this.shield -= absorbed;
      amount -= absorbed;
      this.shieldPulse = 1;
      this.world.audio.sfx('shieldHit');
      this.world.fx.shocks.add(this.x, this.y, 46, JV.C.cyanSoft, 0.35, 1.4);
      if (this.shield <= 0) {
        this.world.log('Escudo colapsado. O casco agora é a única linha de defesa.', 'bad');
        if (this.shieldOnBreak > 0) {
          var blastR = 120 + this.shieldOnBreak * 35;
          var blastDmg = 18 + this.shieldOnBreak * 12;
          this.world.fx.shocks.add(this.x, this.y, blastR, JV.C.cyanSoft, 0.7, 3);
          this.world.fx.addFlash(0.18, '120,220,255');
          for (var bi = 0; bi < this.world.enemies.length; bi++) {
            var be = this.world.enemies[bi];
            if (!be.dead && JV.dist(this.x, this.y, be.x, be.y) < blastR + be.radius) {
              be.damage(blastDmg, this.x, this.y);
            }
          }
          this.world.log('Escudo reativo: onda de choque liberada.', 'good');
        }
      }
    }
    var hullDamage = amount * (1 - Math.min(0.52, this.hullArmor));
    if (hullDamage > 0) {
      this.hull = Math.max(0, this.hull - hullDamage);
      this.cockpitWear = JV.clamp(this.cockpitWear + hullDamage / this.hullMax, 0, 1);
      this.reactToImpact('hit', sx, hullDamage);
      this.hitFlash = 1;
      this.world.audio.sfx('hullHit');
      this.world.fx.addFlash(0.16, '255,79,123');
      this.world.fx.addShake(0.32);
      this.world.fx.particles.burst(this.x, this.y, 14, {
        color: JV.C.magenta, speedMin: 40, speedMax: 200, lifeMin: 0.2, lifeMax: 0.5
      });
    }
    if (!hullDamage && absorbed > 0) this.reactToImpact('shield', sx, absorbed);
    this.world.stats.damageTaken += absorbed + hullDamage;
    this.lastDamage = this.time;
    this.invuln = 0.62;
    if (sx !== undefined) {
      var push = Math.atan2(this.y - sy, this.x - sx);
      this.vx += Math.cos(push) * 110;
      this.vy += Math.sin(push) * 110;
    }
    if (this.hull <= 0 && !this.dead) {
      this.dead = true;
      this.world.onPlayerDeath();
    }
    return true;
  };

  Player.prototype.weaponColor = function () {
    return this.weapon === 'lance' ? '#c79bff' :
      (this.weapon === 'plasma' ? '#6dffb0' :
        (this.weapon === 'arc' ? '#a8f4ff' :
          (this.weapon === 'spread' ? '#ffbe5a' : JV.C.cyan)));
  };

  Player.prototype.drawWeaponMounts = function (ctx) {
    if (this.weaponTier <= 1) return;
    var pairs = this.weaponTier - 1;
    var col = this.weaponColor();
    ctx.save();
    for (var p = 0; p < pairs; p++) {
      for (var side = -1; side <= 1; side += 2) {
        var x = -12 + p * 9;
        var y = side * (23 + p * 5);
        ctx.fillStyle = 'rgba(12, 30, 40, 0.96)';
        ctx.strokeStyle = 'rgba(168, 244, 255, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 4);
        ctx.lineTo(x + 5, y - 4);
        ctx.lineTo(x + 8, y);
        ctx.lineTo(x + 5, y + 4);
        ctx.lineTo(x - 5, y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1d4654';
        ctx.fillRect(x + 5, y - 1.6, 13, 3.2);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = JV.hexToRgba(col, 0.95);
        ctx.beginPath();
        ctx.arc(x + 18, y, 2.2 + Math.sin(this.time * 6 + p) * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  };

  Player.prototype.draw = function (ctx) {
    var t = this.time;
    var skin = this.weaponCount ? this.weapon : 'player';
    var shipSprite = JV.Assets.get('ship-' + skin) || JV.Assets.get('ship-player');

    // halo da nave para destacá-la do campo
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var shipGlow = ctx.createRadialGradient(this.x, this.y, 4, this.x, this.y, shipSprite ? 54 : 30);
    shipGlow.addColorStop(0, 'rgba(168,244,255,0.10)');
    shipGlow.addColorStop(0.55, JV.hexToRgba(this.shipColor, 0.11));
    shipGlow.addColorStop(1, JV.hexToRgba(this.shipColor, 0));
    ctx.fillStyle = shipGlow;
    ctx.beginPath();
    ctx.arc(this.x, this.y, shipSprite ? 54 : 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // aura de escudo
    if (this.shield > 0) {
      var sk = this.shield / this.shieldMax;
      var ringR = shipSprite ? 46 : 27;
      var ringR2 = shipSprite ? 52 : 33;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(121,200,255,' + (0.18 + sk * 0.26 + this.shieldPulse * 0.4).toFixed(3) + ')';
      ctx.lineWidth = 1.8 + this.shieldPulse * 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, ringR + Math.sin(t * 3) * 1.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = JV.hexToRgba(this.shipColor, 0.28);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.x, this.y, ringR2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // impacto de escudo (sprite opcional)
    var shieldFx = JV.Assets.get('fx-shield-impact');
    if (shieldFx && this.shieldPulse > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, this.shieldPulse * 0.8);
      ctx.drawImage(shieldFx, this.x - 52, this.y - 52, 104, 104);
      ctx.restore();
    }

    // anel térmico visível no campo
    var heatR = shipSprite ? 60 : 38;
    var hk = JV.clamp(this.heat / 100, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(79,227,255,0.10)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, heatR, 0, Math.PI * 2);
    ctx.stroke();
    if (hk > 0.01) {
      var heatRgb = hk > 0.8 ? '255,79,123' : (hk > 0.55 ? '255,180,84' : '79,227,255');
      ctx.strokeStyle = 'rgba(' + heatRgb + ',' + (0.55 + Math.sin(t * 6) * 0.15).toFixed(3) + ')';
      ctx.lineWidth = this.overheat ? 4 : 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, heatR, -Math.PI / 2, -Math.PI / 2 + hk * Math.PI * 2);
      ctx.stroke();
    }
    if (this.overheat) {
      ctx.strokeStyle = 'rgba(255,79,123,' + (0.55 + Math.sin(t * 12) * 0.25).toFixed(3) + ')';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.x, this.y, heatR + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,79,123,0.95)';
      ctx.font = '700 9px "Cascadia Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PURGA [R]', this.x, this.y - heatR - 9);
    } else if (this.heat > 60) {
      ctx.fillStyle = 'rgba(255,180,84,0.82)';
      ctx.font = '7px "Cascadia Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CALOR ' + Math.round(this.heat) + '%', this.x, this.y - heatR - 7);
    }
    if (this.ventFlash > 0) {
      ctx.strokeStyle = 'rgba(168,244,255,' + (this.ventFlash * 0.65).toFixed(3) + ')';
      ctx.lineWidth = 2 + this.ventFlash * 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, heatR + (1 - this.ventFlash) * 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // assinatura do drone de escudo
    if (this.hasDrone('shield')) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(121,200,255,0.20)';
      ctx.setLineDash([4, 7]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 68 + Math.sin(t * 2) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, this.y);

    // chama do motor
    var thrust = 0.6 + Math.min(1, Math.hypot(this.vx, this.vy) / 380) * 0.7 + (this.odTime > 0 ? 0.5 : 0);
    var flick = 0.85 + Math.random() * 0.3;
    var flameTail = shipSprite ? -34 : -16;
    var flameLen = shipSprite ? 42 : 26;
    ctx.save();
    ctx.rotate(this.angle);
    ctx.globalCompositeOperation = 'lighter';
    var flame = ctx.createLinearGradient(flameTail, 0, flameTail - flameLen * thrust * flick, 0);
    flame.addColorStop(0, 'rgba(180,240,255,0.95)');
    flame.addColorStop(0.35, JV.hexToRgba(this.shipColor, 0.75));
    flame.addColorStop(1, JV.hexToRgba(this.shipColor, 0));
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(flameTail + 1, -3.4);
    ctx.lineTo(flameTail - flameLen * thrust * flick, 0);
    ctx.lineTo(flameTail + 1, 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // corpo
    ctx.rotate(this.angle);
    if (shipSprite) {
      var stage = JV.FleetArt.stage(this.world.level);
      shipSprite = JV.FleetArt.evolve(shipSprite, 'ship-' + skin, stage, this.shipColor, this.shipTrim, false);
      var shipSize = 84 + stage * 5;
      ctx.drawImage(shipSprite, -shipSize / 2, -shipSize / 2, shipSize, shipSize);
    } else {
      ctx.scale(1.12, 1.12);
      var hullGrad = ctx.createLinearGradient(-16, -12, 18, 10);
    hullGrad.addColorStop(0, '#4c7c8d');
    hullGrad.addColorStop(0.45, '#c7e9f3');
    hullGrad.addColorStop(0.7, '#7fb9c9');
    hullGrad.addColorStop(1, '#2f5563');
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = 'rgba(10,30,40,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(5, 5.2);
    ctx.lineTo(-7, 10.5);
    ctx.lineTo(-4.5, 4);
    ctx.lineTo(-15, 3);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-15, -3);
    ctx.lineTo(-4.5, -4);
    ctx.lineTo(-7, -10.5);
    ctx.lineTo(5, -5.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(168,244,255,0.38)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(10,30,40,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // painel central escuro
    ctx.fillStyle = 'rgba(6,26,34,0.92)';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(2, 3.2);
    ctx.lineTo(-7, 2.2);
    ctx.lineTo(-7, -2.2);
    ctx.lineTo(2, -3.2);
    ctx.closePath();
    ctx.fill();

    // cockpit
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var cock = ctx.createRadialGradient(4, 0, 0, 4, 0, 5.2);
    cock.addColorStop(0, 'rgba(220,255,255,0.95)');
    cock.addColorStop(0.5, 'rgba(79,227,255,0.75)');
    cock.addColorStop(1, 'rgba(79,227,255,0)');
    ctx.fillStyle = cock;
    ctx.beginPath();
    ctx.ellipse(4, 0, 5.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // acentos dourados
    ctx.strokeStyle = 'rgba(255,180,84,0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, 6.6); ctx.lineTo(-6, 8.4);
    ctx.moveTo(-2, -6.6); ctx.lineTo(-6, -8.4);
    ctx.stroke();

    // canhões
    ctx.fillStyle = '#1d4654';
    ctx.fillRect(8, -6.4, 7, 1.8);
    ctx.fillRect(8, 4.6, 7, 1.8);
      ctx.fillStyle = 'rgba(79,227,255,0.85)';
      ctx.fillRect(14.2, -6.2, 1.4, 1.4);
      ctx.fillRect(14.2, 4.8, 1.4, 1.4);
    }

    this.drawWeaponMounts(ctx);

    // dano
    if (this.hitFlash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,120,150,' + (this.hitFlash * 0.5).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(0, 0, shipSprite ? 30 : 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // overdrive
    if (this.odTime > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,180,84,' + (0.4 + Math.sin(t * 9) * 0.15).toFixed(3) + ')';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 24 + Math.sin(t * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  /* ============================ PROJÉTEIS ============================ */

  function Bullet(world, o) {
    this.world = world;
    this.x = o.x; this.y = o.y;
    this.angle = o.angle;
    this.speed = o.speed;
    this.vx = Math.cos(o.angle) * o.speed;
    this.vy = Math.sin(o.angle) * o.speed;
    this.team = o.team || 'enemy';
    this.type = o.type || 'enemy';
    this.damage = o.damage || 5;
    this.radius = o.radius || 4;
    this.life = o.life || 2.2;
    this.maxLife = this.life;
    this.color = o.color || JV.C.magenta;
    this.homing = o.homing || 0;
    this.target = o.target || null;
    this.splash = o.splash || 0;
    this.pierce = o.pierce || 0;
    this.bounces = o.bounces || 0;
    this.chill = o.chill || 0;
    this.superShot = Boolean(o.superShot);
    this.hitTargets = [];
    this.dead = false;
    this._trail = 0;
    this.spin = JV.rand(0, Math.PI * 2);
  }

  Bullet.prototype.update = function (dt) {
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }

    if (this.homing > 0 && this.target && !this.target.dead) {
      var want = JV.angleTo(this.x, this.y, this.target.x, this.target.y);
      this.angle = JV.angleDamp(this.angle, want, this.homing, dt);
      var sp = Math.min(760, this.speed + 520 * dt);
      this.speed = sp;
      this.vx = Math.cos(this.angle) * sp;
      this.vy = Math.sin(this.angle) * sp;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.spin += dt * 8;

    if (this.type === 'missile' || this.type === 'ally-missile') {
      this._trail -= dt;
      if (this._trail <= 0) {
        this._trail = 0.022;
        this.world.fx.particles.spawn({
          x: this.x - this.vx * 0.012, y: this.y - this.vy * 0.012,
          vx: JV.rand(-30, 30), vy: JV.rand(-30, 30),
          life: JV.rand(0.2, 0.45), size: JV.rand(1.4, 2.8),
          color: Math.random() < 0.4 ? '#fff2d0' : '#ff9c40', type: 'dot', drag: 1.4
        });
      }
    } else if (this.type === 'plasma' || this.type === 'ally-plasma') {
      this._trail -= dt;
      if (this._trail <= 0) {
        this._trail = 0.045;
        this.world.fx.particles.spawn({
          x: this.x - this.vx * 0.01, y: this.y - this.vy * 0.01,
          vx: JV.rand(-18, 18), vy: JV.rand(-18, 18),
          life: JV.rand(0.18, 0.38), size: JV.rand(1.6, 3.2),
          color: '#9dffd0', type: 'dot', drag: 1.2
        });
      }
    }

    var b = this.world.bounds;
    if (this.x < b.x - 80 || this.x > b.x + b.w + 80 || this.y < b.y - 80 || this.y > b.y + b.h + 80) {
      this.dead = true;
    }
  };

  Bullet.prototype.draw = function (ctx) {
    var k = Math.min(1, this.life / 0.2);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    var spr = null;
    if (this.type === 'pulse') spr = JV.Assets.get('projectile-pulse');
    else if (this.type === 'missile' || this.type === 'ally-missile') spr = JV.Assets.get('projectile-missile');
    else if (this.type === 'spread') spr = JV.Assets.get('projectile-spread');
    else if (this.type === 'lance' || this.type === 'ally-lance') spr = JV.Assets.get('projectile-lance');
    else if (this.type === 'plasma' || this.type === 'ally-plasma') spr = JV.Assets.get('projectile-plasma');
    else if (this.type === 'enemy' || this.type === 'boss') spr = JV.Assets.get('projectile-enemy');
    if (spr) {
      var size = this.type === 'pulse' ? 20 : ((this.type === 'missile' || this.type === 'ally-missile') ? 22 : ((this.type === 'lance' || this.type === 'ally-lance') ? 38 : ((this.type === 'plasma' || this.type === 'ally-plasma') ? 28 : 16)));
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = k;
      if (this.superShot) size *= 1.9;
      ctx.drawImage(spr, -size / 2, -size / 2, size, size);
      ctx.restore();
      return;
    }

    if (this.type === 'pulse') {
      ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createLinearGradient(-10, 0, 10, 0);
      g.addColorStop(0, JV.hexToRgba(this.color, 0));
      g.addColorStop(0.55, JV.hexToRgba(this.color, 0.8 * k));
      g.addColorStop(1, 'rgba(255,255,255,' + (0.95 * k) + ')');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-2, -3.1);
      ctx.lineTo(9, 0);
      ctx.lineTo(-2, 3.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * k) + ')';
      ctx.fillRect(3, -1.1, 4, 2.2);
    } else if (this.type === 'missile' || this.type === 'ally-missile') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,180,84,' + (0.85 * k) + ')';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-4, 3.2);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-4, -3.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * k) + ')';
      ctx.fillRect(2, -0.7, 3, 1.4);
    } else if (this.type === 'super-ray') {
      ctx.globalCompositeOperation = 'lighter';
      var ray = ctx.createLinearGradient(-23, 0, 11, 0);
      ray.addColorStop(0, JV.hexToRgba(this.color, 0));
      ray.addColorStop(0.65, JV.hexToRgba(this.color, k));
      ray.addColorStop(1, '#ffffff');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(-23, 0);
      ctx.lineTo(1, -this.radius - 1);
      ctx.lineTo(11, 0);
      ctx.lineTo(1, this.radius + 1);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'laser' || this.type === 'hostile-rail') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = JV.hexToRgba(this.color, 0.8 * k);
      ctx.fillRect(-16, -1.2, 32, 2.4);
    } else if (this.type === 'spread') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = JV.hexToRgba(this.color, 0.9 * k);
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, 2.4);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-4, -2.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * k) + ')';
      ctx.fillRect(1, -0.7, 3, 1.4);
    } else if (this.type === 'lance' || this.type === 'ally-lance') {
      ctx.globalCompositeOperation = 'lighter';
      var lg = ctx.createLinearGradient(-26, 0, 20, 0);
      lg.addColorStop(0, JV.hexToRgba(this.color, 0));
      lg.addColorStop(0.35, JV.hexToRgba(this.color, 0.82 * k));
      lg.addColorStop(0.8, 'rgba(255,255,255,' + (0.95 * k) + ')');
      lg.addColorStop(1, JV.hexToRgba(this.color, 0));
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(-26, -3.4);
      ctx.lineTo(20, 0);
      ctx.lineTo(-26, 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * k) + ')';
      ctx.fillRect(-12, -1, 26, 2);
    } else if (this.type === 'ally') {
      ctx.globalCompositeOperation = 'lighter';
      var ag = ctx.createRadialGradient(0, 0, 0, 0, 0, 11);
      ag.addColorStop(0, 'rgba(255,255,255,' + (0.95 * k) + ')');
      ag.addColorStop(0.35, JV.hexToRgba(this.color, 0.8 * k));
      ag.addColorStop(1, JV.hexToRgba(this.color, 0));
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = JV.hexToRgba(this.color, k);
      ctx.beginPath();
      ctx.moveTo(7, 0); ctx.lineTo(-4, 3.2); ctx.lineTo(-4, -3.2);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'plasma' || this.type === 'ally-plasma') {
      ctx.globalCompositeOperation = 'lighter';
      var pg = ctx.createRadialGradient(0, 0, 0, 0, 0, 22);
      pg.addColorStop(0, 'rgba(255,255,255,' + (0.95 * k) + ')');
      pg.addColorStop(0.22, JV.hexToRgba(this.color, 0.92 * k));
      pg.addColorStop(0.62, JV.hexToRgba(this.color, 0.28 * k));
      pg.addColorStop(1, JV.hexToRgba(this.color, 0));
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,255,245,' + (0.6 * k) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 9 + Math.sin(this.spin * 2) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius * 2.6);
      glow.addColorStop(0, 'rgba(255,255,255,' + (0.9 * k) + ')');
      glow.addColorStop(0.35, JV.hexToRgba(this.color, 0.8 * k));
      glow.addColorStop(1, JV.hexToRgba(this.color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = JV.hexToRgba(this.color, 0.95 * k);
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * k) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 2, this.spin, this.spin + Math.PI * 1.3);
      ctx.stroke();
    }
    ctx.restore();
  };

  /* ============================ COLETÁVEIS ============================ */

  var PICKUP_INFO = {
    hull: { color: '#6dffb0', glyph: '+', label: 'CASCO' },
    shield: { color: '#79c8ff', glyph: '◈', label: 'ESCUDO' },
    missile: { color: '#ffb454', glyph: '▲', label: 'MÍSSEIS' },
    ammo: { color: '#ffb454', glyph: '▮', label: 'MUNIÇÃO' },
    xp: { color: '#9ff2ff', glyph: '✦', label: 'XP' },
    overdrive: { color: '#c79bff', glyph: 'ϟ', label: 'OVERDRIVE' },
    energy: { color: '#ffdd78', glyph: '▰', label: 'CÉLULA DE ENERGIA' },
    coolant: { color: '#8adfff', glyph: '✳', label: 'FLUIDO TÉRMICO' }
  };
  MODULES.forEach(function (weapon) {
    PICKUP_INFO['module-' + weapon.id] = {
      color: weapon.color, glyph: '◆', label: weapon.label, weapon: weapon.id
    };
  });

  function Pickup(world, x, y, type) {
    this.world = world;
    this.x = x; this.y = y;
    this.type = type;
    this.radius = 13;
    this.recovery = null;
    this.value = 1;
    this.bob = Math.random() * Math.PI * 2;
    this.vx = JV.rand(-20, 20);
    this.vy = JV.rand(-20, 20);
    this.dead = false;
    this.info = PICKUP_INFO[type] || PICKUP_INFO.hull;
  }

  Pickup.prototype.update = function (dt) {
    this.bob += dt * 2.4;
    var p = this.world.player;
    if (!p || p.dead) return;
    var d = JV.dist(this.x, this.y, p.x, p.y);
    if (this.world.waveState === 'salvage') {
      if (!this.recovery) {
        this.recovery = { x: this.x, y: this.y, time: 0, duration: JV.clamp(0.36 + d / 1350, 0.36, 1.7) };
      }
      var recovery = this.recovery;
      recovery.time = Math.min(recovery.duration, recovery.time + dt);
      var progress = recovery.time / recovery.duration;
      // A trajetória termina na posição atual da nave, mesmo durante o impulso.
      this.x = JV.lerp(recovery.x, p.x, progress * progress);
      this.y = JV.lerp(recovery.y, p.y, progress * progress);
      return;
    }
    var magnet = Math.max(p.pickupRadius || 170, p.collectorRange);
    if (this.type === 'xp') magnet = Math.max(magnet, p.collector ? 430 : 250);
    if (d < magnet) {
      var a = JV.angleTo(this.x, this.y, p.x, p.y);
      var pull = (1 - d / magnet) * 620;
      this.vx += Math.cos(a) * pull * dt;
      this.vy += Math.sin(a) * pull * dt;
    }
    this.vx *= Math.exp(-1.4 * dt);
    this.vy *= Math.exp(-1.4 * dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.world.keepInBounds(this);
  };

  Pickup.prototype.draw = function (ctx) {
    var t = this.world.time;
    var y = this.y + Math.sin(this.bob) * 2.4;
    var pulse = 0.75 + Math.sin(t * 4 + this.bob) * 0.25;
    ctx.save();
    ctx.translate(this.x, y);
    if (this.recovery && !JV.reducedMotion) {
      var player = this.world.player;
      var direction = JV.angleTo(this.x, this.y, player.x, player.y);
      ctx.strokeStyle = JV.hexToRgba(this.info.color, 0.4);
      ctx.lineWidth = this.type === 'xp' ? 1.4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-Math.cos(direction) * 23, -Math.sin(direction) * 23);
      ctx.stroke();
    }

    if (this.type === 'xp') {
      ctx.globalCompositeOperation = 'lighter';
      var xpGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, 14);
      xpGlow.addColorStop(0, 'rgba(159,242,255,' + (0.34 * pulse).toFixed(3) + ')');
      xpGlow.addColorStop(1, 'rgba(159,242,255,0)');
      ctx.fillStyle = xpGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      var crystal = JV.Assets.get('pickup-xp');
      if (crystal) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(crystal, -10, -10, 20, 20);
        ctx.restore();
        return;
      }
      ctx.fillStyle = 'rgba(159,242,255,' + (0.85 * pulse).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(0, 4.6);
      ctx.lineTo(-7, 0);
      ctx.lineTo(0, -4.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
      ctx.restore();
      return;
    }

    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
    glow.addColorStop(0, JV.hexToRgba(this.info.color, 0.35 * pulse));
    glow.addColorStop(1, JV.hexToRgba(this.info.color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    var spr = this.info.weapon ? JV.Assets.get('weapon-' + this.info.weapon) : JV.Assets.get('pickup-' + this.type);
    if (spr) {
      var size = this.info.weapon ? 42 : 36;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(spr, -size / 2, -size / 2, size, size);
      ctx.restore();
      return;
    }

    ctx.rotate(Math.PI / 6);
    ctx.strokeStyle = JV.hexToRgba(this.info.color, 0.9);
    ctx.lineWidth = 1.4;
    ctx.fillStyle = 'rgba(4,18,24,0.85)';
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * Math.PI * 2;
      var px = Math.cos(a) * 11, py = Math.sin(a) * 11;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-Math.PI / 6);

    ctx.fillStyle = this.info.color;
    ctx.font = '700 12px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.info.glyph, 0, 0.5);
    ctx.restore();
  };

  /* ============================ PORTAIS ============================ */

  var PORTAL_COLORS = {
    drone: '#ff4f7b',
    interceptor: '#ff8a5c',
    bomber: '#ffb454',
    turret: '#9a7bff',
    scout: '#ff9f65', lancer: '#ff7ae0', carrier: '#ffcf78',
    boss: '#ff2f62'
  };

  function Portal(world, x, y, type, dur) {
    this.world = world;
    this.x = x; this.y = y;
    this.type = type;
    this.t = 0;
    this.dur = dur || (type === 'boss' ? 2.1 : 0.85);
    var fleetPortal = type === 'boss' || type.indexOf('fleet-') === 0;
    this.color = fleetPortal ? world.fleet.light : (PORTAL_COLORS[type] || '#ff4f7b');
    this.dead = false;
    this.spawned = false;
  }

  Portal.prototype.update = function (dt) {
    this.t += dt;
    if (!this.spawned && this.t >= this.dur) {
      this.spawned = true;
      this.world.instantiateEnemy(this.type, this.x, this.y);
      this.world.audio.sfx('alert');
      this.world.fx.shocks.add(this.x, this.y, 70, this.color, 0.45, 2);
    }
    if (this.t >= this.dur + 0.25) this.dead = true;
  };

  Portal.prototype.draw = function (ctx) {
    var k = JV.clamp(this.t / this.dur, 0, 1);
    var r = 8 + k * 30;
    var alpha = this.spawned ? Math.max(0, 1 - (this.t - this.dur) / 0.25) : 0.5 + k * 0.5;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = JV.hexToRgba(this.color, alpha * 0.8);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = JV.hexToRgba(this.color, alpha * 0.35);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, this.t * 3, this.t * 3 + Math.PI * 1.3);
    ctx.stroke();

    ctx.fillStyle = JV.hexToRgba(this.color, alpha * 0.14);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
    ctx.fill();

    for (var i = 0; i < 4; i++) {
      var a = this.t * 2 + (i / 4) * Math.PI * 2;
      ctx.fillStyle = JV.hexToRgba(this.color, alpha);
      ctx.fillRect(Math.cos(a) * r - 1, Math.sin(a) * r - 1, 2, 2);
    }
    ctx.restore();
  };

  JV.Player = Player;
  JV.Bullet = Bullet;
  JV.Pickup = Pickup;
  JV.Portal = Portal;
  JV.PICKUP_INFO = PICKUP_INFO;
})();
