/* ÓRION — atmosfera, partículas, rastros e screen shake */
(function () {
  'use strict';

  var JV = window.JV;
  JV.C = {
    cyan: '#4fe3ff',
    cyanSoft: '#a8f4ff',
    amber: '#ffb454',
    magenta: '#ff4f7b',
    green: '#6dffb0',
    white: '#ddf7ff',
    violet: '#9a7bff'
  };

  /* ---------------- nebulosa de fundo ---------------- */

  function Nebula() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1100;
    this.canvas.height = 760;
    this.build();
    this.t = 0;
  }
  Nebula.prototype.build = function () {
    var c = this.canvas, ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'lighter';

    var blobs = [
      { x: 0.18, y: 0.30, r: 0.55, color: [16, 78, 96], a: 0.55 },
      { x: 0.78, y: 0.18, r: 0.42, color: [54, 34, 96], a: 0.45 },
      { x: 0.62, y: 0.78, r: 0.50, color: [74, 40, 18], a: 0.32 },
      { x: 0.40, y: 0.55, r: 0.36, color: [12, 46, 68], a: 0.5 },
      { x: 0.92, y: 0.62, r: 0.28, color: [30, 60, 80], a: 0.3 }
    ];

    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var x = b.x * c.width, y = b.y * c.height, r = b.r * c.width;
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(' + b.color[0] + ',' + b.color[1] + ',' + b.color[2] + ',' + b.a + ')');
      g.addColorStop(0.45, 'rgba(' + b.color[0] + ',' + b.color[1] + ',' + b.color[2] + ',' + (b.a * 0.35) + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // poeira fina
    for (var s = 0; s < 420; s++) {
      var sx = Math.random() * c.width;
      var sy = Math.random() * c.height;
      var sa = Math.random() * 0.06 + 0.01;
      ctx.fillStyle = 'rgba(180,235,255,' + sa + ')';
      ctx.fillRect(sx, sy, 1.2, 1.2);
    }
  };
  Nebula.prototype.draw = function (ctx, w, h, dt) {
    this.t += dt || 0;
    var scale = Math.max(w / this.canvas.width, h / this.canvas.height) * 1.08;
    var dw = this.canvas.width * scale;
    var dh = this.canvas.height * scale;
    var ox = (w - dw) * 0.5 + Math.sin(this.t * 0.05) * 14;
    var oy = (h - dh) * 0.5 + Math.cos(this.t * 0.04) * 10;
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.drawImage(this.canvas, ox, oy, dw, dh);
    ctx.restore();
  };

  /* ---------------- campo de estrelas ---------------- */

  function Starfield() {
    this.layers = [
      { n: 120, speed: 9, size: 0.9, alpha: 0.35, stars: [] },
      { n: 80, speed: 22, size: 1.3, alpha: 0.55, stars: [] },
      { n: 44, speed: 44, size: 1.9, alpha: 0.85, stars: [] }
    ];
    this.build();
    this.t = 0;
  }
  Starfield.prototype.build = function () {
    for (var l = 0; l < this.layers.length; l++) {
      var layer = this.layers[l];
      layer.stars.length = 0;
      for (var i = 0; i < layer.n; i++) {
        layer.stars.push({
          x: Math.random(),
          y: Math.random(),
          tw: Math.random() * Math.PI * 2,
          hue: Math.random() < 0.08 ? 'amber' : (Math.random() < 0.18 ? 'cyan' : 'white')
        });
      }
    }
  };
  Starfield.prototype.update = function (dt, player, boost) {
    this.t += dt;
    var drift = 1 + (boost || 0) * 2.4;
    for (var l = 0; l < this.layers.length; l++) {
      var layer = this.layers[l];
      var py = (player && player.vy ? player.vy : 0) * 0.000016 * (l + 1);
      var px = (player && player.vx ? player.vx : 0) * 0.000010 * (l + 1);
      for (var i = 0; i < layer.stars.length; i++) {
        var s = layer.stars[i];
        s.y += (layer.speed * 0.0016 * drift) * dt + py * dt * 14;
        s.x += px * dt * 14;
        s.tw += dt * (1.4 + l);
        if (s.y > 1.02) { s.y -= 1.04; s.x = Math.random(); }
        if (s.y < -0.02) { s.y += 1.04; }
        if (s.x > 1.02) s.x -= 1.04;
        if (s.x < -0.02) s.x += 1.04;
      }
    }
  };
  Starfield.prototype.draw = function (ctx, w, h, boost) {
    for (var l = 0; l < this.layers.length; l++) {
      var layer = this.layers[l];
      for (var i = 0; i < layer.stars.length; i++) {
        var s = layer.stars[i];
        var a = layer.alpha * (0.72 + Math.sin(s.tw) * 0.28);
        var x = s.x * w, y = s.y * h;
        var color = s.hue === 'amber' ? '255,180,84' : (s.hue === 'cyan' ? '120,225,255' : '220,245,255');
        var stretch = 1 + (boost || 0) * (4 + l * 5);
        ctx.fillStyle = 'rgba(' + color + ',' + a.toFixed(3) + ')';
        if (stretch > 1.6) ctx.fillRect(x, y, layer.size * 0.8, layer.size * stretch);
        else ctx.fillRect(x, y, layer.size, layer.size);
      }
    }
  };

  /* ---------------- partículas ---------------- */

  function Particles(max) {
    this.max = max || 1400;
    this.items = [];
    this.pool = new JV.Pool(
      function () { return {}; },
      function (p) { p.dead = true; },
      220
    );
  }
  Particles.prototype.spawn = function (o) {
    if (this.items.length >= this.max) return null;
    var p = this.pool.obtain();
    p.x = o.x; p.y = o.y;
    p.vx = o.vx || 0; p.vy = o.vy || 0;
    p.life = o.life || 0.6;
    p.max = p.life;
    p.size = o.size || 2;
    p.color = o.color || JV.C.cyan;
    p.type = o.type || 'dot';
    p.drag = o.drag === undefined ? 2.6 : o.drag;
    p.glow = o.glow === undefined ? true : o.glow;
    p.rot = o.rot || 0;
    p.spin = o.spin || 0;
    p.dead = false;
    p.gravity = o.gravity || 0;
    this.items.push(p);
    return p;
  };
  Particles.prototype.burst = function (x, y, count, o) {
    o = o || {};
    var spread = o.spread === undefined ? Math.PI * 2 : o.spread;
    var base = o.angle || 0;
    for (var i = 0; i < count; i++) {
      var a = base + (spread === Math.PI * 2 ? Math.random() * Math.PI * 2 : (Math.random() - 0.5) * spread);
      var sp = JV.rand(o.speedMin || 40, o.speedMax || 260);
      this.spawn({
        x: x + JV.rand(-4, 4) * (o.jitter || 1),
        y: y + JV.rand(-4, 4) * (o.jitter || 1),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: JV.rand(o.lifeMin || 0.25, o.lifeMax || 0.8),
        size: JV.rand(o.sizeMin || 1, o.sizeMax || 2.6),
        color: o.color || JV.C.cyan,
        type: o.type || 'spark',
        drag: o.drag,
        glow: o.glow
      });
    }
  };
  Particles.prototype.update = function (dt) {
    var items = this.items;
    for (var i = items.length - 1; i >= 0; i--) {
      var p = items[i];
      p.life -= dt;
      if (p.life <= 0) {
        items[i] = items[items.length - 1];
        items.pop();
        this.pool.release(p);
        continue;
      }
      var d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
  };
  Particles.prototype.draw = function (ctx) {
    var items = this.items;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < items.length; i++) {
      var p = items[i];
      var k = p.life / p.max;
      var alpha = k < 0.15 ? k / 0.15 : 1;
      if (p.type === 'spark') {
        var len = 0.018 + p.size * 0.004;
        ctx.strokeStyle = JV.hexToRgba(p.color, 0.75 * alpha);
        ctx.lineWidth = Math.max(0.6, p.size * k);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * len, p.y - p.vy * len);
        ctx.stroke();
      } else if (p.type === 'smoke') {
        ctx.fillStyle = JV.hexToRgba(p.color, 0.10 * alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 + (1 - k) * 2.2), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = JV.hexToRgba(p.color, 0.8 * alpha);
        ctx.fillRect(-p.size * 0.5, -p.size * 0.18, p.size, p.size * 0.36);
        ctx.restore();
      } else {
        var gl = p.size * (0.9 + k * 0.9);
        ctx.fillStyle = JV.hexToRgba(p.color, 0.85 * alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.4, gl), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  /* ---------------- ondas de choque ---------------- */

  function Shockwaves() {
    this.items = [];
  }
  Shockwaves.prototype.add = function (x, y, maxR, color, life, width) {
    this.items.push({
      x: x, y: y, r: 0, maxR: maxR || 80, life: life || 0.5, max: life || 0.5,
      color: color || JV.C.cyan, width: width || 2
    });
  };
  Shockwaves.prototype.update = function (dt) {
    for (var i = this.items.length - 1; i >= 0; i--) {
      var s = this.items[i];
      s.life -= dt;
      var k = 1 - s.life / s.max;
      s.r = s.maxR * (1 - Math.pow(1 - k, 2.2));
      if (s.life <= 0) this.items.splice(i, 1);
    }
  };
  Shockwaves.prototype.draw = function (ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.items.length; i++) {
      var s = this.items[i];
      var k = Math.max(0, s.life / s.max);
      ctx.strokeStyle = JV.hexToRgba(s.color, 0.55 * k);
      ctx.lineWidth = s.width * k + 0.4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  /* ---------------- textos flutuantes ---------------- */

  function FloatingTexts() {
    this.items = [];
  }
  FloatingTexts.prototype.add = function (x, y, text, color, size) {
    this.items.push({ x: x, y: y, text: text, color: color || JV.C.cyan, life: 1.0, max: 1.0, size: size || 12, vy: -34 });
  };
  FloatingTexts.prototype.update = function (dt) {
    for (var i = this.items.length - 1; i >= 0; i--) {
      var t = this.items[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2 * dt);
      if (t.life <= 0) this.items.splice(i, 1);
    }
  };
  FloatingTexts.prototype.draw = function (ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    for (var i = 0; i < this.items.length; i++) {
      var t = this.items[i];
      var k = Math.max(0, t.life / t.max);
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.fillStyle = t.color;
      ctx.font = '600 ' + t.size + 'px Bahnschrift, "Segoe UI", sans-serif';
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  };

  /* ---------------- destroços de fundo ---------------- */

  function DebrisField() {
    this.items = [];
    for (var i = 0; i < 16; i++) {
      var size = JV.rand(14, 58);
      var pts = [];
      var n = JV.randInt(5, 8);
      for (var k = 0; k < n; k++) {
        pts.push({
          a: (k / n) * Math.PI * 2 + JV.rand(-0.18, 0.18),
          r: JV.rand(0.55, 1)
        });
      }
      this.items.push({
        x: Math.random(), y: Math.random(),
        size: size, rot: JV.rand(0, Math.PI * 2),
        spin: JV.rand(-0.08, 0.08),
        vx: JV.rand(-0.0025, 0.0025), vy: JV.rand(0.002, 0.008),
        alpha: JV.rand(0.16, 0.36), pts: pts,
        rim: Math.random() < 0.35
      });
    }
  }
  DebrisField.prototype.update = function (dt) {
    for (var i = 0; i < this.items.length; i++) {
      var d = this.items[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.spin * dt;
      if (d.y > 1.06) { d.y = -0.06; d.x = Math.random(); }
      if (d.x < -0.06) d.x = 1.06;
      if (d.x > 1.06) d.x = -0.06;
    }
  };
  DebrisField.prototype.draw = function (ctx, w, h) {
    var scale = Math.max(0.55, Math.min(w, h) / 900);
    for (var i = 0; i < this.items.length; i++) {
      var d = this.items[i];
      var x = d.x * w;
      var y = d.y * h;
      var base = d.size * scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(d.rot);
      ctx.beginPath();
      for (var k = 0; k < d.pts.length; k++) {
        var p = d.pts[k];
        var px = Math.cos(p.a) * p.r * base;
        var py = Math.sin(p.a) * p.r * base;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(5,14,19,' + d.alpha.toFixed(3) + ')';
      ctx.fill();
      ctx.strokeStyle = d.rim ? 'rgba(79,227,255,0.11)' : 'rgba(120,160,175,0.09)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-base * 0.3, -base * 0.12);
      ctx.lineTo(base * 0.18, -base * 0.34);
      ctx.strokeStyle = 'rgba(168,225,240,0.05)';
      ctx.stroke();
      ctx.restore();
    }
  };

  /* ---------------- combinação de efeitos ---------------- */

  function FX() {
    this.nebula = new Nebula();
    this.stars = new Starfield();
    this.debris = new DebrisField();
    this.particles = new Particles(1500);
    this.shocks = new Shockwaves();
    this.texts = new FloatingTexts();
    this.shake = 0;
    this.shakeMax = 16;
    this.flash = 0;
    this.flashColor = '79,227,255';
    this.flashes = [];
    this._dust = 0;
  }

  FX.prototype.update = function (dt, player, boost, w, h) {
    this.stars.update(dt, player, boost);
    this.debris.update(dt);
    this.particles.update(dt);
    this.shocks.update(dt);
    this.texts.update(dt);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.flash = Math.max(0, this.flash - dt * 3.2);

    for (var f = this.flashes.length - 1; f >= 0; f--) {
      var fl = this.flashes[f];
      fl.life -= dt;
      if (fl.life <= 0) this.flashes.splice(f, 1);
    }

    if (w && h) {
      this._dust -= dt;
      if (this._dust <= 0) {
        this._dust = 0.22;
        this.particles.spawn({
          x: Math.random() * w, y: Math.random() * h,
          vx: JV.rand(-10, 10), vy: JV.rand(14, 36),
          life: JV.rand(3, 6), size: JV.rand(0.7, 1.5),
          color: Math.random() < 0.18 ? '#ffb454' : '#7fd8ee',
          type: 'dot', drag: 0.1
        });
      }
    }
  };

  FX.prototype.addShake = function (amount) {
    var factor = JV.reducedMotion ? 0.25 : 1;
    this.shake = Math.min(1, this.shake + amount * factor);
  };

  FX.prototype.addFlash = function (amount, rgb) {
    this.flash = Math.min(0.55, this.flash + amount);
    if (rgb) this.flashColor = rgb;
  };

  FX.prototype.explosion = function (x, y, color, scale) {
    scale = scale || 1;
    if (JV.reducedMotion) scale *= 0.5;
    this.particles.burst(x, y, Math.round(18 * scale), {
      color: color, speedMin: 50, speedMax: 300 * scale, lifeMin: 0.25, lifeMax: 0.85, sizeMin: 1, sizeMax: 3
    });
    this.particles.burst(x, y, Math.round(8 * scale), {
      color: '#ffffff', speedMin: 90, speedMax: 420 * scale, lifeMin: 0.12, lifeMax: 0.35, sizeMin: 1, sizeMax: 2.2
    });
    for (var i = 0; i < Math.round(5 * scale); i++) {
      var a = Math.random() * Math.PI * 2;
      this.particles.spawn({
        x: x, y: y, vx: Math.cos(a) * JV.rand(20, 110), vy: Math.sin(a) * JV.rand(20, 110),
        life: JV.rand(0.5, 1.2), size: JV.rand(6, 14), color: '#3a6b7a', type: 'smoke', drag: 1.2
      });
    }
    this.shocks.add(x, y, 44 * scale, color, 0.46, 2);
    this.addShake(0.16 * scale);

    if (JV.Assets && JV.Assets.get('fx-explosion-flash')) {
      this.flashes.push({ x: x, y: y, life: 0.3, max: 0.3, scale: scale });
    }
  };

  FX.prototype.bigExplosion = function (x, y, color, scale) {
    scale = scale || 2.2;
    this.explosion(x, y, color, scale);
    this.shocks.add(x, y, 180 * scale, color, 0.9, 3);
    this.shocks.add(x, y, 120 * scale, '#ffffff', 0.55, 1.4);
    this.addFlash(0.22, '255,120,150');
    this.particles.burst(x, y, Math.round(30 * scale), {
      color: '#ffd9a0', speedMin: 60, speedMax: 520, lifeMin: 0.4, lifeMax: 1.3, sizeMin: 1.2, sizeMax: 3.4
    });
  };

  FX.prototype.drawBackground = function (ctx, w, h, dt) {
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#040b12');
    g.addColorStop(0.45, '#030810');
    g.addColorStop(1, '#020509');
    ctx.fillStyle = g;
    ctx.fillRect(-40, -40, w + 80, h + 80);
    this.nebula.draw(ctx, w, h, dt);
  };

  FX.prototype.applyShake = function (ctx) {
    if (this.shake <= 0.001) return false;
    var amp = this.shake * this.shake * this.shakeMax;
    var ox = JV.rand(-amp, amp);
    var oy = JV.rand(-amp, amp);
    ctx.translate(ox, oy);
    return true;
  };

  FX.prototype.drawFlashes = function (ctx) {
    var img = JV.Assets.get('fx-explosion-flash');
    if (!img || !this.flashes.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.flashes.length; i++) {
      var f = this.flashes[i];
      var k = Math.max(0, f.life / f.max);
      var size = 120 * f.scale * (0.75 + (1 - k) * 0.55);
      ctx.globalAlpha = k * 0.9;
      ctx.drawImage(img, f.x - size / 2, f.y - size / 2, size, size);
    }
    ctx.restore();
  };

  FX.prototype.drawFlash = function (ctx, w, h) {
    if (this.flash <= 0.001) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(' + this.flashColor + ',' + (this.flash * 0.35).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  };

  JV.Nebula = Nebula;
  JV.Starfield = Starfield;
  JV.Particles = Particles;
  JV.Shockwaves = Shockwaves;
  JV.FloatingTexts = FloatingTexts;
  JV.FX = FX;
})();
