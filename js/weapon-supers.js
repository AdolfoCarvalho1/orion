/* ÓRION — um especial por módulo de tiro */
(function () {
  'use strict';

  var JV = window.JV;
  var specs = {
    pulse: { limit: 24, name: 'NOVA DE PULSO', color: '#4fe3ff' },
    spread: { limit: 12, name: 'CORTINA DE ESTILHAÇOS', color: '#ffb454' },
    lance: { limit: 9, name: 'CORTE ORBITAL', color: '#c79bff' },
    plasma: { limit: 7, name: 'NÚCLEO DE PLASMA', color: '#6dffb0' },
    arc: { limit: 6, name: 'TEMPESTADE DE ARCO', color: '#dcfaff' }
  };

  function heading(player) {
    var target = player.aimTarget;
    return target && !target.dead ? JV.angleTo(player.x, player.y, target.x, target.y) : player.angle;
  }

  function emit(player, id, spec) {
    player.world.spawnBullet({
      x: player.x + Math.cos(spec.angle) * 23,
      y: player.y + Math.sin(spec.angle) * 23,
      angle: spec.angle, speed: spec.speed, team: 'player', type: spec.type,
      damage: spec.damage * player.weaponDamage(id), radius: spec.radius,
      splash: spec.splash || 0, life: spec.life, color: spec.color,
      superShot: true
    });
    player.world.stats.shots++;
  }

  function nearest(world, point, limit, hit) {
    var best = null, dist = limit * limit;
    for (var i = 0; i < world.enemies.length; i++) {
      var next = world.enemies[i];
      if (next.dead || hit.indexOf(next) >= 0) continue;
      var d = JV.dist2(point.x, point.y, next.x, next.y);
      if (d < dist) { best = next; dist = d; }
    }
    return best;
  }

  function pulse(player, angle, color) {
    for (var i = 0; i < 18; i++) {
      emit(player, 'pulse', { angle: angle + i * Math.PI / 9, type: 'super-ray',
        speed: 790, damage: 15, radius: 4.2, life: 0.8, color: color });
    }
  }

  function spread(player, angle, color) {
    for (var i = -8; i <= 8; i++) {
      emit(player, 'spread', { angle: angle + i * 0.09, type: 'super-ray',
        speed: 900 - Math.abs(i) * 38, damage: 16, radius: 4.4, life: 1.05, color: color });
    }
  }

  function lance(player, angle, color) {
    var world = player.world;
    var dx = Math.cos(angle), dy = Math.sin(angle), length = 1300;
    var hit = false;
    for (var i = 0; i < world.enemies.length; i++) {
      var e = world.enemies[i];
      if (e.dead) continue;
      var x = e.x - player.x, y = e.y - player.y;
      var distance = x * dx + y * dy;
      if (distance >= 0 && distance <= length && Math.abs(x * dy - y * dx) <= 33 + e.radius) {
        e.damage(124 * player.weaponDamage('lance'), player.x, player.y);
        hit = true;
      }
    }
    world.bolts.push({ points: [{ x: player.x, y: player.y },
      { x: player.x + length * dx, y: player.y + length * dy }],
      life: 0.32, maxLife: 0.32, color: color, beam: true });
    world.stats.shots += 1;
    if (hit) world.stats.hits += 1;
  }

  function plasma(player, angle, color) {
    emit(player, 'plasma', { angle: angle, type: 'plasma', speed: 430,
      damage: 125, radius: 15, splash: 175, life: 2.6, color: color });
  }

  function arc(player, angle, color) {
    var world = player.world;
    var points = [{x: player.x, y: player.y}];
    var hit = [];
    for (var i = 0; i < 9; i++) {
      var target = nearest(world, points[points.length - 1], i === 0 ? 1100 : 560, hit);
      if (!target) break;
      target.damage((42 - i * 2.8) * player.weaponDamage('arc'), player.x, player.y);
      hit.push(target);
      points.push({x: target.x, y: target.y});
    }
    if (!hit.length) {
      points.push({x: player.x + Math.cos(angle) * 190, y: player.y + Math.sin(angle) * 190});
    }
    world.bolts.push({points: points, life: 0.55, maxLife: 0.55, color: color});
    world.stats.shots++;
    if (hit.length) world.stats.hits++;
  }

  var effects = {pulse: pulse, spread: spread, lance: lance, plasma: plasma, arc: arc};
  JV.SuperWeapons = {
    specs: specs,
    fire: function (player, id) {
      var style = specs[id];
      effects[id](player, heading(player), style.color);
      var world = player.world;
      world.fx.shocks.add(player.x, player.y, 96, style.color, 0.46, 2.8);
      world.audio.sfx(id === 'arc' ? 'arc' : 'overdrive');
      world.hud.announce(style.name, 'ATAQUE ESPECIAL', 'good', 1.05);
    }
  };
})();
