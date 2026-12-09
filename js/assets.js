/* ÓRION — carregador de sprites com fallback procedural */
(function () {
  'use strict';

  var JV = window.JV;

  var LIST = {
    'pickup-energy': { path: 'assets/art/pickup-energy.png' },
    'pickup-coolant': { path: 'assets/art/pickup-coolant.png' },
    'pickup-xp': { path: 'assets/art/pickup-xp.png' },
    'pickup-scrap': { path: 'assets/art/pickup-scrap.png' },
    'pickup-research': { path: 'assets/art/pickup-research.png' },
    'ship-wing': { path: 'assets/art/ship-wing.png' },
    'drone-mine': { path: 'assets/art/drone-mine.png' },
    'drone-well': { path: 'assets/art/drone-well.png' },
    'arka-carrier': { path: 'assets/art/arka-07.png', optional: true },
    'ship-player': { path: 'assets/art/ship-player.png' },
    'enemy-drone': { path: 'assets/enemy-drone.png' },
    'enemy-interceptor': { path: 'assets/enemy-interceptor.png' },
    'enemy-bomber': { path: 'assets/enemy-bomber.png' },
    'enemy-turret': { path: 'assets/enemy-turret.png' },
    'boss-command-node': { path: 'assets/boss-command-node.png' },
    'bg-nebula-khepri': { path: 'assets/bg-nebula-khepri.png' },
    'pickup-hull': { path: 'assets/art/pickup-hull.png' },
    'pickup-shield': { path: 'assets/art/pickup-shield.png' },
    'pickup-missile': { path: 'assets/art/pickup-missile.png' },
    'pickup-overdrive': { path: 'assets/art/pickup-overdrive.png' },
    'fx-explosion-flash': { path: 'assets/fx-explosion-flash.png' },
    'projectile-pulse': { path: 'assets/art/projectile-pulse.png' },
    'projectile-enemy': { path: 'assets/projectile-enemy.png' },
    'projectile-missile': { path: 'assets/projectile-missile.png' },

    'projectile-spread': { path: 'assets/art/projectile-spread.png', optional: true },
    'projectile-lance': { path: 'assets/art/projectile-lance.png', optional: true },
    'ally-drone': { path: 'assets/ally-drone.png', optional: true },
    'pickup-ammo': { path: 'assets/art/pickup-ammo.png', optional: true },
    'fx-shield-impact': { path: 'assets/fx-shield-impact.png', optional: true },

    'ally-drone-cryo': { path: 'assets/art/ally-drone-cryo.png', optional: true },
    'ally-drone-flak': { path: 'assets/art/ally-drone-flak.png', optional: true },
    'ally-drone-forge': { path: 'assets/art/ally-drone-forge.png', optional: true },
    'ally-drone-breacher': { path: 'assets/art/ally-drone-breacher.png', optional: true },
    'ally-drone-miner': { path: 'assets/art/ally-drone-miner.png', optional: true },
    'ally-drone-relay': { path: 'assets/art/ally-drone-relay.png', optional: true },
    'ally-drone-gravity': { path: 'assets/art/ally-drone-gravity.png', optional: true },
    'ally-drone-coolant': { path: 'assets/art/ally-drone-coolant.png', optional: true },
    'ally-drone-decoy': { path: 'assets/art/ally-drone-decoy.png', optional: true },
    'ally-drone-combat': { path: 'assets/art/ally-drone-combat.png', optional: true },
    'ally-drone-shield': { path: 'assets/art/ally-drone-shield.png', optional: true },
    'ally-drone-repair': { path: 'assets/art/ally-drone-repair.png', optional: true },
    'ally-drone-laser': { path: 'assets/art/ally-drone-laser.png', optional: true },
    'ally-drone-missile': { path: 'assets/art/ally-drone-missile.png', optional: true },
    'ally-drone-collector': { path: 'assets/art/ally-drone-collector.png', optional: true },

    'enemy-swarm': { path: 'assets/enemy-swarm.png', optional: true },
    'enemy-spitter': { path: 'assets/enemy-spitter.png', optional: true },
    'enemy-charger': { path: 'assets/enemy-charger.png', optional: true },
    'enemy-healer': { path: 'assets/enemy-healer.png', optional: true },
    'enemy-scout': { path: 'assets/enemy-scout.png', optional: true },
    'enemy-lancer': { path: 'assets/enemy-lancer.png', optional: true },
    'enemy-carrier': { path: 'assets/enemy-carrier.png', optional: true },

    'ship-pulse': { path: 'assets/art/ship-pulse.png', optional: true },
    'ship-spread': { path: 'assets/art/ship-spread.png', optional: true },
    'ship-lance': { path: 'assets/art/ship-lance.png', optional: true },
    'ship-plasma': { path: 'assets/art/ship-plasma.png', optional: true },
    'ship-arc': { path: 'assets/art/ship-arc.png', optional: true },
    'projectile-plasma': { path: 'assets/projectile-plasma.png', optional: true },
    'fx-arc-impact': { path: 'assets/fx-arc-impact.png', optional: true },
    'weapon-pulse': { path: 'assets/art/weapon-pulse.png', optional: true },
    'weapon-spread': { path: 'assets/art/weapon-spread.png', optional: true },
    'weapon-lance': { path: 'assets/art/weapon-lance.png', optional: true },
    'weapon-plasma': { path: 'assets/art/weapon-plasma.png', optional: true },
    'weapon-arc': { path: 'assets/art/weapon-arc.png', optional: true },
    'bg-layer-far': { path: 'assets/bg-layer-far.png', optional: true },
    'bg-layer-mid': { path: 'assets/bg-layer-mid.png', optional: true },
    'bg-layer-near': { path: 'assets/bg-layer-near.png', optional: true },
    'bg-layer-dust': { path: 'assets/bg-layer-dust.png', optional: true }
  };

  var supplyArt = {
    repair: 'pickup-hull', restock: 'pickup-missile', restore_shield: 'pickup-shield',
    burst_cell: 'pickup-energy', charge_od: 'pickup-overdrive'
  };

  function equipmentPath(item) {
    var id = item.id;
    if (item.tag === 'DRONE') return LIST['ally-drone-' + id.slice(6)].path;
    if (item.weapon) return LIST['weapon-' + item.weapon].path;
    if (Object.hasOwn(supplyArt, id) && item.tag) return LIST[supplyArt[id]].path;
    id = id.replace(/^(experimental_(?:hull|coil))_\d+$/, '$1');
    return 'assets/art/items/' + id + '.png';
  }

  var images = {};
  var errors = [];
  var optionalMissing = [];
  var loaded = 0;
  var total = Object.keys(LIST).length;
  var requiredTotal = 0;
  var started = false;

  Object.keys(LIST).forEach(function (name) {
    if (!LIST[name].optional) requiredTotal += 1;
  });

  function load() {
    if (started) return;
    started = true;
    Object.keys(LIST).forEach(function (name) {
      var meta = LIST[name];
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        if (img.naturalWidth > 0) loaded += 1;
      };
      img.onerror = function () {
        if (meta.optional) optionalMissing.push(name);
        else errors.push(name);
      };
      images[name] = img;
      img.src = meta.path;
    });
  }

  function get(name) {
    var img = images[name];
    if (!img || !img.naturalWidth) return null;
    return img;
  }

  function status() {
    var requiredLoaded = 0;
    Object.keys(LIST).forEach(function (name) {
      if (!LIST[name].optional && get(name)) requiredLoaded += 1;
    });
    return {
      loaded: loaded,
      total: total,
      requiredLoaded: requiredLoaded,
      requiredTotal: requiredTotal,
      errors: errors.slice(),
      optionalMissing: optionalMissing.slice()
    };
  }

  JV.Assets = {
    load: load,
    get: get,
    equipmentPath: equipmentPath,
    status: status,
    list: LIST
  };
})();
