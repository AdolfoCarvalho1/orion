/* ÓRION — bootstrap, estados, loop e debug */
(function () {
  'use strict';

  var JV = window.JV;
  var STEP = 1 / 60;

  function Game(updateView) {
    this.updateView = updateView;
    this.canvas = document.getElementById('stage');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.dpr = 1;
    this.zoom = 1;
    this.state = 'boot';
    this.research = JV.ArkaResearch.load();
    this.last = 0;
    this.acc = 0;
    this.fps = 60;
    this.longFrames = 0;
    this.resizePending = false;
    this.gameoverAt = 0;
    this.gameoverShown = false;
    this.runStartBest = 0;
    var paint = JV.storage.get('orion.shipColor', 'cyan');
    var profile = JV.storage.get('orion.flightProfile', 'standard');
    var trim = JV.storage.get('orion.shipTrim', 'titanium');
    this.shipTrim = ['titanium', 'ceramic', 'stealth'].includes(trim) ? trim : 'titanium';
    this.shipPalette = Object.hasOwn(JV.SHIP_COLORS, paint) ? paint : 'cyan';
    this.shipColor = JV.SHIP_COLORS[this.shipPalette];
    this.flightProfile = Object.hasOwn(JV.FLIGHT_PROFILES, profile) ? profile : 'standard';

    this.input = new JV.Input(this.canvas);
    this.audio = JV.Audio;
    JV.Assets.load();
    this.fx = new JV.FX();
    this.hud = new JV.HUD();
    this.world = new JV.World(this);
    this.hudCompact = JV.storage.get('orion.hud', 'compact') !== 'full';
    this.updateView({
      compact: this.hudCompact,
      muted: this.audio.muted,
      best: JV.pad(this.hud.best, 6)
    });
    this.upgradeChoices = [];
    this.upgradeContext = 'levelup';

    this.hangar = new JV.Hangar(this);
    this.applyResize();
    this.bind();
    this.updateCustomization();
    this.canvas.classList.add('ready');
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);

    if (window.PerformanceObserver) {
      try {
        var self = this;
        new PerformanceObserver(function (list) { self.longFrames += list.getEntries().length; })
          .observe({ type: 'long-animation-frame', buffered: false });
      } catch (e) { /* opcional */ }
    }
  }

  Game.prototype.applyResize = function () {
    var width = this.canvas.clientWidth || window.innerWidth;
    var height = this.canvas.clientHeight || window.innerHeight;
    var zoom = JV.coarsePointer ? (height >= width ? 0.78 : 0.84) : 1;
    var dpr = Math.min(window.devicePixelRatio || 1, JV.coarsePointer ? 1.5 : 2);
    if (this.canvas.width !== Math.round(width * dpr) || this.canvas.height !== Math.round(height * dpr) ||
        this.zoom !== zoom || width !== this.w || height !== this.h) {
      this.input.clear();
      this.w = width;
      this.h = height;
      this.zoom = zoom;
      this.dpr = dpr;
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
      this.ctx.imageSmoothingEnabled = true;
      this.world.resize(width / zoom, height / zoom);
    }
    this.input._refreshRect();
    this.resizePending = false;
  };

  Game.prototype.bind = function () {
    var self = this;

    window.addEventListener('resize', function () { self.resizePending = true; });
    window.addEventListener('orientationchange', function () { self.resizePending = true; });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { self.resizePending = true; });

    window.addEventListener('keydown', function (e) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      var code = e.code;
      if (self.state === 'hangar' || self.state === 'research') return;
      if (e.target && e.target.closest && e.target.closest('select, input, textarea')) return;
      if (self.state === 'upgrade') {
        var choose = /^(?:Digit|Numpad)([1-5])$/.exec(code);
        if (choose) { self.chooseUpgrade(Number(choose[1]) - 1); return; }
        if (code === 'Escape' || code === 'KeyP') { e.preventDefault(); return; }
      }
      if (code === 'KeyM') {
        self.toggleMute();
        return;
      }
      if (code === 'KeyH') {
        self.toggleHud();
        return;
      }
      if (code === 'KeyT') {
        if (self.state === 'playing' && self.world.player) self.world.player.toggleAutoAim();
        return;
      }
      if (code === 'Escape' || code === 'KeyP') {
        if (self.state === 'playing') self.pause();
        else if (self.state === 'paused') self.resume();
        return;
      }
      if (code === 'Enter' || code === 'NumpadEnter') {
        if (e.target && e.target.closest && e.target.closest('button, summary')) return;
        if (self.state === 'boot') { self.start(); }
        else if (self.state === 'paused') { self.resume(); }
        else if (self.state === 'gameover' && self.gameoverShown) { self.start(); }
      }
      if (code === 'KeyR' && self.state === 'gameover' && self.gameoverShown) {
        self.start();
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && self.state === 'playing') self.pause(true);
    });

    window.addEventListener('pagehide', function () {
      JV.storage.set('orion.best', self.hud.best);
    });

    this.canvas.addEventListener('pointerdown', function () { self.audio.resume(); }, { passive: true });
  };

  var maneuverKeys = { missile: 'KeyE', overdrive: 'KeyQ', dash: 'ShiftLeft', purge: 'KeyR' };

  Game.prototype.dispatch = function (action) {
    if (action === 'pause') {
      this.pause();
      return;
    }
    this.audio.sfx('ui');
    if (action === 'start' || action === 'restart') this.start();
    else if (action === 'resume') this.resume();
    else if (action === 'abort' || action === 'menu') this.toMenu();
    else if (this.state === 'playing' && Object.hasOwn(maneuverKeys, action)) this.input.pressed.add(maneuverKeys[action]);
  };

  Game.prototype.customize = function (field, value) {
    if (field === 'color' && Object.hasOwn(JV.SHIP_COLORS, value)) {
      this.shipPalette = value;
      this.shipColor = JV.SHIP_COLORS[value];
      JV.storage.set('orion.shipColor', value);
    } else if (field === 'profile' && Object.hasOwn(JV.FLIGHT_PROFILES, value)) {
      this.flightProfile = value;
      JV.storage.set('orion.flightProfile', value);
    } else if (field === 'trim' && ['titanium', 'ceramic', 'stealth'].includes(value)) {
      this.shipTrim = value;
      JV.storage.set('orion.shipTrim', value);
    }
    this.updateCustomization();
  };

  Game.prototype.updateCustomization = function () {
    this.updateView({ customization: {
      color: this.shipPalette,
      trim: this.shipTrim,
      profile: this.flightProfile,
      swatch: this.shipColor,
      description: JV.FLIGHT_PROFILES[this.flightProfile].desc
    } });
  };

  Game.prototype.toggleMute = function () {
    this.audio.ensure();
    this.audio.toggleMute();
    this.updateView({ muted: this.audio.muted });
    if (!this.audio.muted) this.audio.sfx('ui');
  };

  Game.prototype.toggleHud = function () {
    this.hudCompact = !this.hudCompact;
    JV.storage.set('orion.hud', this.hudCompact ? 'compact' : 'full');
    this.updateView({ compact: this.hudCompact });
    this.audio.ensure();
    this.audio.sfx('ui');
  };

  Game.prototype.showScreen = function (name, focus) {
    this.input.clear();
    this.updateView({ screen: name, inactive: true, focus: focus || null });
  };

  Game.prototype.hideScreens = function () {
    this.updateView({ screen: null, inactive: false, focus: '#stage' });
  };

  Game.prototype.upgradeCard = function (u) {
    var count = JV.upgradeLevel(this.world.player, u);
    var next = u.levelDesc && u.levelDesc[count];
    if (u.specialty) {
      next = count === 0 ? u.desc : 'Nv' + (count + 1) + ': efeito aprimorado e nova blindagem. ' + u.desc;
    } else if (!next && u.tag === 'DRONE') {
      var benefit = u.id === 'drone_shield' ? 'Regeneração de escudo e pulso mais fortes.' :
        u.id === 'drone_repair' ? 'Mais reparo de casco e nanites mais fortes.' :
        u.id === 'drone_collector' ? '+90 no raio de coleta.' : 'Mais dano e disparos mais rápidos.';
      next = 'Nv' + (count + 1) + ': nova blindagem. ' + benefit;
    }
    return {
      id: u.id, name: u.name, tag: u.tag, icon: u.icon, color: u.color,
      image: JV.Assets.equipmentPath(u),
      description: next || u.desc,
      stack: u.max === Infinity ? 'REABASTECIMENTO' : 'NÍVEL ' + count + ' / ' + u.max
    };
  };

  Game.prototype.showUpgrade = function (reason) {
    if (this.state !== 'playing' || !this.world.player) return;
    var choices = JV.pickUpgrades(this.world.player);
    if (!choices.length) return;

    this.upgradeChoices = choices;
    this.upgradeContext = reason || 'levelup';
    this.state = 'upgrade';
    document.body.dataset.state = 'upgrade';
    this.audio.duck(true);

    var leveling = this.upgradeContext === 'levelup';
    var pending = this.world.levelQueue;
    var pendingTxt = pending > 0 ? ' · +' + pending + (pending === 1 ? ' nível pendente' : ' níveis pendentes') : '';
    this.updateView({ upgrade: {
      title: leveling ? 'SUBA DE NÍVEL' : 'INSTALE UMA MELHORIA',
      lead: leveling
        ? 'Nível ' + this.world.level + pendingTxt + '. Escolha uma das cinco melhorias.'
        : 'Setor limpo. Escolha um módulo para a interceptor antes da próxima horda.',
      cards: choices.map(this.upgradeCard, this)
    } });
    this.showScreen('upgrade', '.upgrade-card');
    this.world.hud.announce('NÍVEL ' + this.world.level, 'ESCOLHA UM MÓDULO', 'good', 1.2);
  };

  Game.prototype.chooseUpgrade = function (index) {
    if (this.state !== 'upgrade') return;
    var u = this.upgradeChoices[index];
    if (!u) return;
    var p = this.world.player;
    if (!p) return;

    if (u.apply) u.apply(p);
    p.upgradeCounts[u.id] = (p.upgradeCounts[u.id] || 0) + 1;
    this.audio.ensure();
    this.audio.sfx('pickup');
    this.audio.duck(false);
    this.world.fx.texts.add(p.x, p.y - 52, u.name, u.color, 12);
    this.world.fx.particles.burst(p.x, p.y, 24, {
      color: u.color, speedMin: 40, speedMax: 220, lifeMin: 0.2, lifeMax: 0.6
    });
    this.world.log('Módulo instalado: ' + u.name + '.', 'good');

    this.hideScreens();
    this.state = 'playing';
    document.body.dataset.state = 'playing';
    this.last = 0;
    this.acc = 0;
    this.upgradeChoices = [];
    if (this.world.levelQueue > 0) {
      this.world.pendingUpgrade = 0.45;
    }
    this.world.hud.announce(u.name, u.tag + ' · INSTALADO', 'good', 1.2);
  };

  Game.prototype.start = function () {
    this.audio.resume();
    this.audio.setMuted(this.audio.muted);
    this.audio.ensure();
    this.audio.startMusic();
    this.audio.duck(false);

    this.hideScreens();
    document.body.dataset.state = 'playing';
    document.body.classList.remove('critical');
    this.state = 'playing';
    this.last = 0;
    this.acc = 0;
    this.gameoverShown = false;
    this.runStartBest = this.hud.best;
    this.upgradeChoices = [];
    this.world.reset();
    this.hud.announce('PROTOCOLO INICIADO', 'INTERCEPTOR EM OPERAÇÃO', '', 1.9);
    this.audio.sfx('alert');
    if (this.input) this.input.anyInput = true;
  };

  Game.prototype.pause = function (auto) {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    document.body.dataset.state = 'paused';
    this.updateView({ pause: this.missionStats() });
    this.showScreen('pause', '[data-action="resume"]');
    this.audio.duck(true);
    if (!auto) this.audio.sfx('ui');
  };

  Game.prototype.resume = function () {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    document.body.dataset.state = 'playing';
    this.hideScreens();
    this.audio.duck(false);
    this.audio.resume();
    this.last = 0;
    this.acc = 0;
    this.audio.sfx('ui');
  };

  Game.prototype.missionStats = function () {
    var w = this.world;
    var accuracy = w.stats.shots ? Math.min(100, Math.round(w.stats.hits / w.stats.shots * 100)) : 0;
    return {
      wave: JV.pad(w.wave, 2),
      score: JV.pad(Math.round(w.score), 6),
      kills: w.kills,
      acc: accuracy + '%'
    };
  };

  Game.prototype.gameOver = function () {
    if (this.state !== 'playing') return;
    this.state = 'gameover';
    document.body.dataset.state = 'gameover';
    this.hud.cockpit.update(this.world);
    this.updateView({ inactive: true });
    this.input.clear();
    this.gameoverAt = performance.now();
    this.gameoverShown = false;
    this.audio.stopMusic(0.5);

    var w = this.world;
    var score = Math.round(w.score);
    var record;
    if (score > this.hud.best || score > this.runStartBest) {
      this.hud.best = score;
      this.hud.updateBest();
      record = 'NOVO RECORDE PESSOAL · ' + JV.pad(score, 6);
    } else {
      record = 'RECORDE PESSOAL PRESERVADO · ' + JV.pad(this.hud.best, 6);
    }

    var rank, comment;
    if (score >= 14000) { rank = 'S'; comment = 'Impressionante. Vou registrar isso como anomalia positiva, Senhor.'; }
    else if (score >= 9000) { rank = 'A'; comment = 'Excelente desempenho. Quase parece que foi planejado.'; }
    else if (score >= 5500) { rank = 'B'; comment = 'Competente. O enxame discordaria, mas não está mais aqui para opinar.'; }
    else if (score >= 2500) { rank = 'C'; comment = 'O Senhor pode tentar novamente. Eu, naturalmente, não tenho escolha.'; }
    else { rank = 'D'; comment = 'Registrei a tentativa. Com o devido respeito, sugiro mais impulsos e menos colisões.'; }

    var earned = w.expedition.runCores;
    var lead = 'A missão rendeu ' + earned + (earned === 1 ? ' núcleo' : ' núcleos') +
      ' de pesquisa. Saldo total ' + this.research.cores + '.';
    this.updateView({ result: Object.assign(this.missionStats(), {
      time: JV.clock(w.time),
      dmg: JV.commas(Math.round(w.stats.damageTaken)),
      rank: rank,
      comment: comment,
      record: record,
      lead: lead
    }) });
    JV.storage.set('orion.best', this.hud.best);
  };

  Game.prototype.showGameOver = function () {
    if (this.gameoverShown) return;
    this.gameoverShown = true;
    this.showScreen('gameover', '[data-action="restart"]');
  };

  Game.prototype.toMenu = function () {
    this.state = 'boot';
    document.body.dataset.state = 'boot';
    document.body.classList.remove('critical');
    this.audio.stopMusic(0.4);
    this.world.reset();
    this.updateView({ best: JV.pad(this.hud.best, 6) });
    this.showScreen('boot', '#btn-start');
  };

  Game.prototype.loop = function (ts) {
    var raw = this.last ? (ts - this.last) / 1000 : 1 / 60;
    this.last = ts;
    var dt = Math.min(0.05, Math.max(0.0001, raw));
    this.fps = this.fps * 0.93 + (1 / Math.max(0.001, raw)) * 0.07;
    if (this.fps > 240) this.fps = 240;

    if (this.resizePending) this.applyResize();

    if (this.state === 'playing') {
      this.acc += dt;
      var steps = 0;
      while (this.state === 'playing' && this.acc >= STEP && steps < 4) {
        this.world.update(STEP);
        this.input.endFrame();
        this.acc -= STEP;
        steps++;
      }
      if (steps === 4) this.acc = 0;
    } else if (this.state === 'gameover') {
      this.fx.update(dt, this.world.player, 0);
      if (!this.gameoverShown && performance.now() - this.gameoverAt > 1250) this.showGameOver();
    } else if (this.state === 'upgrade') {
      this.fx.update(dt * 0.25, this.world.player, 0);
    }

    if (this.state !== 'boot') this.render(dt);
    requestAnimationFrame(this.loop);
  };

  Game.prototype.render = function (dt) {
    var ctx = this.ctx;
    var w = this.w, h = this.h;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    if (this.state === 'playing' || this.state === 'paused') this.fx.applyShake(ctx);
    this.world.draw(ctx, this.state === 'paused' ? 0.0001 : dt);
    ctx.restore();
    if (this.state !== 'research') this.hud.cockpit.drawGlass(ctx, w, h);
  };

  /* ---------------- boot ---------------- */

  JV.startGame = function (updateView) {
    if (window.__ORION__) return window.__ORION__;
    var game = new Game(updateView);
    window.__ORION__ = game;
    window.JARVIS = game;

    window.__JARVIS__ = {
      get state() { return game.state; },
      get wave() { return game.world.wave; },
      get score() { return Math.round(game.world.score); },
      get enemies() { return game.world.enemies.length; },
      get bullets() { return game.world.bullets.length; },
      get hull() { return game.world.player ? game.world.player.hull : 0; },
      get fps() { return Math.round(game.fps); },
      errors: function () { return window.__errors.slice(); },
      stats: function () {
        var p = game.world.player;
        return {
          state: game.state,
          wave: game.world.wave,
          waveState: game.world.waveState,
          score: Math.round(game.world.score),
          kills: game.world.kills,
          enemies: game.world.enemies.length,
          bullets: game.world.bullets.length,
          hull: p ? Math.round(p.hull) : 0,
          shield: p ? Math.round(p.shield) : 0,
          missiles: p ? p.missiles : 0,
          overdrive: p ? Math.round(p.overdrive) : 0,
          fps: Math.round(game.fps),
          errors: window.__errors.slice()
        };
      },
      start: function () { game.start(); return game.state; },
      pause: function () { game.pause(); return game.state; },
      resume: function () { game.resume(); return game.state; },
      menu: function () { game.toMenu(); return game.state; },
      spawn: function (type) {
        var p = game.world.player;
        var e = game.world.instantiateEnemy(type || 'drone', p.x + 120, p.y - 80);
        return e ? e.type : null;
      },
      damagePlayer: function (n) {
        if (game.world.player) game.world.player.damage(n, game.world.player.x + 10, game.world.player.y);
      },
      killAll: function () {
        for (var i = 0; i < game.world.enemies.length; i++) {
          if (!game.world.enemies[i].dead) game.world.enemies[i].damage(99999);
        }
      },
      skipWave: function () { game.world.completeWave(); },
      debug: function () {
        return {
          fps: Math.round(game.fps),
          longFrames: game.longFrames,
          dpr: game.dpr,
          size: [game.w, game.h],
          bounds: game.world.bounds,
          assets: JV.Assets.status(),
          wave: game.world.wave,
          waveState: game.world.waveState,
          queue: game.world.spawnQueue.length,
          portals: game.world.portals.length,
          enemies: game.world.enemies.length,
          boss: game.world.boss ? game.world.boss.hp : null,
          player: game.world.player ? {
            x: Math.round(game.world.player.x),
            y: Math.round(game.world.player.y),
            hull: Math.round(game.world.player.hull),
            shield: Math.round(game.world.player.shield)
          } : null,
          errors: window.__errors.slice()
        };
      }
    };
    return game;
  };
})();
