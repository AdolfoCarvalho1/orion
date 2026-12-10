/* ÓRION — utilidades, matemática, input e persistência */
(function () {
  'use strict';

  var JV = (window.JV = window.JV || {});
  var TAU = Math.PI * 2;
  JV.TAU = TAU;

  JV.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  JV.lerp = function (a, b, t) { return a + (b - a) * t; };
  JV.damp = function (a, b, lambda, dt) { return JV.lerp(a, b, 1 - Math.exp(-lambda * dt)); };
  JV.rand = function (min, max) { return min + Math.random() * (max - min); };
  JV.randInt = function (min, max) { return Math.floor(min + Math.random() * (max - min + 1)); };
  JV.pick = function (arr) { return arr[(Math.random() * arr.length) | 0]; };
  JV.chance = function (p) { return Math.random() < p; };
  JV.dist2 = function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
  JV.dist = function (ax, ay, bx, by) { return Math.sqrt(JV.dist2(ax, ay, bx, by)); };
  JV.angleTo = function (ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); };
  JV.wrapAngle = function (a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  };
  JV.angleDamp = function (a, b, lambda, dt) {
    return a + JV.wrapAngle(b - a) * (1 - Math.exp(-lambda * dt));
  };
  JV.pad = function (n, len) {
    var s = String(Math.max(0, Math.floor(n)));
    while (s.length < len) s = '0' + s;
    return s;
  };
  JV.clock = function (seconds) {
    seconds = Math.max(0, Math.floor(seconds));
    var m = Math.floor(seconds / 60), s = seconds % 60;
    return (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
  };
  JV.commas = function (n) {
    return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };
  JV.signed = function (n) { return n >= 0 ? '+' + n : String(n); };

  JV.storage = {
    get: function (key, fallback) {
      try {
        var v = window.localStorage.getItem(key);
        return v === null ? fallback : v;
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, String(value)); return true; }
      catch (e) { return false; }
    }
  };

  JV.motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  JV.reducedMotion = !!(JV.motionQuery && JV.motionQuery.matches);
  if (JV.motionQuery && JV.motionQuery.addEventListener) {
    JV.motionQuery.addEventListener('change', function (e) { JV.reducedMotion = e.matches; });
  }
  JV.coarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  /* ---------------- Pool reutilizável ---------------- */
  JV.Pool = function (factory, reset, initial) {
    this.factory = factory;
    this.reset = reset;
    this.free = [];
    for (var i = 0; i < (initial || 0); i++) this.free.push(factory());
  };
  JV.Pool.prototype.obtain = function () {
    return this.free.length ? this.free.pop() : this.factory();
  };
  JV.Pool.prototype.release = function (obj) {
    if (this.reset) this.reset(obj);
    if (this.free.length < 600) this.free.push(obj);
  };

  /* ---------------- Input ---------------- */
  JV.Input = function (canvas) {
    var self = this;
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.pointer = {
      x: window.innerWidth * 0.5,
      y: window.innerHeight * 0.5,
      down: false,
      rightDown: false,
      justDown: false,
      active: false,
      type: 'mouse',
      lastMove: -1,
      originX: 0,
      originY: 0
    };
    this.anyInput = false;
    this.stick = document.getElementById('flight-stick');
    this.touchRadius = 52;

    var touchId = null;
    var rect = canvas.getBoundingClientRect();

    this._refreshRect = function () { rect = canvas.getBoundingClientRect(); };

    this._keydown = function (e) {
      if (document.body.dataset.state !== 'playing' || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      var code = e.code;
      var target = e.target;
      if (target && target.closest) {
        if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
        if (code === 'Space' && target.closest('button, summary')) return;
      }
      if (!self.keys.has(code)) self.pressed.add(code);
      self.keys.add(code);
      self.anyInput = true;
      if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
    };
    this._keyup = function (e) {
      self.keys.delete(e.code);
    };
    this.clear = function () {
      touchId = null;
      self.keys.clear();
      self.endFrame();
      self.pointer.down = false;
      self.pointer.rightDown = false;
      self.showStick(false);
    };
    this._pointermove = function (e) {
      if (e.pointerType === 'touch' && e.pointerId !== touchId) return;
      if (touchId !== null && e.pointerId !== touchId) return;
      self.pointer.x = e.clientX - rect.left;
      self.pointer.y = e.clientY - rect.top;
      self.pointer.type = e.pointerType || 'mouse';
      self.pointer.active = true;
      self.pointer.lastMove = performance.now();
      self.anyInput = true;
      if (e.pointerType === 'touch') {
        var dx = self.pointer.x - self.pointer.originX;
        var dy = self.pointer.y - self.pointer.originY;
        var distance = Math.hypot(dx, dy);
        var radius = self.touchRadius;
        if (distance > radius) {
          self.pointer.originX = self.pointer.x - dx * radius / distance;
          self.pointer.originY = self.pointer.y - dy * radius / distance;
        }
        self.showStick(true);
      }
    };
    this._pointerdown = function (e) {
      if (document.body.dataset.state !== 'playing') return;
      if (touchId !== null && e.pointerId !== touchId) return;
      if (e.pointerType === 'touch') touchId = e.pointerId;
      self.pointer.x = e.clientX - rect.left;
      self.pointer.y = e.clientY - rect.top;
      self.pointer.type = e.pointerType || 'mouse';
      self.pointer.active = true;
      self.pointer.lastMove = performance.now();
      self.anyInput = true;
      if (e.button === 2) self.pointer.rightDown = true;
      else {
        self.pointer.down = true;
        self.pointer.justDown = true;
      }
      if (e.pointerType === 'touch') {
        self.pointer.originX = self.pointer.x;
        self.pointer.originY = self.pointer.y;
        self.showStick(true);
      }
      if (self.canvas.setPointerCapture && e.pointerId !== undefined) {
        try { self.canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      }
      if (e.pointerType !== 'mouse') e.preventDefault();
    };
    this._pointerup = function (e) {
      if (e.pointerType === 'touch' && e.pointerId !== touchId) return;
      if (touchId !== null && e.pointerId !== touchId) return;
      touchId = null;
      if (e.type === 'pointercancel' || e.type === 'lostpointercapture') {
        self.pointer.down = false;
        self.pointer.rightDown = false;
      } else if (e.button === 2) self.pointer.rightDown = false;
      else self.pointer.down = false;
      if (e.pointerType === 'touch') self.showStick(false);
    };
    this._contextmenu = function (e) { e.preventDefault(); };

    window.addEventListener('keydown', this._keydown, { passive: false });
    window.addEventListener('keyup', this._keyup);
    window.addEventListener('blur', this.clear);
    canvas.addEventListener('pointermove', this._pointermove, { passive: true });
    canvas.addEventListener('pointerdown', this._pointerdown, { passive: false });
    window.addEventListener('pointerup', this._pointerup);
    window.addEventListener('pointercancel', this._pointerup);
    canvas.addEventListener('lostpointercapture', this._pointerup);
    canvas.addEventListener('contextmenu', this._contextmenu);
    window.addEventListener('resize', this._refreshRect);
  };

  JV.Input.prototype.showStick = function (active) {
    var stick = this.stick;
    if (!stick || stick.hidden) return;
    if (active) {
      var p = this.pointer;
      stick.style.setProperty('--anchor-x', p.originX + 'px');
      stick.style.setProperty('--anchor-y', p.originY + 'px');
      stick.style.setProperty('--thumb-x', (p.x - p.originX) + 'px');
      stick.style.setProperty('--thumb-y', (p.y - p.originY) + 'px');
    }
    stick.dataset.active = String(active);
  };

  JV.Input.prototype.isDown = function () {
    for (var i = 0; i < arguments.length; i++) if (this.keys.has(arguments[i])) return true;
    return false;
  };
  JV.Input.prototype.wasPressed = function () {
    for (var i = 0; i < arguments.length; i++) if (this.pressed.has(arguments[i])) return true;
    return false;
  };
  JV.Input.prototype.axis = function () {
    var pointer = this.pointer;
    if (pointer.down && pointer.type === 'touch') {
      var dx = pointer.x - pointer.originX, dy = pointer.y - pointer.originY;
      var distance = Math.hypot(dx, dy);
      var deadZone = 7;
      if (distance <= deadZone) return { x: 0, y: 0 };
      var strength = Math.min(1, (distance - deadZone) / (this.touchRadius - deadZone));
      return { x: dx * strength / distance, y: dy * strength / distance };
    }
    var x = 0, y = 0;
    if (this.isDown('KeyA', 'ArrowLeft')) x -= 1;
    if (this.isDown('KeyD', 'ArrowRight')) x += 1;
    if (this.isDown('KeyW', 'ArrowUp')) y -= 1;
    if (this.isDown('KeyS', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { var inv = 1 / Math.sqrt(2); x *= inv; y *= inv; }
    return { x: x, y: y };
  };
  JV.Input.prototype.endFrame = function () {
    this.pressed.clear();
    this.pointer.justDown = false;
  };

  /* ---------------- utilidades visuais ---------------- */
  JV.hexToRgba = function (hex, alpha) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  };

  JV.roundRect = function (ctx, x, y, w, h, r) {
    var rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  };
})();
