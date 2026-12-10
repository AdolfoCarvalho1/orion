/* ÓRION — mundo, ondas, colisões e diretor adaptativo */
(function () {
  'use strict';

  var JV = window.JV;
  var WAVE_TYPES = [
    { type: 'fleet-scout', tier: 1, cost: 0.75, min: 5, max: 8 },
    { type: 'fleet-raider', tier: 1, cost: 1.3, min: 2, max: 4 },
    { type: 'fleet-lancer', tier: 2, cost: 2.7, min: 2, max: 3 },
    { type: 'fleet-rammer', tier: 2, cost: 2.4, min: 2, max: 3 },
    { type: 'fleet-support', tier: 3, cost: 2.3, min: 1, max: 2 },
    { type: 'fleet-carrier', tier: 3, cost: 4.8, min: 1, max: 2 }
  ];
  var WEAPON_DROP_KILLS = [1, 7, 16, 29, 45];
  var ENEMY_LIMIT = 280;

  function World(game) {
    this.game = game;
    this.audio = game.audio;
    this.fx = game.fx;
    this.hud = game.hud;
    this.w = game.w;
    this.h = game.h;
    this.mapW = game.w;
    this.mapH = game.h;
    this.camX = 0;
    this.camY = 0;
    this.bounds = { x: 44, y: 100, w: game.w - 88, h: game.h - 174 };
    this.setupMap(true);

    this.bullets = [];
    this.bolts = [];
    this.enemies = [];
    this.pickups = [];
    this.portals = [];
    this.pendingBlasts = [];
    this.player = null;
    this.boss = null;

    this.time = 0;
    this.wave = 0;
    this.fleet = JV.fleetForWave(1);
    this.miniBoss = null;
    this.waveState = 'intermission';
    this.intermission = 1.8;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.difficulty = 0;
    this.waveElapsed = 0;
    this.hordeTimer = 0;
    this.maxEnemies = ENEMY_LIMIT;
    this.level = 1;
    this.xp = 0;
    this.xpNext = 12;
    this.xpTotal = 0;
    this.levelQueue = 0;
    this.weaponDrops = 0;
    this.waveLoot = { items: 0, xp: 0 };
    this.pendingUpgrade = 0;

    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.mult = 1;
    this.threat = 0;
    this.stats = { shots: 0, hits: 0, damage: 0, damageTaken: 0, kills: 0 };
    this._logGate = {};
    this._critical = false;

    this.reset();
  }

  World.prototype.setupMap = function (snap) {
    // Arena maior que a viewport; a câmera segue a nave.
    this.mapW = Math.max(this.w + 980, Math.round(this.w * 2.15));
    this.mapH = Math.max(this.h + 640, Math.round(this.h * 1.9));
    var marginX = Math.max(36, Math.round(this.w * 0.026));
    var top = Math.max(88, Math.round(this.h * 0.11));
    var bottom = Math.max(76, Math.round(this.h * 0.095));
    this.bounds = {
      x: marginX,
      y: top,
      w: this.mapW - marginX * 2,
      h: this.mapH - top - bottom
    };
    if (this.player) {
      this.player.x = JV.clamp(this.player.x, this.bounds.x + 24, this.bounds.x + this.bounds.w - 24);
      this.player.y = JV.clamp(this.player.y, this.bounds.y + 24, this.bounds.y + this.bounds.h - 24);
    }
    this.updateCamera(0, true);
  };

  World.prototype.updateCamera = function (dt, snap) {
    var p = this.player;
    if (!p) return;
    var maxX = this.bounds.x + this.bounds.w - this.w;
    var maxY = this.bounds.y + this.bounds.h - this.h;
    if (maxX < this.bounds.x) maxX = this.bounds.x;
    if (maxY < this.bounds.y) maxY = this.bounds.y;
    var tx = JV.clamp(p.x - this.w * 0.5, this.bounds.x, maxX);
    var ty = JV.clamp(p.y - this.h * 0.5, this.bounds.y, maxY);
    if (snap) {
      this.camX = tx;
      this.camY = ty;
    } else {
      this.camX = JV.damp(this.camX, tx, 8.5, dt);
      this.camY = JV.damp(this.camY, ty, 8.5, dt);
    }
  };

  World.prototype.screenToWorld = function (x, y) {
    return { x: x / this.game.zoom + this.camX, y: y / this.game.zoom + this.camY };
  };

  World.prototype.reset = function () {
    this.bullets.length = 0;
    this.bolts.length = 0;
    this.enemies.length = 0;
    this.pickups.length = 0;
    this.portals.length = 0;
    this.pendingBlasts.length = 0;
    this.spawnQueue.length = 0;
    this.boss = null;

    this.time = 0;
    this.wave = 0;
    this.fleet = JV.fleetForWave(1);
    this.miniBoss = null;
    this.waveState = 'intermission';
    this.intermission = 1.9;
    this.spawnTimer = 0;
    this.difficulty = 0;
    this.waveElapsed = 0;
    this.hordeTimer = 0;
    this.maxEnemies = ENEMY_LIMIT;
    this.level = 1;
    this.xp = 0;
    this.xpNext = 12;
    this.xpTotal = 0;
    this.levelQueue = 0;
    this.weaponDrops = 0;
    this.waveLoot = { items: 0, xp: 0 };
    this.pendingUpgrade = 0;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.mult = 1;
    this.threat = 0;
    this.stats = { shots: 0, hits: 0, damage: 0, damageTaken: 0, kills: 0 };
    this._logGate = {};
    this._critical = false;

    this.fx.particles.items.length = 0;
    this.fx.shocks.items.length = 0;
    this.fx.texts.items.length = 0;
    this.fx.flashes.length = 0;
    this.fx.shake = 0;
    this.fx.flash = 0;

    this.setupMap(true);
    this.player = new JV.Player(this, this.bounds.x + this.bounds.w * 0.5, this.bounds.y + this.bounds.h * 0.58);
    this.updateCamera(0, true);
    this.expedition = new JV.Expedition(this, this.player, this.game.research);
    this.decoy = null;
    JV.FleetArt.loadFleet(this.fleet);
    this.hud.reset();
    this.hud.update(this, 0);
  };

  World.prototype.resize = function (w, h) {
    this.w = w;
    this.h = h;
    this.setupMap(false);
    for (var i = 0; i < this.pickups.length; i++) {
      this.keepInBounds(this.pickups[i]);
      this.pickups[i].recovery = null;
    }
    if (this.player) {
      this.player.x = JV.clamp(this.player.x, this.bounds.x + 24, this.bounds.x + this.bounds.w - 24);
      this.player.y = JV.clamp(this.player.y, this.bounds.y + 24, this.bounds.y + this.bounds.h - 24);
    }
    if (this.boss) this.boss.targetY = JV.clamp(this.boss.targetY, this.bounds.y + 90, this.bounds.y + this.bounds.h - 90);
    this.updateCamera(0, true);
    if (this.expedition) this.expedition.carrier.place();
  };

  /* ---------------- ondas ---------------- */

  World.prototype.startWave = function () {
    this.wave += 1;
    var sector = Math.floor((this.wave - 1) / 5);
    var leg = (this.wave - 1) % 5 + 1;
    this.fleet = JV.fleetForWave(this.wave);
    JV.FleetArt.loadFleet(this.fleet);
    this.waveState = 'active';
    this.spawnTimer = 0.26;
    this.spawnQueue.length = 0;
    this.waveElapsed = 0;
    this.hordeTimer = 1.75;
    this.wavePool = WAVE_TYPES.filter(function (entry) { return entry.tier <= leg; });
    this.dropWaveSupplies();

    if (leg === 1) {
      this.log('Setor ' + (sector + 1) + ': frota ' + this.fleet.name + '.', 'warn');
    }
    if (leg === 2 || leg === 4 || leg === 5) {
      var type = leg === 2 ? 'fleet-warden' : (leg === 4 ? 'fleet-hunter' : 'boss');
      var position = this.reinforcementPosition();
      this.spawnPortal(type, position.x, position.y, leg === 5 ? 2.0 : 1.15);
    }

    // Cada dupla inédita entra em cena mesmo quando o orçamento aleatório é baixo.
    this.wavePool.forEach(function (entry) {
      if (entry.tier === leg) {
        this.spawnQueue.push({ type: entry.type, count: entry.min, delay: 0.28 });
      }
    }, this);
    var budget = 17 + leg * 5 + Math.min(88, sector * 5.3) + this.difficulty * 2;
    while (budget > 0.7) {
      var options = this.wavePool.filter(function (entry) { return entry.cost <= budget + 0.1; });
      if (!options.length) break;
      var pick = JV.pick(options);
      budget -= pick.cost;
      this.spawnQueue.push({
        type: pick.type, count: JV.randInt(pick.min, pick.max), delay: JV.rand(0.22, 0.4)
      });
    }

    this.hud.announce('ONDA ' + JV.pad(this.wave, 2),
      this.fleet.name.toUpperCase() + (leg === 5 ? ' · CHEFE DA FROTA' : ''), 'danger', 1.9);
    this.audio.sfx(leg === 5 ? 'boss' : 'alert');
    this.audio.setIntensity(JV.clamp(0.18 + leg * 0.09 + sector * 0.025 + this.difficulty * 0.04, 0, 1));
  };

  World.prototype.completeWave = function () {
    var p = this.player;
    if (this.waveState !== 'active' || !p || p.dead) return;
    this.waveState = 'salvage';
    this.expedition.waveReward(this.wave);
    p.hull = Math.min(p.hullMax, p.hull + p.serviceHull);
    this.waveLoot = { items: 0, xp: 0 };
    this.clearEnemyBullets();
    var bonus = 150 + this.wave * 100;
    this.score += bonus;
    this.xpFloat(p.x, p.y - 80, '+' + bonus + ' LIMPEZA', JV.C.green, 15);

    var msg = this.wave < 3 ? 'Setor limpo por enquanto. A horda não aprendeu a desistir.' :
      (this.wave < 7 ? 'Onda neutralizada. O enxame insiste; admiro a persistência.' :
        'Setor limpo. A horda já está reformando. Sugiro não se acostumar com a sensação.');
    this.log(msg, 'good');
    this.hud.announce('SETOR LIMPO', 'ATRAINDO XP E SUPRIMENTOS', 'good', 2);
    this.audio.sfx('waveClear');

    p.shield = Math.min(p.shieldMax, p.shield + 12);
    p.energy = Math.min(p.energyMax, p.energy + 35);

    if (this.wave > 1) {
      if (p && p.hull > 70 && this.difficulty < 5) {
        this.difficulty += 1;
        this.throttledLog('director-up', 'Desempenho acima do previsto. Elevando a pressão hostil, com moderação.', 'warn', 20);
      } else if (p && p.hull < 35 && this.difficulty > -2) {
        this.difficulty -= 1;
        this.throttledLog('director-down', 'Protocolo de alívio tático autorizado. Não espalhe por aí.', 'good', 20);
      }
    }
  };

  World.prototype.countQueued = function () {
    var n = 0;
    for (var i = 0; i < this.spawnQueue.length; i++) n += this.spawnQueue[i].count || 1;
    return n;
  };

  World.prototype.updateWave = function (dt) {
    if (this.waveState === 'salvage') {
      if (this.pickups.some(function (pickup) { return !pickup.dead; })) return;
      this.waveState = 'intermission';
      this.intermission = 2.2;
      if (this.levelQueue > 0 && this.pendingUpgrade <= 0) this.pendingUpgrade = 0.38;
      var reward = Math.floor(this.waveLoot.xp) + ' XP · ' + this.waveLoot.items + ' ITENS';
      this.hud.announce('RECUPERAÇÃO CONCLUÍDA', reward, 'good', 1.65);
      return;
    }
    if (this.waveState === 'upgrade') return;
    if (this.waveState === 'intermission') {
      if (this.levelQueue > 0) return;
      if (this.expedition.shouldDock()) {
        this.expedition.dock();
        this.waveState = 'docked';
        this.game.hangar.open(true);
        return;
      }
      this.intermission -= dt;
      if (this.intermission <= 0) this.startWave();
      return;
    }
    if (this.waveState !== 'active') return;

    this.waveElapsed += dt;

    if (this.spawnQueue.length) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        var next = this.spawnQueue[0];
        var groupCount = this.spawnHordeGroup(next.count, next.type);
        next.count -= groupCount;
        if (!next.count) this.spawnQueue.shift();
        this.spawnTimer = groupCount ? next.delay : 0.2;
      }
    }

    // reforço contínuo: a horda não espera o setor ficar vazio
    var hordeWindow = 34 + Math.min(35, this.wave * 2.6);
    if (this.wave % 5 !== 0 && this.waveElapsed < hordeWindow && this.enemySlots() > 0) {
      this.hordeTimer -= dt;
      if (this.hordeTimer <= 0) {
        this.hordeTimer = Math.max(0.85, 3.3 - this.wave * 0.13);
        this.spawnHordeGroup(6 + Math.min(12, Math.floor(this.wave / 2)));
      }
    }

    if (!this.spawnQueue.length && !this.portals.length && !this.pendingBlasts.length) {
      var alive = false;
      for (var i = 0; i < this.enemies.length; i++) {
        if (!this.enemies[i].dead) { alive = true; break; }
      }
      if (!alive && this.waveElapsed > 1.2) this.completeWave();
    }
  };

  World.prototype.enemySlots = function () {
    var pending = 0;
    for (var i = 0; i < this.portals.length; i++) {
      if (!this.portals[i].spawned && !this.portals[i].dead) pending++;
    }
    return Math.max(0, this.maxEnemies - this.enemies.length - pending);
  };

  World.prototype.spawnHordeGroup = function (count, groupType) {
    var available = Math.min(count, this.enemySlots());
    var start = JV.rand(0, Math.PI * 2);
    var spacing = Math.PI * 2 / Math.max(available, 3);
    var spawned = 0;
    for (var i = 0; i < available; i++) {
      var type = groupType || JV.pick(this.wavePool).type;
      var pos = i % 3 === 2 ? this.reinforcementPosition() : this.hordePosition(start + i * spacing);
      if (this.spawnPortal(type, pos.x, pos.y, type === 'fleet-scout' ? 0.64 : 0.84)) spawned++;
    }
    return spawned;
  };

  World.prototype.hordePosition = function (angle) {
    var p = this.player;
    if (!p) return this.edgePosition();
    var cx = this.camX + this.w * 0.5;
    var cy = this.camY + this.h * 0.45;
    var dx = Math.cos(angle) * this.w * 0.43;
    var dy = Math.sin(angle) * this.h * 0.33;
    var safe = JV.clamp(Math.min(this.w, this.h) * 0.35, 120, 275);
    // Se a nave estiver junto à borda, o portal entra pelo lado oposto.
    var x = cx + dx;
    var y = cy + dy;
    if (JV.dist2(p.x, p.y, x, y) < safe * safe) {
      x = cx - dx;
      y = cy - dy;
    }
    if (JV.dist2(p.x, p.y, x, y) < safe * safe) return this.reinforcementPosition();
    return { x: x, y: y };
  };

  World.prototype.reinforcementPosition = function () {
    var p = this.player;
    if (!p) return this.edgePosition();
    var bounds = this.bounds;
    var angle = JV.rand(0, Math.PI * 2);
    var near = Math.max(290, Math.min(590, Math.min(this.w, this.h) * 0.66));
    var far = near + Math.min(260, Math.max(this.w, this.h) * 0.2);
    for (var i = 0; i < 4; i++) {
      var distance = JV.rand(near, far);
      var x = JV.clamp(p.x + Math.cos(angle) * distance, bounds.x + 32, bounds.x + bounds.w - 32);
      var y = JV.clamp(p.y + Math.sin(angle) * distance, bounds.y + 32, bounds.y + bounds.h - 32);
      if (JV.dist2(p.x, p.y, x, y) >= near * near * 0.78) return { x: x, y: y };
      angle += Math.PI / 2;
    }
    return this.edgePosition();
  };

  World.prototype.edgePosition = function () {
    var b = this.bounds;
    var side = JV.randInt(0, 3);
    var x, y;
    if (side === 0) { x = JV.rand(b.x + 40, b.x + b.w - 40); y = b.y + 30; }
    else if (side === 1) { x = b.x + b.w - 30; y = JV.rand(b.y + 40, b.y + b.h - 40); }
    else if (side === 2) { x = JV.rand(b.x + 40, b.x + b.w - 40); y = b.y + b.h - 30; }
    else { x = b.x + 30; y = JV.rand(b.y + 40, b.y + b.h - 40); }
    return { x: x, y: y };
  };

  World.prototype.spawnPortal = function (type, x, y, dur) {
    if (type !== 'boss' && this.enemySlots() <= 0) return false;
    this.portals.push(new JV.Portal(this, x, y, type, dur));
    return true;
  };

  World.prototype.instantiateEnemy = function (type, x, y) {
    var wave = this.wave;
    var e;
    var EX = window.ORION_ENEMIES_EXTRA;
    if (type === 'boss') {
      e = new window.ORION_BOSS(this, x, y, wave, this.fleet);
      this.boss = e;
      this.hud.showBoss(true);
    } else if (type.indexOf('fleet-') === 0) {
      e = new JV.FleetUnit(this, x, y, type.slice(6), this.fleet);
      if (e.miniBoss) {
        this.miniBoss = e;
        this.hud.announce(e.name, 'MINIBOSS · ' + this.fleet.name, 'danger', 2);
        this.audio.sfx('boss');
      }
    } else if (type === 'swarm' && EX) {
      e = new EX.Swarm(this, x, y, { wave: wave, hp: 5 + wave * 0.75 });
    } else if (type === 'spitter' && EX) {
      e = new EX.Spitter(this, x, y, { wave: wave, hp: 28 + wave * 2.2 });
    } else if (type === 'charger' && EX) {
      e = new EX.Charger(this, x, y, { wave: wave, hp: 38 + wave * 3 });
    } else if (type === 'healer' && EX) {
      e = new EX.Healer(this, x, y, { wave: wave, hp: 24 + wave * 2 });
    } else if (type === 'scout' && EX) {
      e = new EX.Scout(this, x, y, wave);
    } else if (type === 'lancer' && EX) {
      e = new EX.Lancer(this, x, y, wave);
    } else if (type === 'carrier' && EX) {
      e = new EX.Carrier(this, x, y, wave);
    } else if (type === 'interceptor') {
      e = new window.ORION_ENEMIES.Interceptor(this, x, y, { wave: wave, hp: 26 + wave * 2.4 });
    } else if (type === 'bomber') {
      e = new window.ORION_ENEMIES.Bomber(this, x, y, { wave: wave, hp: 78 + wave * 6 });
    } else if (type === 'turret') {
      e = new window.ORION_ENEMIES.Turret(this, x, y, { wave: wave, hp: 52 + wave * 4.5 });
    } else {
      e = new window.ORION_ENEMIES.Drone(this, x, y, { wave: wave, hp: 15 + wave * 1.9 });
    }
    this.enemies.push(e);
    return e;
  };

  /* ---------------- projéteis e coleta ---------------- */

  World.prototype.spawnBullet = function (o) {
    if (o.team === 'enemy') {
      var enemyCount = 0;
      for (var i = 0; i < this.bullets.length; i++) if (this.bullets[i].team === 'enemy') enemyCount++;
      if (enemyCount > 720) return null;
    }
    var b = new JV.Bullet(this, o);
    this.bullets.push(b);
    return b;
  };

  World.prototype.clearEnemyBullets = function () {
    // Não remova elementos durante World.collide: ele está iterando este array.
    // Marcar como morto deixa a limpeza para o final do update e evita o crash
    // que congelava o jogo quando o chefe morria dentro da colisão.
    for (var i = this.bullets.length - 1; i >= 0; i--) {
      var b = this.bullets[i];
      if (b && b.team === 'enemy' && !b.dead) {
        this.fx.particles.spawn({
          x: b.x, y: b.y, vx: 0, vy: 0,
          life: 0.25, size: b.radius * 1.4, color: b.color, type: 'dot'
        });
        b.dead = true;
      }
    }
  };

  World.prototype.findNearestEnemy = function (x, y, maxDist) {
    var best = null, bestD = maxDist ? maxDist * maxDist : Infinity;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      var d = JV.dist2(x, y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  };

  World.prototype.dropPickup = function (x, y, forced) {
    var r = Math.random();
    var type;
    if (forced) type = forced;
    else {
      var p = this.player;
      var hullLow = p && p.hull < 40;
      if (r < (hullLow ? 0.24 : 0.09)) type = 'hull';
      else if (r < 0.34) type = 'shield';
      else if (r < 0.56) type = 'missile';
      else if (r < 0.72) type = 'ammo';
      else if (r < 0.82) type = 'overdrive';
      else if (r < 0.91) type = 'energy';
      else type = 'coolant';
    }
    this.pickups.push(new JV.Pickup(this, x, y, type));
  };

  World.prototype.applyPickup = function (pk) {
    var p = this.player;
    if (!p || p.dead || pk.dead) return;
    pk.dead = true;
    if (pk.type === 'xp') {
      var amount = pk.value || 1;
      var earned = this.addXp(amount);
      if (this.waveState === 'salvage') this.waveLoot.xp += earned;
      this.score += 2;
      if (this.waveState !== 'salvage') this.fx.texts.add(pk.x, pk.y - 10, '+' + amount + ' XP', '#9ff2ff', 8);
      this.fx.particles.burst(pk.x, pk.y, 3, {
        color: '#9ff2ff', speedMin: 10, speedMax: 60, lifeMin: 0.1, lifeMax: 0.25
      });
      return;
    }
    if (this.waveState === 'salvage') this.waveLoot.items += 1;
    if (pk.info.weapon) {
      p.installWeapon(pk.info.weapon);
      this.audio.sfx('pickup');
      this.fx.shocks.add(p.x, p.y, 75, pk.info.color, 0.38, 2);
      this.log('Ataque instalado: ' + pk.info.label + '.', 'good');
      this.hud.announce(pk.info.label, 'ATAQUE INSTALADO', 'good', 1.7);
      return;
    }
    var text = '', color = JV.C.green;
    if (pk.type === 'hull') {
      var before = p.hull;
      p.hull = Math.min(p.hullMax, p.hull + 20);
      text = '+' + Math.round(p.hull - before) + ' CASCO';
      color = JV.C.green;
    } else if (pk.type === 'shield') {
      var bs = p.shield;
      p.shield = Math.min(p.shieldMax, p.shield + 42);
      text = '+' + Math.round(p.shield - bs) + ' ESCUDO';
      color = JV.C.cyanSoft;
    } else if (pk.type === 'missile') {
      var bm = p.missiles;
      p.missiles = Math.min(p.maxMissiles, p.missiles + 5);
      text = '+' + (p.missiles - bm) + ' MÍSSEIS';
      color = JV.C.amber;
    } else if (pk.type === 'ammo') {
      var ba = p.missiles;
      p.missiles = Math.min(p.maxMissiles, p.missiles + 8);
      text = '+' + (p.missiles - ba) + ' MUNIÇÃO';
      color = JV.C.amber;
    } else if (pk.type === 'energy') {
      var energy = p.energy;
      p.energy = Math.min(p.energyMax, p.energy + 55);
      text = '+' + Math.round(p.energy - energy) + ' ENERGIA';
      color = pk.info.color;
    } else if (pk.type === 'coolant') {
      var heat = p.heat;
      p.heat = Math.max(0, p.heat - 60);
      p.ventCd = 0;
      p.ventFlash = 1;
      if (p.heat <= 45) p.overheat = false;
      text = '−' + Math.round(heat - p.heat) + ' CALOR';
      color = pk.info.color;
    } else {
      p.addOverdrive(34);
      text = '+' + 34 + ' OVERDRIVE';
      color = '#c79bff';
    }
    this.score += 25;
    this.fx.texts.add(pk.x, pk.y - 14, text, color, 11);
    this.fx.particles.burst(pk.x, pk.y, 12, { color: color, speedMin: 30, speedMax: 160, lifeMin: 0.2, lifeMax: 0.5 });
    this.audio.sfx('pickup');
    this.log('Coleta confirmada: ' + pk.info.label + '.', 'good');
  };

  /* ---------------- abates ---------------- */

  World.prototype.onEnemyKilled = function (enemy) {
    this.kills += 1;
    if (this.kills % 6 === 0) this.expedition.scrap++;
    this.stats.kills += 1;
    this.combo += 1;
    this.comboTimer = 3.2;
    this.mult = 1 + Math.min(20, this.combo) * 0.1;
    var gain = Math.round(enemy.score * this.mult);
    this.score += gain;
    this.fx.texts.add(enemy.x, enemy.y - 12, '+' + gain, this.mult > 1.6 ? JV.C.amber : JV.C.cyan, 11 + Math.min(6, this.mult));
    var odGain = enemy.type === 'bomber' ? 11 :
      (enemy.type === 'swarm' ? 1.5 :
        (enemy.type === 'spitter' ? 4 :
          (enemy.type === 'charger' ? 5 :
            (enemy.type === 'healer' ? 4 : 6))));
    if (this.player) this.player.addOverdrive(odGain);
    this.dropXp(enemy.x, enemy.y, 2 * (enemy.xp || 1));
    this.dropWeapon(enemy.x, enemy.y);
    if (Math.random() < 0.24) this.dropPickup(enemy.x, enemy.y);
  };

  World.prototype.dropXp = function (x, y, amount) {
    if (!amount) return;
    // Mantém toda a XP disponível mesmo quando há centenas de orbes no setor.
    if (this.pickups.length >= 340) {
      var nearest = null, best = Infinity;
      for (var i = 0; i < this.pickups.length; i++) {
        var orb = this.pickups[i];
        if (orb.dead || orb.type !== 'xp') continue;
        var distance = JV.dist2(x, y, orb.x, orb.y);
        if (distance < best) { best = distance; nearest = orb; }
      }
      if (nearest) {
        nearest.value += amount;
        nearest.radius = Math.min(12, nearest.radius + 1);
        return;
      }
    }
    var pk = new JV.Pickup(this, x + JV.rand(-6, 6), y + JV.rand(-6, 6), 'xp');
    pk.value = amount;
    pk.radius = 7;
    this.pickups.push(pk);
  };

  World.prototype.dropWeapon = function (x, y) {
    var index = this.weaponDrops;
    if (index >= WEAPON_DROP_KILLS.length || this.kills < WEAPON_DROP_KILLS[index]) return;
    var id = JV.WEAPON_MODULES[index].id;
    this.weaponDrops += 1;
    this.dropPickup(x, y, 'module-' + id);
  };

  World.prototype.dropWaveSupplies = function () {
    var p = this.player;
    if (!p) return;
    var types = [p.hull < p.hullMax * 0.7 ? 'hull' : 'energy', p.heat > 45 ? 'coolant' : 'ammo'];
    if (this.wave > 2) types.push(this.wave % 2 === 0 ? 'shield' : 'overdrive');
    var a = JV.rand(0, Math.PI * 2);
    var b = this.bounds;
    for (var i = 0; i < types.length; i++) {
      var angle = a + i * Math.PI * 2 / types.length;
      var x = JV.clamp(p.x + Math.cos(angle) * (220 + i * 40), b.x + 24, b.x + b.w - 24);
      var y = JV.clamp(p.y + Math.sin(angle) * (220 + i * 40), b.y + 24, b.y + b.h - 24);
      this.dropPickup(x, y, types[i]);
    }
  };

  World.prototype.addXp = function (amount) {
    if (!amount) return 0;
    var player = this.player;
    if (player) {
      amount *= player.xpMult || 1;
      for (var i = 0; i < player.drones.length; i++) player.drones[i].gainXp(amount);
    }
    var previousStage = JV.FleetArt.stage(this.level);
    this.xp += amount;
    this.xpTotal += amount;
    var gained = 0;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level += 1;
      this.levelQueue += 1;
      this.xpNext = Math.round(this.xpNext * 1.3) + 2;
      gained += 1;
    }
    if (gained > 0 && this.waveState !== 'salvage') {
      this.audio.sfx('lock');
      this.hud.announce('NÍVEL ' + this.level, 'MÓDULO DISPONÍVEL', 'good', 1.1);
      if (this.pendingUpgrade <= 0 && this.game.state === 'playing') this.pendingUpgrade = 0.45;
    }
    if (player && JV.FleetArt.stage(this.level) > previousStage) {
      this.fx.shocks.add(player.x, player.y, 120, player.shipColor, 0.62, 2.8);
      this.log('Casco evoluído para o estágio ' + (JV.FleetArt.stage(this.level) + 1) + '.', 'good');
    }
    return amount;
  };

  World.prototype.bigBossDeath = function (boss) {
    var bx = boss.x, by = boss.y;
    this.fx.bigExplosion(bx, by, '#ff4f7b', 3.2);
    this.audio.sfx('bigExplosion');
    this.audio.sfx('boss');
    this.fx.addFlash(0.4, '255,160,120');
    this.fx.addShake(0.85);
    this.clearEnemyBullets();

    for (var i = 0; i < 12; i++) {
      var a = Math.random() * Math.PI * 2;
      var dist = JV.rand(25, 90);
      this.pendingBlasts.push({
        x: bx + Math.cos(a) * dist,
        y: by + Math.sin(a) * dist,
        t: 0,
        delay: 0.1 + Math.random() * 1.5,
        scale: JV.rand(0.8, 1.8)
      });
    }

    var gain = Math.round(boss.score * Math.max(1, this.mult));
    this.score += gain;
    this.kills += 1;
    this.stats.kills += 1;
    this.fx.texts.add(bx, by - 50, '+' + gain, JV.C.amber, 22);
    this.boss = null;
    this.hud.showBoss(false);
    this.hud.announce(boss.fleet.name + ' NEUTRALIZADA', 'CHEFE DA FROTA DESTRUÍDO', 'good', 2.4);
    this.log('Frota derrotada: ' + boss.fleet.name + '. Novas assinaturas no setor seguinte.', 'good');
    this.audio.sfx('waveClear');
    for (var orb = 0; orb < 8; orb++) this.dropXp(bx + JV.rand(-45, 45), by + JV.rand(-45, 45), 10);
    this.dropWeapon(bx, by);
    this.waveElapsed = 999;
    this.hordeTimer = 999;

    for (var d = 0; d < 4; d++) {
      var types = ['hull', 'shield', 'missile', 'overdrive'];
      this.dropPickup(bx + JV.rand(-70, 70), by + JV.rand(-50, 50), types[d]);
    }

    // colapso do enxame restante
    for (var e = 0; e < this.enemies.length; e++) {
      var en = this.enemies[e];
      if (!en.dead && en !== boss) {
        this.fx.explosion(en.x, en.y, en.color, 1.2);
        en.dead = true;
        this.onEnemyKilled(en);
      }
    }

    // Cancela reforços lançados pelo chefe antes de recuperar os itens.
    this.spawnQueue.length = 0;
    this.portals.length = 0;
    this.completeWave();
  };

  World.prototype.onPlayerDeath = function () {
    var p = this.player;
    this.fx.bigExplosion(p.x, p.y, JV.C.cyan, 2.6);
    this.fx.addFlash(0.5, '120,220,255');
    this.fx.addShake(1);
    this.audio.sfx('gameover');
    this.audio.stopMusic(0.5);
    this.hud.announce('SINAL PERDIDO', 'TELEMETRIA DO PILOTO INTERROMPIDA', 'danger', 2.6);
    this.log('Casco comprometido. Registrando o ocorrido com o rigor habitual.', 'bad');
    this.game.gameOver();
  };

  /* ---------------- colisões ---------------- */

  World.prototype.collide = function () {
    var p = this.player;
    var i, j, b, e;

    for (i = this.bullets.length - 1; i >= 0; i--) {
      b = this.bullets[i];
      if (!b || b.dead) continue;

      if (b.team === 'player') {
        for (j = 0; j < this.enemies.length; j++) {
          e = this.enemies[j];
          if (e.dead) continue;
          var rr = b.radius + e.radius;
          if (JV.dist2(b.x, b.y, e.x, e.y) < rr * rr) {
            if (b.hitTargets.indexOf(e) !== -1) continue;
            b.hitTargets.push(e);
            if (b.type === 'missile' || b.type === 'ally-missile' || b.type === 'plasma' || b.type === 'ally-plasma') {
              this.missileExplode(b);
            } else {
              e.damage(b.damage, b.x, b.y);
              if (b.type !== 'ally' && b.type !== 'ally-lance') this.stats.hits += 1;
              this.fx.particles.burst(b.x, b.y, 4, {
                color: JV.C.cyanSoft, speedMin: 40, speedMax: 180, lifeMin: 0.1, lifeMax: 0.28
              });
              if (b.chill && e.type !== 'boss' && !e.dead) e.chill = Math.max(e.chill || 0, b.chill);
              if (b.bounces > 0 && this.redirectShot(b)) break;
              if (b.pierce > 0) {
                b.pierce -= 1;
                b.damage *= 0.85;
              } else {
                b.dead = true;
              }
            }
            if (b.dead) break;
          }
        }
      } else if (p && !p.dead) {
        var pr = b.radius + p.radius;
        if (JV.dist2(b.x, b.y, p.x, p.y) < pr * pr) {
          if (p.damage(b.damage, b.x, b.y)) b.dead = true;
        } else if (this.expedition.carrier.hits(b.x, b.y, b.radius)) {
          this.expedition.carrier.damage(b.damage);
          b.dead = true;
        }
      }
    }

    // contato com hostis
    if (p && !p.dead && p.invuln <= 0) {
      for (i = 0; i < this.enemies.length; i++) {
        e = this.enemies[i];
        if (e.dead) continue;
        var cr = p.radius + e.radius;
        if (JV.dist2(p.x, p.y, e.x, e.y) < cr * cr) {
          p.damage(e.contact, e.x, e.y);
          if (e.type !== 'boss') e.damage(18, p.x, p.y);
          break;
        }
      }
    }

    // coletáveis
    if (p && !p.dead) {
      for (i = this.pickups.length - 1; i >= 0; i--) {
        var pk = this.pickups[i];
        if (pk.dead) continue;
        var kr = p.radius + pk.radius + 8;
        if (JV.dist2(p.x, p.y, pk.x, pk.y) < kr * kr) this.applyPickup(pk);
      }
    }
  };

  World.prototype.redirectShot = function (shot) {
    var target = null, nearest = 320 * 320;
    for (var i = 0; i < this.enemies.length; i++) {
      var enemy = this.enemies[i];
      if (enemy.dead || shot.hitTargets.indexOf(enemy) >= 0) continue;
      var distance = JV.dist2(shot.x, shot.y, enemy.x, enemy.y);
      if (distance < nearest) { nearest = distance; target = enemy; }
    }
    if (!target) return false;
    shot.bounces--;
    shot.angle = JV.angleTo(shot.x, shot.y, target.x, target.y);
    shot.vx = Math.cos(shot.angle) * shot.speed;
    shot.vy = Math.sin(shot.angle) * shot.speed;
    shot.damage *= 0.7;
    shot.life = Math.max(shot.life, 0.6);
    this.fx.shocks.add(shot.x, shot.y, 16, shot.color, 0.18, 1.2);
    return true;
  };

  World.prototype.missileExplode = function (b) {
    b.dead = true;
    var col = b.color || (b.type === 'plasma' || b.type === 'ally-plasma' ? '#6dffb0' : JV.C.amber);
    this.fx.explosion(b.x, b.y, col, 1.5);
    this.fx.shocks.add(b.x, b.y, b.splash, col, 0.5, 2.2);
    this.audio.sfx('explosion');
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      var d = JV.dist(b.x, b.y, e.x, e.y);
      if (d < b.splash + e.radius) {
        var dmg = b.damage * (1 - 0.4 * (d / b.splash));
        e.damage(dmg, b.x, b.y);
        this.stats.hits += 1;
      }
    }
  };

  /* ---------------- update ---------------- */

  World.prototype.update = function (dt) {
    this.time += dt;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) { this.combo = 0; this.mult = 1; }
    }

    var p = this.player;
    if (p && !p.dead) p.update(dt, this.game.input);
    if (p) this.updateCamera(dt, false);
    if (this.expedition) this.expedition.carrier.update(dt);

    for (var i = this.portals.length - 1; i >= 0; i--) {
      var pt = this.portals[i];
      pt.update(dt);
      if (pt.dead) this.portals.splice(i, 1);
    }

    for (i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      if (e.type === 'boss') e.updateBoss(dt);
      else {
        if (e.chill > 0) e.chill = Math.max(0, e.chill - dt);
        e.update(e.chill > 0 ? dt * 0.58 : dt);
      }
      if (e.type !== 'boss') this.keepInBounds(e);
    }

    for (i = this.bullets.length - 1; i >= 0; i--) {
      var b = this.bullets[i];
      b.update(dt);
      if (b.dead) this.bullets.splice(i, 1);
    }

    for (i = this.pickups.length - 1; i >= 0; i--) {
      var pk = this.pickups[i];
      pk.update(dt);
      if (pk.dead) this.pickups.splice(i, 1);
    }

    for (i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }

    for (i = this.pendingBlasts.length - 1; i >= 0; i--) {
      var blast = this.pendingBlasts[i];
      blast.t += dt;
      if (blast.t >= blast.delay) {
        this.fx.explosion(blast.x, blast.y, '#ff8a5c', blast.scale);
        this.fx.addShake(0.2);
        this.audio.sfx('explosion');
        this.pendingBlasts.splice(i, 1);
      }
    }

    this.collide();

    for (i = this.bullets.length - 1; i >= 0; i--) {
      if (this.bullets[i].dead) this.bullets.splice(i, 1);
    }
    for (i = this.pickups.length - 1; i >= 0; i--) {
      if (this.pickups[i].dead) this.pickups.splice(i, 1);
    }

    // remove mortos
    for (i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].dead) {
        if (this.enemies[i] === this.boss) this.boss = null;
        if (this.enemies[i] === this.miniBoss) this.miniBoss = null;
        this.enemies.splice(i, 1);
      }
    }

    this.updateWave(dt);

    if (this.pendingUpgrade > 0 && this.game.state === 'playing' && this.waveState !== 'salvage') {
      this.pendingUpgrade -= dt;
      if (this.pendingUpgrade <= 0 && this.levelQueue > 0) {
        this.levelQueue -= 1;
        this.game.showUpgrade('levelup');
      }
    }

    this.threat = JV.clamp(
      this.enemies.length * 8 + this.bullets.length * 0.35 + (this.boss ? 38 : 0) + this.wave * 1.6,
      0, 100
    );

    if (p && !p.dead) {
      var critical = p.hull <= 30;
      if (critical !== this._critical) {
        this._critical = critical;
        document.body.classList.toggle('critical', critical);
        if (critical) {
          this.log('Integridade do casco em nível alarmante. Sugiro evasão, Senhor.', 'bad');
          this.audio.sfx('warning');
        }
      }
    }

    this.fx.update(dt, p, p && p.dashTime > 0 ? 1 : 0, this.w, this.h);
    this.hud.update(this, dt);
  };

  World.prototype.keepInBounds = function (e) {
    var b = this.bounds;
    var m = e.radius;
    if (e.x < b.x + m) { e.x = b.x + m; e.vx = Math.abs(e.vx) * 0.4; }
    if (e.x > b.x + b.w - m) { e.x = b.x + b.w - m; e.vx = -Math.abs(e.vx) * 0.4; }
    if (e.y < b.y + m) { e.y = b.y + m; e.vy = Math.abs(e.vy) * 0.4; }
    if (e.y > b.y + b.h - m) { e.y = b.y + b.h - m; e.vy = -Math.abs(e.vy) * 0.4; }
  };

  /* ---------------- desenho ---------------- */

  World.prototype.drawBackdrop = function (ctx, w, h, dt) {
    var bg = JV.Assets.get('bg-nebula-khepri');
    if (bg) {
      var bscale = Math.max(w / 1920, h / 1080) * 1.08;
      var bw = 1920 * bscale;
      var bh = 1080 * bscale;
      ctx.drawImage(bg, (w - bw) / 2, (h - bh) / 2, bw, bh);
      ctx.fillStyle = 'rgba(2,6,10,0.16)';
      ctx.fillRect(0, 0, w, h);
    } else {
      this.fx.drawBackground(ctx, w, h, dt);
    }

    // camadas de parallax: fundo profundo, poeira e primeiro plano
    var layers = [
      { key: 'bg-layer-far', factor: 0.035, alpha: 0.64, blend: 'lighter', zoom: 1.16 },
      { key: 'bg-layer-mid', factor: 0.09, alpha: 0.72, blend: 'lighter', zoom: 1.2 },
      { key: 'bg-layer-near', factor: 0.18, alpha: 0.5, blend: 'lighter', zoom: 1.24 },
      { key: 'bg-layer-dust', factor: 0.34, alpha: 0.55, blend: 'lighter', zoom: 1.3 }
    ];
    for (var l = 0; l < layers.length; l++) {
      var lay = layers[l];
      var img = JV.Assets.get(lay.key);
      if (!img) continue;
      var scale = Math.max(w / img.width, h / img.height) * lay.zoom;
      var dw = img.width * scale;
      var dh = img.height * scale;
      var ox = (w - dw) / 2 - (this.camX - this.bounds.x - this.bounds.w * 0.5) * lay.factor;
      var oy = (h - dh) / 2 - (this.camY - this.bounds.y - this.bounds.h * 0.5) * lay.factor;
      ctx.save();
      ctx.globalCompositeOperation = lay.blend;
      ctx.globalAlpha = lay.alpha;
      ctx.drawImage(img, ox, oy, dw, dh);
      ctx.restore();
    }

    this.fx.stars.draw(ctx, w, h, this.player && this.player.dashTime > 0 ? 0.8 : 0);
    this.fx.debris.draw(ctx, w, h);
  };

  World.prototype.onScreen = function (entity, padding) {
    return entity.x >= this.camX - padding && entity.x <= this.camX + this.w + padding &&
      entity.y >= this.camY - padding && entity.y <= this.camY + this.h + padding;
  };

  World.prototype.draw = function (ctx, dt) {
    var w = this.w, h = this.h;
    this.drawBackdrop(ctx, w, h, dt);

    ctx.save();
    ctx.translate(-this.camX, -this.camY);

    this.drawGrid(ctx);
    this.drawArena(ctx);
    if (this.expedition) this.expedition.carrier.draw(ctx);

    for (var i = 0; i < this.portals.length; i++) {
      if (this.onScreen(this.portals[i], 60)) this.portals[i].draw(ctx);
    }
    for (i = 0; i < this.pickups.length; i++) {
      if (this.onScreen(this.pickups[i], 65)) this.pickups[i].draw(ctx);
    }
    for (i = 0; i < this.bullets.length; i++) {
      if (this.onScreen(this.bullets[i], 80)) this.bullets[i].draw(ctx);
    }
    this.drawBolts(ctx);

    // anel de ameaça: mantém a horda legível sobre nebulosa e projéteis
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < this.enemies.length; i++) {
      var ringEnemy = this.enemies[i];
      if (ringEnemy.dead || ringEnemy.type === 'boss' || !this.onScreen(ringEnemy, ringEnemy.radius + 18)) continue;
      var ringColor = ringEnemy.chill > 0 ? '#a9eaff' : ringEnemy.color;
      ctx.strokeStyle = JV.hexToRgba(ringColor, ringEnemy.elite ? 0.46 : 0.26);
      ctx.lineWidth = ringEnemy.type === 'swarm' ? 1.2 : 1.7;
      ctx.beginPath();
      ctx.arc(ringEnemy.x, ringEnemy.y, ringEnemy.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    for (i = 0; i < this.enemies.length; i++) {
      var enemy = this.enemies[i];
      // Um aviso de tiro ou investida pode cruzar a tela mesmo com a nave fora dela.
      if (!enemy.role || enemy.telegraph > 0 || this.onScreen(enemy, 90)) enemy.draw(ctx);
    }
    if (this.decoy && this.decoy.until > this.time) {
      ctx.save();
      ctx.translate(this.decoy.x, this.decoy.y);
      ctx.rotate(this.decoy.angle);
      ctx.globalAlpha = 0.45 + 0.09 * Math.sin(this.time * 20);
      var ghost = JV.Assets.get('ship-player');
      if (ghost) ctx.drawImage(ghost, -41, -41, 82, 82);
      ctx.strokeStyle = '#85ffc9';
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (this.player && !this.player.dead) {
      this.player.draw(ctx);
      this.player.drawDrones(ctx);
    }

    this.fx.drawFlashes(ctx);
    this.fx.particles.draw(ctx);
    this.fx.shocks.draw(ctx);
    this.fx.texts.draw(ctx);

    this.drawAim(ctx);
    ctx.restore();
    this.fx.drawFlash(ctx, w, h);
  };

  World.prototype.drawGrid = function (ctx) {
    var b = this.bounds;
    var p = this.player;
    var ox = p ? -p.x * 0.018 : 0;
    var oy = p ? -p.y * 0.018 : 0;
    var step = 86;
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(79,227,255,0.045)';
    ctx.lineWidth = 1;
    var startX = b.x + ((ox % step) + step) % step;
    for (var x = startX; x < b.x + b.w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke();
    }
    var startY = b.y + ((oy % step) + step) % step;
    for (var y = startY; y < b.y + b.h; y += step) {
      ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke();
    }
    ctx.restore();
  };

  World.prototype.drawArena = function (ctx) {
    var b = this.bounds;
    var t = this.time;
    ctx.save();
    ctx.strokeStyle = 'rgba(79,227,255,0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([7, 9]);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.setLineDash([]);

    // cantos
    var c = 26;
    ctx.strokeStyle = 'rgba(79,227,255,0.55)';
    ctx.lineWidth = 1.6;
    var corners = [
      [b.x, b.y, 1, 1], [b.x + b.w, b.y, -1, 1],
      [b.x, b.y + b.h, 1, -1], [b.x + b.w, b.y + b.h, -1, -1]
    ];
    for (var i = 0; i < corners.length; i++) {
      var k = corners[i];
      ctx.beginPath();
      ctx.moveTo(k[0] + c * k[2], k[1]);
      ctx.lineTo(k[0], k[1]);
      ctx.lineTo(k[0], k[1] + c * k[3]);
      ctx.stroke();
    }

    // marcas de régua
    ctx.fillStyle = 'rgba(79,227,255,0.22)';
    for (var x = b.x + 40; x < b.x + b.w - 20; x += 86) {
      var hgt = (Math.round(x) % 5 === 0) ? 4 : 2;
      ctx.fillRect(x, b.y - 7, 1, hgt);
      ctx.fillRect(x, b.y + b.h + 3, 1, hgt);
    }

    ctx.font = '8px "Cascadia Mono", monospace';
    ctx.fillStyle = 'rgba(79,227,255,0.28)';
    ctx.textAlign = 'left';
    ctx.fillText('SETOR KHEPRI-9 // PERÍMETRO ATIVO', b.x + 6, b.y - 12);
    ctx.textAlign = 'right';
    ctx.fillText('VETOR ' + JV.pad(this.wave, 2) + ' · ' + JV.clock(this.time), b.x + b.w - 6, b.y - 12);

    // varredura de perímetro
    var sweep = (t * 0.06) % 1;
    ctx.fillStyle = 'rgba(79,227,255,0.05)';
    ctx.fillRect(b.x, b.y, b.w * sweep, 1);
    ctx.restore();
  };

  World.prototype.drawBolts = function (ctx) {
    if (!this.bolts.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (var i = 0; i < this.bolts.length; i++) {
      var bolt = this.bolts[i];
      var k = Math.max(0, bolt.life / bolt.maxLife);
      if (bolt.beam) {
        ctx.beginPath();
        ctx.moveTo(bolt.points[0].x, bolt.points[0].y);
        ctx.lineTo(bolt.points[1].x, bolt.points[1].y);
        ctx.strokeStyle = JV.hexToRgba(bolt.color, k * 0.38);
        ctx.lineWidth = 62 * k + 2;
        ctx.stroke();
        ctx.strokeStyle = JV.hexToRgba('#ffffff', k * 0.93);
        ctx.lineWidth = 12 * k + 1;
        ctx.stroke();
        continue;
      }
      for (var s = 0; s < bolt.points.length - 1; s++) {
        var a = bolt.points[s], b = bolt.points[s + 1];
        var dx = b.x - a.x, dy = b.y - a.y;
        var len = Math.hypot(dx, dy) || 1;
        var nx = -dy / len, ny = dx / len;
        var segs = Math.max(3, Math.min(10, Math.floor(len / 28)));
        for (var pass = 0; pass < 2; pass++) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          for (var q = 1; q < segs; q++) {
            var f = q / segs;
            var jitter = (Math.random() - 0.5) * (pass === 0 ? 11 : 5);
            ctx.lineTo(a.x + dx * f + nx * jitter, a.y + dy * f + ny * jitter);
          }
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = pass === 0 ? 'rgba(79,227,255,' + (0.20 * k) + ')' : 'rgba(220,255,255,' + (0.92 * k) + ')';
          ctx.lineWidth = pass === 0 ? 5 : 1.5;
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(200,250,255,' + (0.65 * k) + ')';
      for (var p = 0; p < bolt.points.length; p++) {
        ctx.beginPath();
        ctx.arc(bolt.points[p].x, bolt.points[p].y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      var imp = JV.Assets.get('fx-arc-impact');
      if (imp) {
        ctx.globalAlpha = k * 0.7;
        var is = 38;
        for (var q2 = 1; q2 < bolt.points.length; q2++) {
          ctx.drawImage(imp, bolt.points[q2].x - is / 2, bolt.points[q2].y - is / 2, is, is);
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  };

  World.prototype.drawAim = function (ctx) {
    var p = this.player;
    if (!p || p.dead) return;
    var input = this.game.input;
    var autoAim = p.autoAim || p.touchMode;
    var target = autoAim && p.aimTarget && !p.aimTarget.dead ? p.aimTarget : null;
    var x, y;
    if (target) {
      x = target.x; y = target.y;
      var radius = target.radius || 0;
      if (x + radius < this.camX || x - radius > this.camX + this.w ||
          y + radius < this.camY || y - radius > this.camY + this.h) {
        this.drawOffscreenLock(ctx, p, target);
        return;
      }
    } else if (!autoAim && input.pointer.active && input.pointer.type !== 'touch') {
      var screenAim = this.screenToWorld(input.pointer.x, input.pointer.y);
      x = screenAim.x; y = screenAim.y;
    } else {
      return;
    }

    var over = null;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      if (JV.dist2(x, y, e.x, e.y) < (e.radius + 14) * (e.radius + 14)) { over = e; break; }
    }
    var color = over ? 'rgba(255,79,123,0.9)' : 'rgba(79,227,255,0.7)';
    var R = over ? 17 : 13;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.1;
    ctx.globalCompositeOperation = 'lighter';

    if (target) {
      ctx.strokeStyle = 'rgba(79,227,255,0.13)';
      ctx.setLineDash([2, 8]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = color;
    }

    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - R - 8, y); ctx.lineTo(x - R + 2, y);
    ctx.moveTo(x + R - 2, y); ctx.lineTo(x + R + 8, y);
    ctx.moveTo(x, y - R - 8); ctx.lineTo(x, y - R + 2);
    ctx.moveTo(x, y + R - 2); ctx.lineTo(x, y + R + 8);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.fillRect(x - 1, y - 1, 2, 2);

    if (over) {
      ctx.font = '8px "Cascadia Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('TRAVA', x + R + 12, y - 5);
      ctx.fillStyle = 'rgba(255,79,123,0.5)';
      ctx.fillRect(x + R + 12, y, 34, 1);
    }

    // linha curta de mira
    ctx.strokeStyle = 'rgba(79,227,255,0.16)';
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.aim) * 26, p.y + Math.sin(p.aim) * 26);
    ctx.lineTo(p.x + Math.cos(p.aim) * 80, p.y + Math.sin(p.aim) * 80);
    ctx.stroke();
    ctx.restore();
  };

  World.prototype.drawOffscreenLock = function (ctx, player, target) {
    var angle = JV.angleTo(player.x, player.y, target.x, target.y);
    var x = JV.clamp(player.x + Math.cos(angle) * 77, this.camX + 24, this.camX + this.w - 24);
    var y = JV.clamp(player.y + Math.sin(angle) * 77, this.camY + 38, this.camY + this.h - 38);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(255, 129, 157, 0.95)';
    ctx.fillStyle = 'rgba(14, 5, 13, 0.92)';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.lineTo(9, 0);
    ctx.lineTo(-8, 8);
    ctx.lineTo(-3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  /* ---------------- mensagens ---------------- */

  World.prototype.log = function (msg, tone) {
    if (this.hud) this.hud.log(msg, tone);
  };

  World.prototype.throttledLog = function (key, msg, tone, seconds) {
    var now = this.time;
    if (this._logGate[key] && now - this._logGate[key] < seconds) return;
    this._logGate[key] = now;
    this.log(msg, tone);
  };

  World.prototype.xpFloat = function (x, y, text, color, size) {
    this.fx.texts.add(x, y, text, color, size);
  };

  JV.World = World;
})();
