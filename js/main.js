/* ÓRION — bootstrap, estados, loop e debug */
(function () {
  'use strict';

  var JV = window.JV;
  var STEP = 1 / 60;

  function Game() {
    this.canvas = document.getElementById('stage');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    this.applyHudMode();
    this.upgradeChoices = [];
    this.upgradeContext = 'levelup';

    this.screens = {
      boot: document.getElementById('screen-boot'),
      pause: document.getElementById('screen-pause'),
      gameover: document.getElementById('screen-gameover'),
      upgrade: document.getElementById('screen-upgrade'),
      hangar: document.getElementById('screen-hangar')
    };

    this.hangar = new JV.Hangar(this);
    this.applyResize();
    this.bind();
    this.bindCustomization();
    if (JV.coarsePointer) {
      var tc = document.getElementById('touch-controls');
      if (tc) tc.hidden = false;
    }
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
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = this.w + 'px';
    this.canvas.style.height = this.h + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.world.resize(this.w, this.h);
    this.input._refreshRect();
    this.resizePending = false;
  };

  Game.prototype.bind = function () {
    var self = this;

    window.addEventListener('resize', function () { self.resizePending = true; });
    window.addEventListener('orientationchange', function () { self.resizePending = true; });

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

    function bindControl(button, run) {
      var secondaryPointer = null;
      button.addEventListener('click', function (event) {
        if (event.pointerId === secondaryPointer) { secondaryPointer = null; return; }
        run();
      });
      if (!button.closest('.combat-dock')) return;

      // Um segundo dedo não gera click enquanto o primeiro arrasta no campo.
      button.addEventListener('pointerdown', function () { secondaryPointer = null; });
      button.addEventListener('pointerup', function (event) {
        if (event.pointerType !== 'touch' || event.isPrimary || button.disabled) return;
        var hit = document.elementFromPoint(event.clientX, event.clientY);
        if (hit && button.contains(hit)) {
          secondaryPointer = event.pointerId;
          run();
        }
      });
    }

    document.querySelectorAll('[data-action]').forEach(function (btn) {
      bindControl(btn, function () {
        var action = btn.getAttribute('data-action');
        self.audio.sfx('ui');
        if (action === 'start' || action === 'restart') self.start();
        else if (action === 'resume') self.resume();
        else if (action === 'pause') self.pause();
        else if (action === 'abort' || action === 'menu') self.toMenu();
        else if (action === 'missile') self.input.pressed.add('KeyE');
        else if (action === 'overdrive') self.input.pressed.add('KeyQ');
        else if (action === 'dash') self.input.pressed.add('ShiftLeft');
        else if (action === 'purge') self.input.pressed.add('KeyR');
      });
    });

    var muteBtn = document.getElementById('btn-mute');
    if (muteBtn) {
      muteBtn.addEventListener('click', function (e) { e.stopPropagation(); self.toggleMute(); });
    }
    var pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (self.state === 'playing') self.pause();
        else if (self.state === 'paused') self.resume();
      });
    }
    var hudBtn = document.getElementById('btn-hud');
    if (hudBtn) {
      hudBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        self.toggleHud();
      });
    }
    if (this.canvas) {
      this.canvas.addEventListener('pointerdown', function () { self.audio.resume(); }, { passive: true });
    }
    this.updateMuteLabel();
  };

  Game.prototype.bindCustomization = function () {
    var self = this;
    var palette = document.getElementById('ship-color');
    var profile = document.getElementById('flight-profile');
    var trim = document.getElementById('ship-trim');
    trim.value = this.shipTrim;
    trim.addEventListener('change', function () {
      self.shipTrim = trim.value;
      JV.storage.set('orion.shipTrim', trim.value);
    });
    var swatch = document.getElementById('ship-swatch');
    var description = document.getElementById('profile-description');
    palette.value = this.shipPalette;
    profile.value = this.flightProfile;

    function update() {
      self.shipPalette = palette.value;
      self.shipColor = JV.SHIP_COLORS[palette.value];
      self.flightProfile = profile.value;
      swatch.style.setProperty('--ship-swatch', self.shipColor);
      description.textContent = JV.FLIGHT_PROFILES[profile.value].desc;
    }
    palette.addEventListener('change', function () { update(); JV.storage.set('orion.shipColor', palette.value); });
    profile.addEventListener('change', function () { update(); JV.storage.set('orion.flightProfile', profile.value); });
    update();
  };

  Game.prototype.updateMuteLabel = function () {
    var muteBtn = document.getElementById('btn-mute');
    if (!muteBtn) return;
    muteBtn.textContent = this.audio.muted ? 'SOM OFF' : 'SOM ON';
    muteBtn.setAttribute('aria-pressed', this.audio.muted ? 'true' : 'false');
  };

  Game.prototype.toggleMute = function () {
    this.audio.ensure();
    this.audio.toggleMute();
    this.updateMuteLabel();
    if (!this.audio.muted) this.audio.sfx('ui');
  };

  Game.prototype.applyHudMode = function () {
    if (!this.hud || !this.hud.el.root) return;
    this.hud.el.root.classList.toggle('compact', !!this.hudCompact);
    var btn = document.getElementById('btn-hud');
    if (btn) {
      btn.textContent = this.hudCompact ? 'HUD MIN' : 'HUD MAX';
      btn.setAttribute('aria-pressed', this.hudCompact ? 'true' : 'false');
      btn.setAttribute('aria-label', this.hudCompact ? 'HUD compacto ativo; expandir HUD' : 'HUD completo ativo; compactar HUD');
    }
  };

  Game.prototype.toggleHud = function () {
    this.hudCompact = !this.hudCompact;
    JV.storage.set('orion.hud', this.hudCompact ? 'compact' : 'full');
    this.applyHudMode();
    this.audio.ensure();
    this.audio.sfx('ui');
  };

  Game.prototype.showScreen = function (name) {
    this.input.clear();
    this.hud.el.root.inert = true;
    for (var key in this.screens) {
      if (this.screens[key]) this.screens[key].hidden = key !== name;
    }
  };

  Game.prototype.hideScreens = function () {
    this.hud.el.root.inert = false;
    for (var key in this.screens) {
      if (this.screens[key]) this.screens[key].hidden = true;
    }
  };

  Game.prototype.makeUpgradeCard = function (u, index) {
    var self = this;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'upgrade-card';
    btn.style.setProperty('--accent', u.color);
    btn.setAttribute('data-index', String(index));
    btn.setAttribute('aria-keyshortcuts', String(index + 1));

    var tag = document.createElement('span');
    tag.className = 'uc-tag';
    tag.textContent = u.tag;
    var icon = document.createElement('span');
    icon.className = 'uc-icon';
    icon.setAttribute('aria-hidden', 'true');
    var illustration = document.createElement('img');
    illustration.width = illustration.height = 44;
    illustration.alt = '';
    illustration.decoding = 'async';
    illustration.onerror = function () { icon.textContent = u.icon; };
    illustration.src = JV.Assets.equipmentPath(u);
    icon.appendChild(illustration);
    var name = document.createElement('span');
    name.className = 'uc-name';
    name.textContent = u.name;
    var desc = document.createElement('span');
    desc.className = 'uc-desc';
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
    desc.textContent = next || u.desc;
    var stack = document.createElement('span');
    stack.className = 'uc-stack';
    stack.textContent = u.max === Infinity ? 'REABASTECIMENTO' : 'NÍVEL ' + count + ' / ' + u.max;
    var key = document.createElement('span');
    key.className = 'uc-key';
    key.setAttribute('aria-hidden', 'true');
    key.textContent = String(index + 1);

    btn.appendChild(tag);
    btn.appendChild(icon);
    btn.appendChild(name);
    btn.appendChild(desc);
    btn.appendChild(stack);
    btn.appendChild(key);
    btn.addEventListener('click', function () { self.chooseUpgrade(index); });
    return btn;
  };

  Game.prototype.showUpgrade = function (reason) {
    if (this.state !== 'playing' || !this.world.player) return;
    var host = document.getElementById('upgrade-cards');
    if (!host) return;

    var choices = JV.pickUpgrades(this.world.player);
    if (!choices.length) return;

    this.upgradeChoices = choices;
    this.upgradeContext = reason || 'levelup';
    this.state = 'upgrade';
    document.body.dataset.state = 'upgrade';
    this.audio.duck(true);

    var title = document.getElementById('upgrade-title');
    var lead = document.getElementById('upgrade-lead');
    if (title) title.textContent = this.upgradeContext === 'levelup' ? 'SUBA DE NÍVEL' : 'INSTALE UMA MELHORIA';
    if (lead) {
      var pendingTxt = this.world.levelQueue > 0 ? ' · +' + this.world.levelQueue + (this.world.levelQueue === 1 ? ' nível pendente' : ' níveis pendentes') : '';
      lead.textContent = this.upgradeContext === 'levelup'
        ? 'Nível ' + this.world.level + pendingTxt + '. Escolha uma das cinco melhorias.'
        : 'Setor limpo. Escolha um módulo para a interceptor antes da próxima horda.';
    }

    host.textContent = '';
    var groups = [
      { id: 'owned', title: 'Melhorar itens instalados', choices: choices.slice(0, 3), offset: 0 },
      { id: 'new', title: 'Instalar itens novos', choices: choices.slice(3), offset: 3 }
    ];
    groups.forEach(function (group) {
      var section = document.createElement('section');
      section.className = 'upgrade-group';
      section.dataset.kind = group.id;
      var heading = document.createElement('h3');
      heading.id = 'upgrade-group-' + group.id;
      heading.textContent = group.title;
      var cards = document.createElement('div');
      cards.className = 'upgrade-group-cards';
      cards.setAttribute('role', 'group');
      cards.setAttribute('aria-labelledby', heading.id);
      group.choices.forEach(function (choice, index) {
        cards.appendChild(this.makeUpgradeCard(choice, group.offset + index));
      }, this);
      section.append(heading, cards);
      host.appendChild(section);
    }, this);
    this.showScreen('upgrade');
    var first = host.querySelector('.upgrade-card');
    if (first) {
      try { first.focus({ preventScroll: true }); } catch (e) { try { first.focus(); } catch (err) {} }
    }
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
    this.canvas.focus({ preventScroll: true });
  };

  Game.prototype.focusAction = function (action) {
    var el = document.querySelector('[data-action="' + action + '"]');
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (err) {} }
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
    this.canvas.focus({ preventScroll: true });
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
    this.showScreen('pause');
    this.audio.duck(true);
    this.fillPauseStats();
    this.focusAction('resume');
    if (!auto) this.audio.sfx('ui');
  };

  Game.prototype.resume = function () {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    document.body.dataset.state = 'playing';
    this.hideScreens();
    this.canvas.focus({ preventScroll: true });
    this.audio.duck(false);
    this.audio.resume();
    this.last = 0;
    this.acc = 0;
    this.audio.sfx('ui');
  };

  Game.prototype.fillPauseStats = function () {
    var w = this.world;
    var id = function (x) { return document.getElementById(x); };
    id('pause-wave').textContent = JV.pad(w.wave, 2);
    id('pause-score').textContent = JV.pad(Math.round(w.score), 6);
    id('pause-kills').textContent = w.kills;
    id('pause-acc').textContent = (w.stats.shots ? Math.min(100, Math.round((w.stats.hits / w.stats.shots) * 100)) : 0) + '%';
  };

  Game.prototype.gameOver = function () {
    if (this.state !== 'playing') return;
    this.state = 'gameover';
    document.body.dataset.state = 'gameover';
    this.hud.cockpit.update(this.world);
    this.hud.el.root.inert = true;
    this.input.clear();
    this.gameoverAt = performance.now();
    this.gameoverShown = false;
    this.audio.stopMusic(0.5);

    var w = this.world;
    var p = w.player;
    var id = function (x) { return document.getElementById(x); };
    var acc = w.stats.shots ? Math.min(100, Math.round((w.stats.hits / w.stats.shots) * 100)) : 0;
    var score = Math.round(w.score);

    if (score > this.hud.best || score > this.runStartBest) {
      this.hud.best = score;
      JV.storage.set('orion.best', score);
      this.hud.updateBest();
      id('go-record').textContent = 'NOVO RECORDE PESSOAL · ' + JV.pad(score, 6);
    } else {
      id('go-record').textContent = 'RECORDE PESSOAL PRESERVADO · ' + JV.pad(this.hud.best, 6);
    }

    var rank, comment;
    if (score >= 14000) { rank = 'S'; comment = 'Impressionante. Vou registrar isso como anomalia positiva, Senhor.'; }
    else if (score >= 9000) { rank = 'A'; comment = 'Excelente desempenho. Quase parece que foi planejado.'; }
    else if (score >= 5500) { rank = 'B'; comment = 'Competente. O enxame discordaria, mas não está mais aqui para opinar.'; }
    else if (score >= 2500) { rank = 'C'; comment = 'O Senhor pode tentar novamente. Eu, naturalmente, não tenho escolha.'; }
    else { rank = 'D'; comment = 'Registrei a tentativa. Com o devido respeito, sugiro mais impulsos e menos colisões.'; }

    id('go-wave').textContent = JV.pad(w.wave, 2);
    id('go-score').textContent = JV.pad(score, 6);
    id('go-kills').textContent = w.kills;
    id('go-acc').textContent = acc + '%';
    id('go-time').textContent = JV.clock(w.time);
    id('go-dmg').textContent = JV.commas(Math.round(w.stats.damageTaken));
    id('go-rank').textContent = rank;
    id('go-comment').textContent = comment;
    var earned = w.expedition.runCores;
    id('go-lead').textContent = 'A missão rendeu ' + earned + (earned === 1 ? ' núcleo' : ' núcleos') + ' de pesquisa. Saldo total ' + this.research.cores + '.';
    JV.storage.set('orion.best', this.hud.best);

    if (p) void p;
  };

  Game.prototype.showGameOver = function () {
    if (this.gameoverShown) return;
    this.gameoverShown = true;
    this.showScreen('gameover');
    this.focusAction('restart');
  };

  Game.prototype.toMenu = function () {
    this.hideScreens();
    this.state = 'boot';
    document.body.dataset.state = 'boot';
    document.body.classList.remove('critical');
    this.audio.stopMusic(0.4);
    this.world.reset();
    this.showScreen('boot');
    this.focusAction('start');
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
    if (this.state === 'playing' || this.state === 'paused') this.fx.applyShake(ctx);
    this.world.draw(ctx, this.state === 'paused' ? 0.0001 : dt);
    ctx.restore();
    if (this.state !== 'research') this.hud.cockpit.drawGlass(ctx, w, h);
  };

  /* ---------------- boot ---------------- */

  var game = new Game();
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
})();
