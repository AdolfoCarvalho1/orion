import { useLayoutEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Arena } from './Arena.jsx';
import { Briefing } from './Briefing.jsx';
import { Hangar } from './Hangar.jsx';
import { Hud } from './Hud.jsx';
import { MissionResult, Pause } from './MissionScreens.jsx';
import { Upgrade } from './Upgrade.jsx';
import { startGame } from './engine.js';

let view = {
  screen: 'boot',
  focus: null,
  inactive: true,
  compact: true,
  muted: false,
  best: '000000',
  customization: { color: 'cyan', trim: 'titanium', profile: 'standard' }
};
const listeners = new Set();

function updateView(patch) {
  view = { ...view, ...patch };
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getView() {
  return view;
}

function App() {
  const { screen, focus, inactive, compact, muted, best, customization, upgrade, hangar, pause, result } =
    useSyncExternalStore(subscribe, getView);

  useLayoutEffect(() => {
    startGame(updateView);
  }, []);

  useLayoutEffect(() => {
    if (screen && screen !== 'hangar') document.getElementById('screen-' + screen).scrollTop = 0;
    if (focus) document.querySelector(focus)?.focus({ preventScroll: true });
  }, [screen, focus]);

  return (
    <div id="app">
      <Arena />
      <Hud compact={compact} muted={muted} inactive={inactive} />
      <Briefing visible={screen === 'boot'} best={best} customization={customization} />
      <Upgrade visible={screen === 'upgrade'} details={upgrade} />
      <Hangar visible={screen === 'hangar'} details={hangar} />
      <Pause visible={screen === 'pause'} compact={compact} muted={muted} stats={pause} />
      <MissionResult visible={screen === 'gameover'} stats={result} />
    </div>
  );
}

window.__errors = [];
window.addEventListener('error', event => window.__errors.push(String(event.message || event.error)));
window.addEventListener('unhandledrejection', event => window.__errors.push('promise: ' + String(event.reason)));
createRoot(document.getElementById('root')).render(<App />);
