/* ÓRION — operação, economia da missão e nave de apoio Arca-07 */
(function () {
  'use strict';

  var JV = window.JV;
  var supportColor = '#f8c477';
  var strategies = {
    escort: {name: 'Escolta', desc: 'Arca-07 começa a missão com uma segunda torre de pulso.'},
    pilot: {name: 'Vanguarda', desc: 'Interceptor começa a missão com +20 de escudo.'},
    repair: {name: 'Logística', desc: 'Comece com 24 sucatas e quatro mísseis a mais.'}
  };
  var research = [
    {id:'hull', name:'Liga de memória', desc:'+10 de casco inicial por patente.', max:3, cost:2},
    {id:'carrier', name:'Núcleo da Arca', desc:'+25 de escudo inicial do porta-aviões por patente.', max:3, cost:2},
    {id:'salvage', name:'Triagem orbital', desc:'+5 sucatas por onda concluída por patente.', max:3, cost:2}
  ];

  function writeMeta(meta) { JV.storage.set('orion.arka.v1', JSON.stringify(meta)); }

  JV.ArkaResearch = {
    load: function () {
      var saved;
      try { saved = JSON.parse(JV.storage.get('orion.arka.v1', '{}')); } catch (_) { saved = {}; }
      saved = saved || {};
      var levels = {};
      research.forEach(function (entry) {
        levels[entry.id] = JV.clamp(Math.floor(Number(saved.levels && saved.levels[entry.id]) || 0), 0, entry.max);
      });
      return {
        cores: JV.clamp(Math.floor(Number(saved.cores) || 0), 0, 99999), levels: levels,
        doctrine: Object.hasOwn(strategies, saved.doctrine) ? saved.doctrine : 'escort'
      };
    },
    save: writeMeta,
    doctrines: strategies,
    tree: research
  };

  function addCapacity(obj, name, amount) {
    obj[name + 'Max'] += amount;
    obj[name] += amount;
  }

  function Arka(world, player, meta) {
    this.world = world;
    this.player = player;
    this.place();
    this.hull = this.hullMax = 265;
    this.shield = this.shieldMax = 120 + meta.levels.carrier * 25;
    this.cooldowns = {gun: 0.3, rail: 0.4, silo: 0.7, intercept: 0};
    this.modules = Object.create(null);
    this.wings = [];
    this.launchWait = 1.5;
    this.hitWait = 5;
    this.contactWait = 0;
    this.hitFlash = 0;
    this.disabled = false;
    var doctrine = meta.doctrine;
    this.guns = doctrine === 'escort' ? 2 : 1;
    var hull = 10 * meta.levels.hull;
    addCapacity(player, 'hull', hull);
    if (doctrine === 'pilot') addCapacity(player, 'shield', 20);
    if (doctrine === 'repair') player.missiles += 4;
  }

  Arka.prototype.place = function () {
    var w = this.world;
    var bounds = w.bounds;
    var portrait = w.game.w <= 720 && w.game.h > w.game.w;
    this.renderWidth = JV.coarsePointer
      ? Math.min(w.game.w * 0.39, portrait ? 180 : 155) / w.game.zoom
      : Math.min(w.w * 0.56, w.h < 500 ? 260 : 352);
    this.scale = this.renderWidth / 213;
    var edge = JV.clamp(w.w * 0.034, 14, 57);
    var anchorX = w.camX + w.w - edge - this.renderWidth / 2;
    var formationY = JV.coarsePointer ? Math.max(portrait ? 134 : 104, w.game.h * 0.20) / w.game.zoom
      : Math.max(portrait ? 188 : 124, w.h * 0.23);
    var anchorY = w.camY + formationY + Math.sin(w.time * 1.35) * 3;
    var half = this.renderWidth / 2;
    this.x = JV.clamp(anchorX, bounds.x + half, bounds.x + bounds.w - half);
    this.y = JV.clamp(anchorY, bounds.y + 62, bounds.y + bounds.h - 62);
  };

  Arka.prototype.droneBay = function (index) {
    // Duas fileiras de sete conectores e uma posição no círculo de pouso dianteiro.
    var deckX = index < 14 ? -32 + index % 7 * 6 : 35;
    var deckY = index < 14 ? (index < 7 ? -2.5 : 5.5) : -3;
    return {
      x: this.x + deckX * this.scale,
      y: this.y + deckY * this.scale
    };
  };

  Arka.prototype.shoot = function (x, y, enemy, options) {
    var angle = JV.angleTo(x, y, enemy.x, enemy.y);
    this.world.spawnBullet(Object.assign({
      x: x, y: y, angle: angle, team: 'player', color: supportColor, target: enemy
    }, options));
    this.world.stats.shots++;
  };

  Arka.prototype.hits = function (x, y, radius) {
    return !this.disabled && Math.pow((x - this.x) / (83 * this.scale + radius), 2) + Math.pow((y - this.y) / (40 * this.scale + radius), 2) < 1;
  };

  Arka.prototype.damage = function (amount) {
    if (this.disabled) return;
    this.hitWait = 4;
    this.hitFlash = 0.22;
    var absorbed = Math.min(amount, this.shield);
    this.shield -= absorbed;
    var armor = this.modules.bulkhead || 0;
    this.hull = Math.max(0, this.hull - (amount - absorbed) * (1 - armor * 0.07));
    if (this.hull > 0) return;
    this.disabled = true;
    this.wings.length = 0;
    var w = this.world;
    w.fx.explosion(this.x, this.y, supportColor, 2.4);
    w.hud.announce('ARCA-07 AVARIADA', 'COMBATE OFFLINE ATÉ A PRÓXIMA DOCAGEM', 'danger', 2.2);
    w.log('Arca-07 desativada. A tripulação pode reativá-la no próximo ponto de docagem.', 'bad');
  };

  Arka.prototype.dock = function () {
    this.disabled = false;
    this.wings.length = 0;
    this.hull = Math.min(this.hullMax, this.hull + this.hullMax * 0.32 + (this.modules.workshop || 0) * 12);
    this.shield = this.shieldMax;
  };

  Arka.prototype.updateWings = function (dt, target) {
    var bay = this.modules.catapult || 0;
    var scale = this.scale;
    this.launchWait -= dt;
    if (target && this.launchWait <= 0 && this.wings.length < 1 + bay) {
      this.launchWait = 5.3 - bay * 0.65;
      this.wings.push({x:this.x + 58 * scale, y:this.y, age:0, angle:0, fire:0.18});
      this.world.fx.shocks.add(this.x + 76 * scale, this.y, 28, '#acffec', 0.3, 1.7);
    }
    for (var i = this.wings.length - 1; i >= 0; i--) {
      var wing = this.wings[i];
      wing.age += dt;
      wing.fire -= dt;
      if (wing.age > 10.5 + bay * 1.5) {
        wing.x = JV.damp(wing.x, this.x - 22 * scale, 2.4, dt);
        wing.y = JV.damp(wing.y, this.y, 2.4, dt);
        wing.angle = JV.angleTo(wing.x, wing.y, this.x - 22 * scale, this.y);
        if (JV.dist2(wing.x, wing.y, this.x - 22 * scale, this.y) < 17 * 17) this.wings.splice(i, 1);
      } else {
        var origin = target || this;
        var a = wing.age * 1.5 + i * Math.PI / 3;
        wing.x = JV.damp(wing.x, origin.x + Math.cos(a) * 138, 2.6, dt);
        wing.y = JV.damp(wing.y, origin.y + Math.sin(a) * 92, 2.6, dt);
        wing.angle = JV.angleTo(wing.x, wing.y, origin.x, origin.y);
        if (target && wing.fire <= 0 && JV.dist2(wing.x, wing.y, target.x, target.y) < 390 * 390) {
          wing.fire = 0.77 - bay * 0.09;
          this.shoot(wing.x, wing.y, target, {speed:820, type:'ally', damage:3 + bay * 2, radius:2.6, life:0.8, color:'#acffec'});
        }
      }
    }
  };

  Arka.prototype.update = function (dt) {
    var p = this.player, w = this.world;
    if (!p || p.dead) return;
    this.place();
    var scale = this.scale;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.disabled) return;

    this.hitWait -= dt;
    this.contactWait -= dt;
    if (this.hitWait <= 0) this.shield = Math.min(this.shieldMax, this.shield + dt * (9 + (this.modules.shield || 0) * 3));
    var workshop = this.modules.workshop || 0;
    var field = this.modules.field || 0;
    // A distância física até a formação cresce com a largura da câmera.
    var formationRange = workshop || field ? JV.dist(this.x, this.y, w.camX + w.w / 2, w.camY + w.h / 2) + 35 : 0;
    var repairRange = Math.max(285, formationRange);
    if (workshop && JV.dist2(this.x, this.y, p.x, p.y) < repairRange * repairRange) {
      p.hull = Math.min(p.hullMax, p.hull + dt * (0.3 + workshop * 0.38));
    }
    var shieldRange = repairRange + 30;
    if (field && JV.dist2(this.x, this.y, p.x, p.y) < shieldRange * shieldRange && this.shield > this.shieldMax * 0.2) {
      var supply = Math.min(p.shieldMax - p.shield, dt * (2 + field * 1.6));
      p.shield += supply;
      this.shield -= supply * 0.48;
    }
    if (w.waveState !== 'active') { this.updateWings(dt, null); return; }

    var target = w.findNearestEnemy(this.x, this.y, Math.max(735, w.w * 0.59));
    this.updateWings(dt, target);
    var cd = this.cooldowns, mounts = this.modules;
    cd.gun -= dt; cd.rail -= dt; cd.silo -= dt; cd.intercept -= dt;
    if (target) {
      if (this.contactWait <= 0 && this.hits(target.x, target.y, target.radius)) {
        this.contactWait = 0.65;
        this.damage(target.contact || 9);
        if (this.disabled) return;
      }
      if (cd.gun <= 0) {
        cd.gun = 0.8 - (mounts.turret || 0) * 0.09;
        for (var i = 0; i < this.guns; i++) {
          this.shoot(this.x + 14 * scale, this.y + (i - (this.guns - 1) / 2) * 19 * scale, target,
            {speed:840, type:'ally', damage: 5.5 + (mounts.turret || 0) * 2.7, radius:3.2, life:1.1});
        }
      }
      if (mounts.rail && cd.rail <= 0) {
        cd.rail = 2.8 - mounts.rail * 0.28;
        this.shoot(this.x + 64 * scale, this.y, target, {speed:1280, type:'ally-lance', color:'#c4f4ff',
          damage:24 + mounts.rail * 15, radius:5, life:1.2, pierce:2 + mounts.rail});
      }
      if (mounts.silo && cd.silo <= 0) {
        cd.silo = 4.2 - mounts.silo * 0.35;
        for (var tube = 0; tube < mounts.silo + 1; tube++) {
          this.shoot(this.x - 28 * scale, this.y + (tube - mounts.silo / 2) * 19 * scale, target,
            {speed:400, type:'ally-missile', damage:22 + mounts.silo * 5, radius:4.4, life:3,
              homing:3.5, splash:54 + mounts.silo * 12});
        }
      }
    }
    if (mounts.flak && cd.intercept <= 0) {
      for (var j = 0; j < w.bullets.length; j++) {
        var shot = w.bullets[j];
        var range = 96 + mounts.flak * 26;
        if (!shot.dead && shot.team === 'enemy' && JV.dist2(this.x, this.y, shot.x, shot.y) < range * range) {
          shot.dead = true;
          cd.intercept = 1.18 - mounts.flak * 0.21;
          w.fx.shocks.add(shot.x, shot.y, 30, supportColor, 0.27, 2);
          break;
        }
      }
    }
  };

  Arka.prototype.draw = function (ctx) {
    var w = this.world;
    var fighter = JV.Assets.get('ship-wing');
    this.wings.forEach(function (wing) {
      ctx.save();
      ctx.translate(wing.x, wing.y);
      ctx.rotate(wing.angle);
      if (fighter) {
        ctx.drawImage(fighter, -18, -18, 36, 36);
        ctx.restore();
        return;
      }
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(-6, 8); ctx.lineTo(-3, 2);
      ctx.lineTo(-15, 0); ctx.lineTo(-3, -2); ctx.lineTo(-6, -8);
      ctx.closePath();
      ctx.fillStyle = '#234c5b'; ctx.fill();
      ctx.strokeStyle = '#acffec'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
    });
    if (Math.abs(this.x - w.camX - w.w / 2) > w.w / 2 + this.renderWidth / 2 ||
        Math.abs(this.y - w.camY - w.h / 2) > w.h / 2 + 90) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.scale, this.scale);
    if (this.disabled) ctx.globalAlpha = 0.51;
    var sprite = JV.Assets.get('arka-carrier');
    var labelY = -50;
    if (sprite) {
      var width = 213, height = width * sprite.height / sprite.width;
      labelY = -height / 2 - 9;
      ctx.drawImage(sprite, -width / 2, -height / 2, width, height);
    } else {
      ctx.beginPath();
      ctx.moveTo(-98, -34); ctx.lineTo(-72, -41); ctx.lineTo(37, -33); ctx.lineTo(96, -11);
      ctx.lineTo(96, 11); ctx.lineTo(37, 33); ctx.lineTo(-72, 41); ctx.lineTo(-98, 34); ctx.closePath();
      ctx.fillStyle = '#233648'; ctx.fill(); ctx.strokeStyle = supportColor; ctx.stroke();
      ctx.fillStyle = '#0c1824'; ctx.fillRect(-73, -11, 127, 22);
      ctx.fillStyle = supportColor; ctx.fillRect(-60, -1, 111, 2);
    }
    ctx.strokeStyle = 'rgba(249,195,110,0.45)';
    ctx.lineWidth = 1.4;
    for (var i = 0; i < this.guns; i++) {
      ctx.beginPath();
      ctx.arc(13, (i - (this.guns - 1) / 2) * 19, 4.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.modules.rail) { ctx.fillStyle = '#c4f4ff'; ctx.fillRect(42, -2, 39, 4); }
    if (this.modules.silo) { ctx.fillStyle = supportColor; ctx.fillRect(-38, -24, 13, 5); ctx.fillRect(-38, 19, 13, 5); }
    if (this.hitFlash > 0 || this.modules.field) {
      ctx.strokeStyle = this.hitFlash > 0 ? 'rgba(147,226,255,0.62)' : 'rgba(147,226,255,0.21)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 111, 58, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = '700 10px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = supportColor;
    ctx.fillText(this.disabled ? 'ARCA-07 · AVARIADA' : 'ARCA-07 · ALIADA', 0, labelY);
    ctx.fillStyle = '#1d2630'; ctx.fillRect(-45, 54, 90, 3);
    ctx.fillStyle = supportColor; ctx.fillRect(-45, 54, 90 * this.hull / this.hullMax, 3);
    ctx.fillStyle = '#82ddff'; ctx.fillRect(-45, 60, 90 * this.shield / this.shieldMax, 2);
    ctx.restore();
  };

  var shop = {
    ship: [
      {id:'armor', name:'Compósito adaptativo', max:3, cost:44, desc:'+22 de casco máximo e 6% de resistência por nível.', buy:function (p) { addCapacity(p, 'hull', 22); p.hullArmor += 0.06; }},
      {id:'battery', name:'Escudo em fase', max:3, cost:42, desc:'+25 de escudo máximo e +12% de regeneração.', buy:function (p) { addCapacity(p, 'shield', 25); p.shieldRegenMult += 0.12; }},
      {id:'accelerator', name:'Acelerador de canhões', max:3, cost:45, desc:'+13% de dano nas armas e nos supers.', buy:function (p) { p.damageMult += 0.13; }},
      {id:'reactor', name:'Reator de impulso', max:3, cost:40, desc:'+20 de energia, impulso mais barato e recuperação mais rápida.', buy:function (p) { addCapacity(p, 'energy', 20); p.dashCost -= 2; p.dashRecovery *= 0.91; }},
      {id:'training', name:'Banco de testes', max:3, cost:38, desc:'Cada drone ganha 1 nível e aprende 15% mais rápido. Se o hangar estiver vazio, instala o Sincronizador.', buy:function (p) {
        p.droneXpMult += 0.15;
        if (!p.drones.length) p.addDrone('relay'); else p.drones.forEach(function (drone) { drone.upgrade(); });
      }},
      {id:'overhaul', name:'Revisão de emergência', max:1, cost:22, service:true, desc:'Recupera 55% do casco, recarrega o escudo e troca o para-brisa.', buy:function (p) {
        p.hull = Math.min(p.hullMax, p.hull + p.hullMax * 0.55); p.shield = p.shieldMax; p.cockpitWear = 0; p.cockpitImpact = null;
      }}
    ],
    carrier: [
      {id:'turret', name:'Bateria dorsal', max:3, cost:43, desc:'Instala outra torre de pulso e melhora a cadência da bateria.', buy:function (p, ship) { ship.guns++; }},
      {id:'rail', name:'Canhão de trilho', max:3, cost:52, desc:'Instala um canhão perfurante. Cada nível aumenta dano e perfuração.'},
      {id:'silo', name:'Silo de torpedos', max:3, cost:56, desc:'Dispara torpedos guiados em área. Cada nível acrescenta um tubo.'},
      {id:'catapult', name:'Catapulta de caças', max:3, cost:47, desc:'Lança mais caças aliados, aumenta o dano deles e prolonga as patrulhas.'},
      {id:'shield', name:'Escudo de frota', max:3, cost:42, desc:'+55 de escudo da Arca e regeneração mais rápida.', buy:function (p, ship) { addCapacity(ship, 'shield', 55); }},
      {id:'bulkhead', name:'Anteparas blindadas', max:3, cost:41, desc:'+60 de casco da Arca e 7% de resistência por nível.', buy:function (p, ship) { addCapacity(ship, 'hull', 60); }},
      {id:'field', name:'Campo compartilhado', max:3, cost:45, desc:'Transfere carga do escudo da Arca para o Interceptor que estiver próximo.'},
      {id:'workshop', name:'Oficina de campanha', max:3, cost:39, desc:'Repara o Interceptor próximo e amplia o reparo da Arca durante a docagem.'},
      {id:'flak', name:'Defesa de ponto', max:3, cost:40, desc:'Intercepta projéteis perto da Arca. Cada nível aumenta o alcance e a frequência.'}
    ]
  };
  var shipStock = Object.create(null);
  Object.keys(shop).forEach(function (group) {
    shop[group].forEach(function (o) { shipStock[o.id] = o; });
  });

  function Expedition(world, player, meta) {
    this.world = world;
    this.meta = meta;
    this.carrier = new Arka(world, player, meta);
    this.scrap = meta.doctrine === 'repair' ? 24 : 0;
    this.runCores = 0;
    this.awardedThrough = 0;
    this.dockedThrough = 0;
    this.shipModules = Object.create(null);
    this.services = Object.create(null);
    this.offers = new Set();
  }

  Expedition.prototype.waveReward = function (wave) {
    if (wave <= this.awardedThrough) return;
    this.awardedThrough = wave;
    this.scrap += 21 + Math.min(22, Math.floor(wave * 1.6)) + this.meta.levels.salvage * 5 + (wave % 5 === 0 ? 26 : 0);
    var cores = wave === 2 ? 1 : (wave % 5 === 0 ? 2 + Math.floor(wave / 25) : 0);
    if (cores) {
      this.runCores += cores;
      this.meta.cores += cores;
      writeMeta(this.meta);
    }
  };

  Expedition.prototype.shouldDock = function () {
    var w = this.world.wave;
    return w > this.dockedThrough && (w === 2 || w % 5 === 0);
  };

  Expedition.prototype.dock = function () {
    this.dockedThrough = this.world.wave;
    this.services = Object.create(null);
    var active = shop.ship.concat(shop.carrier).filter(function (o) { return !o.service && this.level(o.id) < o.max; }, this);
    this.offers.clear();
    for (var i = 0; i < 3 && active.length; i++) {
      var slot = Math.floor(Math.random() * active.length);
      this.offers.add(active.splice(slot, 1)[0].id);
    }
    this.carrier.dock();
  };

  Expedition.prototype.level = function (id) {
    return this.shipModules[id] || this.carrier.modules[id] || this.services[id] || 0;
  };

  Expedition.prototype.price = function (id) {
    return Math.ceil((shipStock[id].cost + this.level(id) * 17) * (this.offers.has(id) ? 0.75 : 1));
  };

  Expedition.prototype.buy = function (group, id) {
    if (this.world.game.state !== 'hangar' || this.world.waveState !== 'docked' || !shop[group]) return false;
    var o = shop[group].find(function (item) { return item.id === id; });
    if (!o || this.level(id) >= o.max || this.scrap < this.price(id)) return false;
    this.scrap -= this.price(id);
    var ledger = o.service ? this.services : (group === 'ship' ? this.shipModules : this.carrier.modules);
    ledger[id] = (ledger[id] || 0) + 1;
    if (o.buy) o.buy(this.world.player, this.carrier);
    this.offers.delete(id);
    return true;
  };

  JV.Expedition = Expedition;
  JV.ArkaShop = shop;
})();
