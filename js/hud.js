/* ÓRION — HUD: telemetria, radar, registro e anúncios */
(function () {
  'use strict';

  var JV = window.JV;

  function HUD() {
    this.cockpit = new JV.Cockpit();
    this.touchReadouts = ['dash', 'missile', 'purge', 'overdrive'].map(function (action) {
      return document.getElementById('touch-' + action);
    });
    var id = function (x) { return document.getElementById(x); };
    this.el = {
      root: id('hud'),
      time: id('hud-time'),
      wave: id('hud-wave'),
      fleet: id('hud-fleet'),
      threat: id('hud-threat'),
      threatPct: id('hud-threat-pct'),
      enemies: id('hud-enemies'),
      waveStatus: id('hud-wave-status'),
      score: id('hud-score'),
      best: id('hud-best'),
      combo: id('hud-combo'),

      hull: id('hud-hull'),
      hullNum: id('hud-hull-num'),
      shield: id('hud-shield'),
      shieldNum: id('hud-shield-num'),
      energy: id('hud-energy'),
      energyNum: id('hud-energy-num'),
      heat: id('hud-heat'),
      heatNum: id('hud-heat-num'),
      vitalStatus: id('hud-vital-status'),

      modPulse: id('mod-pulse'),
      modMissile: id('mod-missile'),
      modDash: id('mod-dash'),
      modOd: id('mod-od'),

      loadPulse: id('load-pulse'),
      loadMissile: id('load-missile'),
      loadDash: id('load-dash'),
      loadOd: id('load-od'),
      pipsPulse: id('load-pulse-pips'),
      pipsMissile: id('load-missile-pips'),
      pipsDash: id('load-dash-pips'),
      pipsOd: id('load-od-pips'),

      bossBar: id('boss-bar'),
      bossKind: id('boss-kind'),
      bossName: id('boss-name'),
      bossPct: id('boss-pct'),
      bossFill: id('boss-fill'),

      radar: id('radar'),
      radarCount: id('radar-count'),
      radarRange: id('radar-range'),

      log: id('hud-log'),

      announce: id('announce'),
      annTop: id('ann-top'),
      annMain: id('ann-main'),
      annSub: id('ann-sub'),

      fps: id('hud-fps'),
      ent: id('hud-ent'),
      proj: id('hud-proj'),
      status: id('hud-status'),
      live: id('live-region'),

      powerWeapon: id('chip-weapon'),
      powerWeaponName: id('chip-weapon-name'),
      powerAim: id('chip-aim'),
      powerDrones: id('chip-drones'),
      powerShield: id('chip-shield'),
      powerAmmo: id('chip-ammo'),
      powerOd: id('chip-od'),
      xpLevel: id('xp-level'),
      xpTrack: id('xp-track'),
      xpFill: id('xp-fill'),
      xpNum: id('xp-num')
    };

    this.weaponSlots = Array.from(document.querySelectorAll('.weapon-slot'), function (slot) {
      return {
        slot: slot, weapon: slot.dataset.weapon, icon: slot.querySelector('img'), status: slot.querySelector('.sr-only'),
        charge: slot.querySelector('.weapon-charge'), progress: slot.querySelector('progress'),
        count: slot.querySelector('.charge-count')
      };
    });
    this.radarCtx = this.el.radar ? this.el.radar.getContext('2d') : null;
    this.accum = 0;
    this.radarAccum = 0;
    this.sweep = 0;
    this.annTimer = 0;
    this.missionTime = 0;
    this.best = parseInt(JV.storage.get('orion.best', '0'), 10) || 0;
    this._lastScore = -1;
    this._lastBest = -1;
    this.reset();
  }

  HUD.prototype.reset = function () {
    if (this.el.log) this.el.log.textContent = '';
    this.missionTime = 0;
    this.annTimer = 0;
    this.showBoss(false);
    if (this.el.announce) this.el.announce.classList.remove('show', 'danger');
    if (this.el.xpLevel) this.el.xpLevel.textContent = 'NÍVEL 1';
    if (this.el.xpFill) this.el.xpFill.style.transform = 'scaleX(0)';
    if (this.el.xpTrack) {
      this.el.xpTrack.setAttribute('aria-valuemax', '12');
      this.el.xpTrack.setAttribute('aria-valuenow', '0');
    }
    if (this.el.xpNum) this.el.xpNum.textContent = '0/12';
    if (this.el.powerAim) {
      this.el.powerAim.textContent = 'MIRA AUTO';
      this.el.powerAim.className = 'pchip good';
    }
    this.buildPips(this.el.pipsPulse, 8);
    this.buildPips(this.el.pipsMissile, 12);
    this.buildPips(this.el.pipsDash, 4);
    this.buildPips(this.el.pipsOd, 8);
    this._lastScore = -1;
    this._lastBest = -1;
    this.updateBest();
    this.log('Protocolo Órion inicializado. Enlace neural estabelecido.', 'good');
    this.log('Aguardando contato hostil. Ou o contrário, se preferir.', '');
  };

  HUD.prototype.buildPips = function (el, n) {
    if (!el) return;
    el.textContent = '';
    for (var i = 0; i < n; i++) el.appendChild(document.createElement('i'));
  };

  HUD.prototype.setPips = function (el, on, mode) {
    if (!el) return;
    var kids = el.children;
    for (var i = 0; i < kids.length; i++) {
      var active = i < on;
      kids[i].className = active ? (mode || 'on') : '';
    }
  };

  HUD.prototype.updateBest = function () {
    if (this.el.best) this.el.best.textContent = JV.pad(this.best, 6);
  };

  HUD.prototype.log = function (msg, tone) {
    if (!this.el.log) return;
    var li = document.createElement('li');
    if (tone) li.className = tone;
    var b = document.createElement('b');
    b.textContent = JV.clock(this.missionTime);
    li.appendChild(b);
    li.appendChild(document.createTextNode(msg));
    this.el.log.insertBefore(li, this.el.log.firstChild);
    while (this.el.log.children.length > 6) {
      this.el.log.removeChild(this.el.log.lastChild);
    }
  };

  HUD.prototype.announce = function (main, sub, tone, duration) {
    var a = this.el.announce;
    if (!a) return;
    this.el.annTop.textContent = tone === 'danger' ? 'ALERTA TÁTICO' : (tone === 'good' ? 'PROTOCOLO CONFIRMADO' : 'COMUNICADO');
    this.el.annMain.textContent = main;
    this.el.annSub.textContent = sub || '';
    a.classList.toggle('danger', tone === 'danger');
    a.classList.add('show');
    this.annTimer = duration || 2;
    if (this.el.live) {
      this.el.live.textContent = main + (sub ? '. ' + sub : '');
    }
  };

  HUD.prototype.showBoss = function (on) {
    if (this.el.bossBar) this.el.bossBar.hidden = !on;
  };

  HUD.prototype.update = function (world, dt) {
    var p = world.player;
    if (!p) return;
    this.missionTime = world.time;
    this.cockpit.update(world);

    if (this.annTimer > 0) {
      this.annTimer -= dt;
      if (this.annTimer <= 0 && this.el.announce) this.el.announce.classList.remove('show');
    }

    this.accum += dt;
    this.radarAccum += dt;

    if (this.radarAccum >= 0.05) {
      this.drawRadar(world, this.radarAccum);
      this.radarAccum = 0;
    }

    if (this.accum < 0.08) return;
    var frameDt = this.accum;
    this.accum = 0;

    var e = this.el;
    e.time.textContent = JV.clock(world.time);

    var score = Math.round(world.score);
    if (score !== this._lastScore) {
      e.score.textContent = JV.pad(score, 6);
      this._lastScore = score;
      if (score > this.best) {
        this.best = score;
      }
      if (this.best !== this._lastBest) {
        this.updateBest();
        this._lastBest = this.best;
      }
    }

    e.wave.textContent = JV.pad(Math.max(1, world.wave), 2);
    if (e.fleet.textContent !== world.fleet.name) e.fleet.textContent = world.fleet.name;
    var threat = Math.round(world.threat);
    e.threat.style.width = threat + '%';
    e.threatPct.textContent = threat + '%';
    var hostiles = 0;
    for (var i = 0; i < world.enemies.length; i++) if (!world.enemies[i].dead) hostiles++;
    var inbound = world.spawnQueue ? world.spawnQueue.length : 0;
    e.enemies.textContent = hostiles + (inbound ? ' +' + inbound : '') + (hostiles === 1 && !inbound ? ' HOSTIL' : ' HOSTIS');
    e.waveStatus.textContent = world.waveState === 'salvage' ? 'RECUPERAÇÃO' : world.waveState === 'intermission'
      ? (world.levelQueue > 0 ? 'MELHORIAS' : 'ENTRADA ' + Math.max(0, world.intermission).toFixed(1) + 's')
      : (world.waveState === 'upgrade' ? 'MELHORIA' : (world.boss ? 'COMANDO' : 'COMBATE'));
    e.combo.textContent = '×' + world.mult.toFixed(1);
    e.combo.style.color = world.mult > 2 ? '#ffb454' : (world.mult > 1.3 ? '#9ff2ff' : '');

    var hp = JV.clamp(p.hull / p.hullMax, 0, 1);
    var sh = JV.clamp(p.shield / p.shieldMax, 0, 1);
    var en = JV.clamp(p.energy / p.energyMax, 0, 1);
    var he = JV.clamp(p.heat / 100, 0, 1);

    e.hull.style.width = (hp * 100).toFixed(1) + '%';
    e.shield.style.width = (sh * 100).toFixed(1) + '%';
    e.energy.style.width = (en * 100).toFixed(1) + '%';
    e.heat.style.width = (he * 100).toFixed(1) + '%';
    e.hullNum.textContent = Math.ceil(p.hull);
    e.shieldNum.textContent = Math.ceil(p.shield);
    e.energyNum.textContent = Math.ceil(p.energy);
    e.heatNum.textContent = Math.ceil(p.heat);

    var status = 'SISTEMAS NOMINAIS';
    if (p.overheat) status = 'CANHÃO SUPERAQUECIDO · R';
    else if (p.hull <= 30) status = 'CASCO CRÍTICO · EVASÃO';
    else if (p.shield <= 0) status = 'ESCUDO OFFLINE';
    else if (p.shield < 30) status = 'ESCUDO FRAGILIZADO';
    else if (p.heat > 75) status = 'CALOR ALTO · PURGA R';
    else if (p.odTime > 0) status = 'OVERDRIVE ATIVO';
    e.vitalStatus.textContent = status;

    // módulos
    e.modPulse.textContent = p.overheat ? 'SUPERAQUECIDO' : 'PRONTO';
    this.setModuleState(e.modPulse.parentNode, p.overheat ? 'hot' : 'ready');
    e.modMissile.textContent = p.missiles + '/' + p.maxMissiles;
    this.setModuleState(e.modMissile.parentNode, p.missiles === 0 ? 'off' : '');
    var dashReady = p.dashCd <= 0 && p.energy >= p.dashCost;
    e.modDash.textContent = dashReady ? 'PRONTO' : (p.energy < p.dashCost ? 'SEM ENERGIA' : p.dashCd.toFixed(1) + 's');
    this.setModuleState(e.modDash.parentNode, dashReady ? 'ready' : '');
    if (p.odTime > 0) {
      e.modOd.textContent = 'ATIVO ' + p.odTime.toFixed(1) + 's';
      this.setModuleState(e.modOd.parentNode, 'hot');
    } else if (p.overdrive >= 100) {
      e.modOd.textContent = 'PRONTO [Q]';
      this.setModuleState(e.modOd.parentNode, 'ready');
    } else {
      e.modOd.textContent = Math.floor(p.overdrive) + '%';
      this.setModuleState(e.modOd.parentNode, '');
    }

    if (JV.coarsePointer) {
      var labels = [
        dashReady ? 'Pronto' : p.energy < p.dashCost ? 'Sem energia' : Math.ceil(p.dashCd) + ' s',
        p.missiles + '/' + p.maxMissiles,
        p.ventCd > 0 ? 'Recarga' : Math.round(p.heat) + '% calor',
        p.odTime > 0 ? 'Ativo' : p.overdrive >= 100 ? 'Pronto' : Math.floor(p.overdrive) + '%'
      ];
      var ready = [dashReady, p.missiles > 0 && p.missileCd <= 0, p.ventCd <= 0 && p.heat > 8, p.overdrive >= 100 && p.odTime <= 0];
      this.touchReadouts.forEach(function (readout, i) {
        if (readout.textContent !== labels[i]) readout.textContent = labels[i];
        var state = ready[i] ? 'true' : 'false';
        if (readout.parentElement.dataset.ready !== state) readout.parentElement.dataset.ready = state;
      });
    }

    e.loadPulse.textContent = p.weaponLabel() + ' · ' + (p.overheat ? 'PURGA [R]' : Math.round(p.heat) + '%');
    e.loadMissile.textContent = p.missiles + '/' + p.maxMissiles;
    e.loadDash.textContent = dashReady ? 'PRONTO' : (p.dashCd > 0 ? 'RECARGA ' + p.dashCd.toFixed(1) + 's' : 'ENERGIA INSUFICIENTE');
    e.loadOd.textContent = p.odTime > 0 ? 'ATIVO · ' + p.odTime.toFixed(1) + 's' : (p.overdrive >= 100 ? 'DISPONÍVEL · Q' : 'CARGA ' + Math.floor(p.overdrive) + '%');

    this.setPips(e.pipsPulse, Math.round((1 - he) * 8), p.overheat ? 'hot' : 'on');
    this.setPips(e.pipsMissile, Math.round(p.missiles / p.maxMissiles * 12), 'on');
    this.setPips(e.pipsDash, dashReady ? 4 : Math.max(0, Math.round((1 - Math.max(0, p.dashCd) / p.dashRecovery) * 4)), 'on');
    this.setPips(e.pipsOd, Math.round(p.overdrive / 100 * 8), 'hot');

    if (e.powerWeapon) {
      if (e.powerWeaponName) e.powerWeaponName.textContent = p.weaponLabel() + ' MK' + p.weaponTier;
      e.powerWeapon.className = 'pchip' + (p.overheat ? ' bad' : (p.heat > 70 ? ' hot' : ''));
    }
    this.weaponSlots.forEach(function (entry, index) {
      var slot = entry.slot;
      var weapon = entry.weapon;
      var status = p.weapons[weapon] ? 'equipped' : index < world.weaponDrops ? 'dropped' : 'pending';
      if (slot.dataset.status !== status) {
        slot.dataset.status = status;
        entry.status.textContent = status === 'equipped' ? ', equipado' : status === 'dropped' ? ', no campo' : ', por encontrar';
      }
      var equipped = status === 'equipped';
      if (entry.charge.hidden === equipped) entry.charge.hidden = !equipped;
      var special = equipped && p.superUntil[weapon] > world.time ? 'true' : 'false';
      if (slot.dataset.super !== special) slot.dataset.super = special;
      var maxCharge = p.superLimit(weapon);
      var shownCharge = Math.min(maxCharge, p.superCharge[weapon]);
      if (entry.progress.max !== maxCharge || entry.progress.value !== shownCharge) {
        entry.progress.max = maxCharge;
        entry.progress.value = shownCharge;
        entry.count.textContent = entry.progress.value + '/' + entry.progress.max;
      }
      var icon = entry.icon;
      if (icon.hidden) {
        var image = JV.Assets.get('weapon-' + weapon);
        if (image) { icon.src = image.src; icon.hidden = false; }
      }
    });
    if (e.powerAim) {
      e.powerAim.textContent = p.autoAim ? 'MIRA AUTO' : 'MIRA MANUAL';
      e.powerAim.className = 'pchip' + (p.autoAim ? ' good' : '');
    }
    if (e.powerDrones) {
      var online = p.drones.filter(function (drone) { return drone.flight === 'escort'; }).length;
      e.powerDrones.textContent = online === p.drones.length
        ? 'DRONES ' + online + '/15'
        : 'ATIVOS ' + online + '/' + p.drones.length;
    }
    if (e.powerAmmo) e.powerAmmo.textContent = 'MÍSSEIS ' + p.missiles + '/' + p.maxMissiles;
    if (e.powerOd) {
      e.powerOd.textContent = p.odTime > 0 ? 'OVERDRIVE ATIVO' : (p.overdrive >= 100 ? 'OVERDRIVE Q' : 'OVERDRIVE ' + Math.floor(p.overdrive) + '%');
      e.powerOd.className = 'pchip' + (p.odTime > 0 || p.overdrive >= 100 ? ' hot' : '');
    }
    if (e.xpLevel) e.xpLevel.textContent = 'NÍVEL ' + world.level + (JV.coarsePointer ? '' : ' · CASCO ' + (JV.FleetArt.stage(world.level) + 1));
    if (e.xpFill) {
      var xpK = JV.clamp(world.xp / world.xpNext, 0, 1);
      e.xpFill.style.transform = 'scaleX(' + xpK.toFixed(3) + ')';
    }
    if (e.xpNum) e.xpNum.textContent = Math.floor(world.xp) + '/' + world.xpNext;
    if (e.xpTrack) {
      var xpMax = String(world.xpNext);
      var xpNow = String(Math.min(world.xpNext, Math.floor(world.xp)));
      if (e.xpTrack.getAttribute('aria-valuemax') !== xpMax) e.xpTrack.setAttribute('aria-valuemax', xpMax);
      if (e.xpTrack.getAttribute('aria-valuenow') !== xpNow) e.xpTrack.setAttribute('aria-valuenow', xpNow);
    }

    // chefe
    var boss = world.boss || world.miniBoss;
    if (boss && !boss.dead) {
      var bk = JV.clamp(boss.hp / boss.maxHp, 0, 1);
      this.showBoss(true);
      e.bossFill.style.width = (bk * 100).toFixed(1) + '%';
      e.bossPct.textContent = Math.ceil(bk * 100) + '%';
      e.bossKind.textContent = boss.miniBoss ? 'MINIBOSS' : 'CHEFE DE FROTA';
      e.bossName.textContent = boss.name.toUpperCase() + (boss.miniBoss ? '' : ' · FASE ' + boss.phase);
    } else {
      this.showBoss(false);
    }

    e.fps.textContent = Math.round(world.game.fps || 60);
    e.ent.textContent = world.enemies.length + world.pickups.length + world.portals.length;
    e.proj.textContent = world.bullets.length;
    e.status.textContent = world.waveState === 'salvage' ? 'RECUPERAÇÃO' : world.waveState === 'intermission' ? 'STANDBY' : (world.waveState === 'upgrade' ? 'EVOLUÇÃO' : (p.dead ? 'OFFLINE' : 'EM OPERAÇÃO'));
    e.radarCount.textContent = hostiles;
    e.radarRange.textContent = 'ALCANCE ' + (world.boss ? '3.2' : '2.4') + ' KM';

    // desvio de layout mínimo
    void frameDt;
  };

  HUD.prototype.setModuleState = function (el, cls) {
    if (!el) return;
    el.classList.remove('hot', 'ready', 'off');
    if (cls) el.classList.add(cls);
  };

  HUD.prototype.drawRadar = function (world, dt) {
    var ctx = this.radarCtx;
    if (!ctx) return;
    var c = this.el.radar;
    var W = c.width, H = c.height;
    var cx = W / 2, cy = H / 2;
    var R = W * 0.47;
    var p = world.player;

    this.sweep += dt * 1.15;

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    var bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    bg.addColorStop(0, 'rgba(10,40,52,0.5)');
    bg.addColorStop(1, 'rgba(3,10,15,0.85)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // anéis
    ctx.strokeStyle = 'rgba(79,227,255,0.16)';
    ctx.lineWidth = 1;
    for (var r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (R * r) / 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(79,227,255,0.10)';
    ctx.beginPath();
    ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy);
    ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R);
    ctx.stroke();

    // varredura
    var sweepAngle = this.sweep % (Math.PI * 2);
    for (var s = 0; s < 16; s++) {
      var a0 = sweepAngle - s * 0.035;
      ctx.strokeStyle = 'rgba(79,227,255,' + ((1 - s / 16) * 0.16).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(168,244,255,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sweepAngle) * R, cy + Math.sin(sweepAngle) * R);
    ctx.stroke();

    if (p) {
      var range = world.boss ? 1500 : 1100;
      var scale = R / range;

      // coletáveis
      for (var k = 0; k < world.pickups.length; k++) {
        var pk = world.pickups[k];
        var px = cx + (pk.x - p.x) * scale;
        var py = cy + (pk.y - p.y) * scale;
        if (JV.dist(cx, cy, px, py) > R - 4) continue;
        ctx.fillStyle = 'rgba(109,255,176,0.75)';
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }

      var expedition = world.expedition;
      if (expedition) {
        var a = expedition.carrier;
        var ux = cx + (a.x - p.x) * scale, uy = cy + (a.y - p.y) * scale;
        if (JV.dist(cx, cy, ux, uy) < R - 6) {
          ctx.strokeStyle = a.disabled ? '#946953' : '#f8c477';
          ctx.lineWidth = 1.65;
          ctx.strokeRect(ux - 4, uy - 2.5, 8, 5);
        }
      }

      // hostis
      for (var i = 0; i < world.enemies.length; i++) {
        var e = world.enemies[i];
        if (e.dead) continue;
        var ex = cx + (e.x - p.x) * scale;
        var ey = cy + (e.y - p.y) * scale;
        if (JV.dist(cx, cy, ex, ey) > R - 4) continue;
        if (e.type === 'boss') {
          ctx.fillStyle = 'rgba(255,47,98,0.95)';
          ctx.beginPath();
          ctx.arc(ex, ey, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,47,98,0.5)';
          ctx.beginPath();
          ctx.arc(ex, ey, 11 + Math.sin(this.sweep * 3) * 2, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          var col = e.type === 'turret' ? '154,123,255' : (e.type === 'bomber' ? '255,180,84' : '255,79,123');
          ctx.fillStyle = 'rgba(' + col + ',0.9)';
          ctx.beginPath();
          ctx.arc(ex, ey, e.type === 'bomber' ? 4 : 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // jogador
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.angle);
      ctx.fillStyle = 'rgba(168,244,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-5, 5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-5, -5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // cone de mira
      ctx.strokeStyle = 'rgba(79,227,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(p.aim) * R * 0.75, cy + Math.sin(p.aim) * R * 0.75);
      ctx.stroke();
    }

    ctx.restore();

    // borda
    ctx.strokeStyle = 'rgba(79,227,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
  };

  JV.HUD = HUD;
})();
