/* ÓRION — sprites rasterizados uma vez por modelo e estágio */
(function () {
  'use strict';

  var JV = window.JV;
  var cache = new Map();
  var bitmaps = new Map();
  var evolutionCache = new Map();
  var models = {
    scout: { scale: [.99, .67], edge: 'thin', pods: 1 },
    raider: { scale: [.92, 1.02], edge: 'blade', pods: 2 },
    lancer: { scale: [.82, .78], edge: 'rail', pods: 1 },
    rammer: { scale: [1.01, .94], edge: 'horn', pods: 2 },
    support: { scale: [.84, .89], edge: 'coil', pods: 2 },
    carrier: { scale: [1.08, .99], edge: 'bay', pods: 3 },
    warden: { scale: [.99, 1.10], edge: 'guard', pods: 3 },
    hunter: { scale: [1.02, .82], edge: 'talon', pods: 2 },
    boss: { scale: [.82, .82], edge: 'crown', pods: 4 }
  };
  var flagships = {
    forge: { arms: [0, 90, 180, 270], reach: 102, width: 23, collar: 42 },
    sail: { arms: [-156, -54, 54, 156], reach: 105, width: 12, bend: 22 },
    shell: { arms: [0, 180], reach: 96, width: 24, collar: 84 },
    ray: { arms: [0, 45, 90, 135, 180, 225, 270, 315], reach: 100, width: 9, collar: 51 },
    thorn: { arms: [-140, -78, 0, 78, 140], reach: 108, width: 12, bend: -17 },
    gill: { arms: [-143, -88, -29, 29, 88, 143], reach: 90, width: 27, bend: 16 },
    vent: { arms: [-151, -30, 30, 151], reach: 104, width: 17, bend: -23 },
    slab: { arms: [-135, -45, 45, 135], reach: 102, width: 29 },
    cloud: { arms: [-95, 25, 145], reach: 99, width: 21, bend: 23, collar: 69 },
    cloth: { arms: [-117, -90, 0, 90, 117], reach: 102, width: 13, bend: 29 },
    tile: { arms: [0, 60, 120, 180, 240, 300], reach: 100, width: 20, collar: 72 },
    string: { arms: [-157, -90, 0, 90, 157], reach: 107, width: 8, collar: 59 },
    eye: { arms: [-157, -23, 23, 157], reach: 107, width: 12, bend: 14, collar: 79 },
    coral: { arms: [-150, -115, -57, 57, 115, 150], reach: 103, width: 10, bend: -26 },
    axis: { arms: [-120, 0, 120], reach: 108, width: 25, collar: 78 }
  };

  function frame(size) {
    var canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.translate(size / 2, size / 2);
    return { canvas: canvas, ctx: ctx };
  }

  function polygon(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (var i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
  }

  function hullPath(ctx, shape) {
    var mirrored = shape.slice(1, -1).reverse().map(function (point) { return [point[0], -point[1]]; });
    polygon(ctx, shape.concat(mirrored));
  }

  function plating(ctx, armor, dark, rim) {
    var metal = ctx.createLinearGradient(-42, -60, 24, 62);
    metal.addColorStop(0, rim);
    metal.addColorStop(0.2, armor);
    metal.addColorStop(0.55, dark);
    metal.addColorStop(0.75, armor);
    metal.addColorStop(1, '#10121e');
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.strokeStyle = '#131522';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = JV.hexToRgba(rim, 0.62);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function glass(ctx, x, y, rx, ry, light) {
    var glow = ctx.createRadialGradient(x + rx * 0.18, y - ry * 0.3, 0, x, y, rx);
    glow.addColorStop(0, '#f6fdff');
    glow.addColorStop(0.27, light);
    glow.addColorStop(0.84, '#192234');
    glow.addColorStop(1, '#070a11');
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.strokeStyle = JV.hexToRgba(light, 0.74);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function panels(ctx, fleet, variant) {
    var angle = (fleet.id % 5 - 2) * 0.23;
    ctx.save();
    ctx.rotate(angle);
    // Tiras de placa ficam limitadas ao contorno. O detalhe emissivo não forma fundo.
    for (var i = 0; i < 6; i++) {
      var x = -81 + i * (21 + fleet.id % 3);
      ctx.strokeStyle = i % 2 ? 'rgba(7, 11, 21, 0.62)' : 'rgba(245, 248, 255, 0.28)';
      ctx.lineWidth = i % 2 ? 2.4 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x, -67);
      ctx.lineTo(x + 14 + variant, -22);
      ctx.lineTo(x + 8, 0);
      ctx.lineTo(x + 14 + variant, 22);
      ctx.lineTo(x, 67);
      ctx.stroke();
    }
    ctx.restore();

    var seed = (fleet.id + 1) * 311 + variant * 971;
    function sample() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (var mark = 0; mark < 115; mark++) {
      var mx = sample() * 168 - 84;
      var my = sample() * 132 - 66;
      ctx.fillStyle = mark % 2 ? 'rgba(245,250,255,0.21)' : 'rgba(4,7,12,0.29)';
      ctx.fillRect(mx, my, 1.3 + sample() * 4.2, 1 + sample() * 1.4);
    }
  }

  function signature(ctx, fleet, variant) {
    var motif = fleet.id;
    ctx.lineWidth = 2.1;
    ctx.strokeStyle = JV.hexToRgba(fleet.light, 0.8);
    ctx.fillStyle = fleet.light;
    for (var side = -1; side <= 1; side += 2) {
      var y = side * (14 + motif % 5 * 3);
      var x = -32 + (motif % 4) * 7;
      if (motif % 3 === 0) {
        for (var j = 0; j < 3 + variant % 3; j++) {
          ctx.fillRect(x + j * 8, y + side * j * 3, 4, 2.3);
        }
      } else if (motif % 3 === 1) {
        ctx.beginPath();
        ctx.moveTo(x - 19, y * 1.7);
        ctx.quadraticCurveTo(x + 2, y * 0.75, x + 28, y);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x - 20, y * 1.8);
        ctx.lineTo(x, y * 1.15);
        ctx.lineTo(x + 8, y * 1.15);
        ctx.lineTo(x + 26, y * 0.6);
        ctx.stroke();
      }
    }
  }

  function flagshipFrame(ctx, fleet, plate) {
    var design = flagships[fleet.motif];
    if (design.collar) {
      var width = design.collar;
      var height = fleet.motif === 'eye' ? width * 0.62 : width;
      ctx.beginPath();
      ctx.ellipse(0, 0, width, height, 0, 0, Math.PI * 2);
      ctx.strokeStyle = fleet.dark;
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.strokeStyle = fleet.armor;
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = JV.hexToRgba(fleet.light, 0.75);
      ctx.lineWidth = 1.7;
      ctx.stroke();
    }
    design.arms.forEach(function (angle, index) {
      var reach = design.reach - ((fleet.id === 5 || fleet.id === 8) && index % 2 ? 16 : 0);
      var width = design.width;
      var bend = (design.bend || 0) * (index % 2 === 0 ? -1 : 1);
      ctx.save();
      ctx.rotate(angle * Math.PI / 180);
      plate([[28,-width*0.52],[reach-28,-width],[reach-10,bend-width*0.65],
        [reach,bend],[reach-13,bend+width*0.65],[reach-29,width],[33,width*0.59]]);
      glass(ctx, reach - 22, bend * 0.55, width * 0.68, 3.5, fleet.light);
      ctx.restore();
    });
  }

  function attachments(ctx, fleet, model, variant) {
    var plate = function (points) {
      polygon(ctx, points);
      plating(ctx, fleet.armor, fleet.dark, fleet.light);
    };
    var kind = model.edge;
    if (kind === 'crown') flagshipFrame(ctx, fleet, plate);

    var span = flagships[fleet.motif].width;
    for (var side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(1, side);
      if (kind === 'blade') plate([[1,12],[-17,35],[-33-span,52+span],[-58,49],[-43,23]]);
      if (kind === 'horn') plate([[41,31],[69+span,16+span],[72,9],[28,14],[14,29]]);
      if (kind === 'guard') plate([[34,29],[23-span,55+span],[-58,44+span],[-65,30],[-47,16]]);
      if (kind === 'talon') plate([[9,20],[47+span,47+span],[72,37],[44,28],[31,11]]);
      if (kind === 'bay') {
        plate([[-54,15],[43,17],[57,33],[44,54],[-48,51],[-62,37]]);
        ctx.fillStyle = '#0d1220';
        ctx.fillRect(-36, 24, 66, 17);
        for (var port = 0; port < 3; port++) glass(ctx, -27 + port * 24, 33, 7, 3.5, fleet.light);
      }
      if (kind === 'coil') {
        ctx.strokeStyle = '#121522';
        ctx.lineWidth = 15;
        ctx.beginPath(); ctx.ellipse(-6, 25, 43, 23, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = JV.hexToRgba(fleet.light, 0.9);
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(-6, 25, 43, 23, 0, 0, Math.PI * 2); ctx.stroke();
      }
      if (kind === 'rail') plate([[-12,10],[71,8],[98,2],[75,1],[-9,2]]);
      ctx.restore();
    }
    for (var pod = 0; pod < model.pods; pod++) {
      glass(ctx, -48 - variant % 4, (pod - (model.pods - 1) / 2) * 13, 6.8, 3.2, fleet.light);
    }
  }

  function loadEnemy(fleet, role) {
    var key = fleet.id + '/' + role;
    if (bitmaps.has(key)) return bitmaps.get(key);
    var bitmap = new Image();
    bitmap.src = 'assets/art/fleets/' + JV.pad(fleet.id + 1, 2) + '/' + role + '.png';
    bitmaps.set(key, bitmap);
    return bitmap;
  }

  JV.FleetArt = {
    loadFleet: function (fleet) {
      JV.FleetRoles.forEach(function (role) { loadEnemy(fleet, role); });
    },
    sprite: function (fleet, role) {
      var bitmap = loadEnemy(fleet, role);
      return bitmap.complete && bitmap.naturalWidth ? bitmap : this.enemy(fleet, role);
    },
    enemy: function (fleet, role) {
      var key = fleet.id + '/' + role;
      if (cache.has(key)) return cache.get(key);
      var model = models[role];
      var img = frame(224);
      var ctx = img.ctx;
      var variant = JV.FleetRoles.indexOf(role);
      attachments(ctx, fleet, model, variant);
      ctx.save();
      ctx.scale(model.scale[0], model.scale[1]);
      hullPath(ctx, fleet.hull);
      plating(ctx, fleet.armor, fleet.dark, fleet.light);
      ctx.save();
      hullPath(ctx, fleet.hull);
      ctx.clip();
      panels(ctx, fleet, variant);
      signature(ctx, fleet, variant);
      ctx.restore();
      var commander = role === 'boss' || role === 'warden' || role === 'hunter';
      var lens = commander ? 22 : (role === 'support' ? 17 : 13);
      glass(ctx, role === 'boss' ? 1 : 23, 0, lens, commander ? 13 : 6.5, fleet.light);
      ctx.restore();
      if (model.edge === 'rail') {
        ctx.strokeStyle = fleet.light;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(96, 0); ctx.stroke();
      }
      cache.set(key, img.canvas);
      return img.canvas;
    },
    stage: function (level) {
      return level >= 19 ? 4 : level >= 13 ? 3 : level >= 8 ? 2 : level >= 4 ? 1 : 0;
    },
    evolve: function (base, key, stage, color, trim, drone) {
      if (!base || (stage <= 0 && trim === 'titanium')) return base;
      var id = key + '/' + stage + '/' + color + '/' + trim;
      if (evolutionCache.has(id)) return evolutionCache.get(id);
      var img = frame(224);
      var ctx = img.ctx;
      var style = trim === 'stealth' ? '#293647' : trim === 'ceramic' ? '#b3c4cf' : '#65768b';
      var shade = trim === 'stealth' ? '#101521' : '#263746';
      for (var sign = -1; sign <= 1; sign += 2) {
        ctx.save();
        ctx.scale(1, sign);
        var spread = drone ? 25 : 32;
        // Cada estágio acrescenta peças físicas com silhueta própria.
        polygon(ctx, [[-65,spread-8],[-26,spread-5],[6,spread+12],[-20,spread+30],[-79,spread+20],[-96,spread+7]]);
        plating(ctx, style, shade, color);
        if (stage >= 2) {
          polygon(ctx, [[-54,spread+21],[-24,spread+13],[33,spread+23],[54,spread+34],[8,spread+42],[-57,spread+40]]);
          plating(ctx, style, shade, color);
          glass(ctx, -37, spread + 31, 15, 4, color);
        }
        if (stage >= 3) {
          polygon(ctx, [[-30,spread+34],[12,spread+30],[81,spread+22],[68,spread+39],[9,spread+62],[-61,spread+58]]);
          plating(ctx, style, shade, color);
        }
        if (stage >= 4) {
          polygon(ctx, [[-48,spread+55],[-6,spread+52],[27,spread+65],[-45,spread+72],[-82,spread+66]]);
          plating(ctx, style, shade, color);
          glass(ctx, -26, spread + 63, 19, 4.4, color);
        }
        if (stage >= 5) {
          polygon(ctx, [[-86,spread+19],[-49,spread+27],[-37,spread+53],[-91,spread+48],[-103,spread+35]]);
          plating(ctx, style, shade, color);
          glass(ctx, -74, spread + 38, 13, 4.4, color);
        }
        glass(ctx, -49, spread + 10, 10, 3.5, color);
        ctx.restore();
      }
      var size = drone ? 161 : 191;
      ctx.drawImage(base, -size / 2, -size / 2, size, size);
      if (stage >= 2) glass(ctx, -33, 0, 9 + stage * 2, 3.6, color);
      evolutionCache.set(id, img.canvas);
      return img.canvas;
    }
  };
})();
