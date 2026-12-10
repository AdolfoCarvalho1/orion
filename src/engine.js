import '../js/util.js';
import '../js/assets.js';
import '../js/audio.js';
import '../js/fx.js';
import '../js/fleet-data.js';
import '../js/fleet-art.js';
import '../js/weapon-supers.js';
import '../js/entities.js';
import '../js/drone-support.js';
import '../js/drones.js';
import '../js/enemies.js';
import '../js/enemies-extra.js';
import '../js/fleet-units.js';
import '../js/boss.js';
import '../js/upgrades.js';
import '../js/carrier.js';
import '../js/world.js';
import '../js/cockpit.js';
import '../js/hud.js';
import '../js/hangar.js';
import '../js/main.js';

export function startGame(updateView) {
  return window.JV.startGame(updateView);
}

export function game() {
  return window.__ORION__;
}
