/* ÓRION — sistemas dos nove drones especializados */
(function () {
  'use strict';

  var JV = window.JV;
  var registry = {
    cryo: ['Criogênico', 'G', '#9feaff', 3.7, 'Congela a aproximação de hostis comuns em área.', [[20,0],[5,6],[1,18],[-5,13],[-8,5],[-19,0],[-9,-5],[-2,-18],[5,-11],[7,-5]]],
    flak: ['Antiprojétil', 'F', '#ffe087', 1.65, 'Intercepta projéteis hostis antes que alcancem a nave.', [[18,0],[11,10],[2,17],[-11,10],[-15,0],[-11,-10],[2,-17],[11,-10]]],
    forge: ['Fabricante', 'B', '#efb78a', 8, 'Converte energia disponível em mísseis extras.', [[14,-10],[14,10],[3,15],[-14,12],[-19,6],[-19,-6],[-14,-12],[3,-15]]],
    breacher: ['Demolidor', 'D', '#ff858f', 3.9, 'Desmonta blindagem e interrompe a mira de naves comuns.', [[20,0],[6,8],[0,6],[-14,14],[-8,0],[-14,-14],[0,-6],[6,-8]]],
    miner: ['Minador', 'N', '#ff996a', 3.25, 'Espalha minas de proximidade que explodem ao contato.', [[16,-4],[10,1],[16,9],[8,15],[-3,10],[-16,14],[-14,-5],[-9,-13],[6,-12]]],
    relay: ['Sincronizador', 'Y', '#e0c8ff', 4.2, 'Sincroniza armas equipadas e acelera o próximo disparo de cada uma.', [[20,0],[5,4],[-16,17],[-11,5],[-17,0],[-11,-5],[-16,-17],[5,-4]]],
    gravity: ['Gravitacional', 'V', '#b996ff', 4.6, 'Agrupa hostis comuns em um poço gravitacional.', [[18,0],[12,9],[2,14],[-9,12],[-16,5],[-16,-5],[-9,-12],[2,-14],[12,-9]]],
    coolant: ['Termorregulador', 'T', '#a8ffef', 1.8, 'Remove calor e libera mais rápido a purga térmica.', [[16,0],[6,5],[6,14],[-5,12],[-9,5],[-20,4],[-20,-4],[-9,-5],[-5,-12],[6,-14],[6,-5]]],
    decoy: ['Holográfico', 'H', '#72ffc3', 5.9, 'Projeta uma isca que desvia a mira da frota por alguns segundos.', [[19,0],[6,3],[-4,13],[-19,17],[-8,0],[-19,-17],[-4,-13],[6,-3]]]
  };
  var sprites = {};

  function around(world, x, y, range) {
    return world.enemies.filter(function (e) { return !e.dead && JV.dist2(x, y, e.x, e.y) < range * range; });
  }

  function shock(drone, point, radius) {
    drone.world.fx.shocks.add(point.x, point.y, radius, drone.color, 0.44, 2.4);
  }

  var activate = {
    cryo: function (d, p, lv) {
      var range = 175 + lv * 18;
      var targets = around(d.world, p.x, p.y, range).filter(function (e) { return e.type !== 'boss'; });
      if (!targets.length) return false;
      targets.forEach(function (e) { e.chill = Math.max(e.chill || 0, 0.8 + lv * 0.22); });
      shock(d, p, range);
      return true;
    },
    flak: function (d, p, lv) {
      var intercepted = 0;
      var radius = 114 + lv * 13;
      for (var i = 0; i < d.world.bullets.length && intercepted < 2 + lv; i++) {
        var shot = d.world.bullets[i];
        if (shot.dead || shot.team !== 'enemy' || JV.dist2(p.x, p.y, shot.x, shot.y) > radius * radius) continue;
        shot.dead = true;
        intercepted++;
        shock(d, shot, 18);
      }
      if (intercepted) shock(d, p, radius);
      return intercepted > 0;
    },
    forge: function (d, p, lv) {
      if (p.missiles >= p.maxMissiles || p.energy < 34) return false;
      p.energy -= 13;
      var rounds = Math.min(p.maxMissiles - p.missiles, 1 + Math.floor(lv / 2));
      p.missiles += rounds;
      d.world.fx.texts.add(d.x, d.y - 30, '+' + rounds + ' MÍSSEIS', d.color, 11);
      return true;
    },
    breacher: function (d, p, lv, target) {
      var armored = around(d.world, p.x, p.y, 520).find(function (e) { return e.armorHp > 0; });
      var victim = armored || target;
      if (!victim || victim.type === 'boss') return false;
      victim.armorHp = Math.max(0, (victim.armorHp || 0) - (16 + lv * 7));
      if (victim.telegraph > 0) victim.telegraph = 0;
      if (typeof victim.cooldown === 'number') victim.cooldown = Math.max(victim.cooldown, 0.5 + lv * 0.18);
      victim.damage(4 + 3 * lv, d.x, d.y);
      shock(d, victim, 46);
      return true;
    },
    miner: function (d) {
      if (d.mines.length >= 3) return false;
      d.mines.push({x: d.x, y: d.y, age: 0});
      return true;
    },
    relay: function (d, p, lv, target) {
      if (!target || !p.weaponCount) return false;
      var improved = false;
      Object.keys(p.weaponCooldowns).forEach(function (id) {
        if (!p.weapons[id] || p.weaponCooldowns[id] <= 0) return;
        p.weaponCooldowns[id] *= Math.max(0, 0.6 - lv * 0.1);
        improved = true;
      });
      if (improved) shock(d, p, 64);
      return improved;
    },
    gravity: function (d, p, lv, target) {
      if (!target || JV.dist2(p.x, p.y, target.x, target.y) > 560 * 560) return false;
      d.well = {x: target.x, y: target.y, life: 1 + lv * 0.16, range: 125 + lv * 12};
      shock(d, target, d.well.range);
      return true;
    },
    coolant: function (d, p, lv) {
      if (p.heat < 24 && p.ventCd <= 0) return false;
      p.heat = Math.max(0, p.heat - 11 - lv * 3.6);
      p.ventCd = Math.max(0, p.ventCd - 0.2 - lv * 0.12);
      shock(d, p, 44);
      return true;
    },
    decoy: function (d, p, lv, target) {
      if (!target) return false;
      var a = JV.angleTo(p.x, p.y, target.x, target.y) + Math.PI * 0.47;
      var b = d.world.bounds;
      d.world.decoy = {
        x: JV.clamp(p.x + Math.cos(a) * 185, b.x + 15, b.x + b.w - 15),
        y: JV.clamp(p.y + Math.sin(a) * 185, b.y + 15, b.y + b.h - 15),
        until: d.world.time + 1 + lv * 0.36, angle: a
      };
      shock(d, d.world.decoy, 53);
      return true;
    }
  };

  function updateMineField(d, lv, dt) {
    for (var i = d.mines.length - 1; i >= 0; i--) {
      var mine = d.mines[i];
      mine.age += dt;
      if (mine.age > 15) { d.mines.splice(i, 1); continue; }
      if (mine.age < 0.45 || !around(d.world, mine.x, mine.y, 34 + lv * 4).length) continue;
      var splash = 64 + lv * 10;
      around(d.world, mine.x, mine.y, splash).forEach(function (e) { e.damage(17 + lv * 7, mine.x, mine.y); });
      d.world.fx.explosion(mine.x, mine.y, d.color, 1.2);
      shock(d, mine, splash);
      d.mines.splice(i, 1);
    }
  }

  function updateWell(d, lv, dt) {
    var well = d.well;
    if (!well || well.life <= 0) return;
    well.life -= dt;
    around(d.world, well.x, well.y, well.range).forEach(function (e) {
      if (e.type === 'boss' || e.miniBoss) return;
      e.x = JV.damp(e.x, well.x, 2.2 + lv * 0.4, dt);
      e.y = JV.damp(e.y, well.y, 2.2 + lv * 0.4, dt);
    });
  }

  JV.DroneSupport = {
    registry: registry,
    updateFields: function (d, dt) {
      if (d.kind === 'miner') updateMineField(d, d.level, dt);
      if (d.kind === 'gravity') updateWell(d, d.level, dt);
    },
    update: function (d, p, target) {
      if (d.fireCd > 0) return;
      var fired = activate[d.kind](d, p, d.level, target);
      if (fired) d.spendCharge(6.5);
      d.fireCd = fired ? registry[d.kind][3] : 0.22;
    },
    drawField: function (d, ctx) {
      if (!d.mines.length && !(d.well && d.well.life > 0)) return;
      ctx.save();
      ctx.strokeStyle = d.color;
      ctx.fillStyle = '#281522';
      ctx.lineWidth = 1.4;
      var mineArt = JV.Assets.get('drone-mine');
      d.mines.forEach(function (mine) {
        if (mineArt) {
          ctx.globalAlpha = mine.age < 0.45 ? 0.5 : 0.86 + Math.sin(mine.age * 8) * 0.12;
          ctx.drawImage(mineArt, mine.x - 10, mine.y - 10, 20, 20);
          return;
        }
        ctx.beginPath();
        ctx.arc(mine.x, mine.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = mine.age < 0.45 ? 0.4 : 0.7 + Math.sin(mine.age * 9) * 0.24;
        ctx.stroke();
      });
      var well = d.well;
      if (well && well.life > 0) {
        ctx.globalAlpha = Math.min(0.5, well.life);
        ctx.setLineDash([9, 11]);
        ctx.beginPath();
        ctx.arc(well.x, well.y, well.range, well.life, well.life + Math.PI * 2);
        ctx.stroke();
        var core = JV.Assets.get('drone-well');
        if (core) {
          ctx.globalAlpha = Math.min(1, well.life * 2);
          ctx.drawImage(core, well.x - 20, well.y - 20, 40, 40);
        }
      }
      ctx.restore();
    },
    sprite: function (kind) {
      if (sprites[kind]) return sprites[kind];
      var spec = registry[kind];
      if (!spec) return null;
      var canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      var ctx = canvas.getContext('2d');
      ctx.translate(48, 48);
      ctx.scale(1.9, 1.9);
      ctx.beginPath();
      spec[5].forEach(function (point, i) {
        if (i === 0) ctx.moveTo(point[0], point[1]); else ctx.lineTo(point[0], point[1]);
      });
      ctx.closePath();
      var metal = ctx.createLinearGradient(-15, -15, 12, 13);
      metal.addColorStop(0, spec[2]); metal.addColorStop(0.4, '#79879c'); metal.addColorStop(0.75, '#26364b'); metal.addColorStop(1, '#121923');
      ctx.fillStyle = metal; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = spec[2]; ctx.stroke();
      ctx.fillStyle = '#17202e'; ctx.fillRect(-8, -3, 15, 6);
      ctx.fillStyle = spec[2]; ctx.fillRect(-3, -2, 7, 4);
      ctx.fillRect(-13, -6, 4, 2); ctx.fillRect(-13, 4, 4, 2);
      sprites[kind] = canvas;
      return canvas;
    }
  };
})();
