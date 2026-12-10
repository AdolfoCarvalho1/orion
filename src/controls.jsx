import { useRef } from 'react';
import { game } from './engine.js';

export function ActionButton({ action, immediate = false, children, ...props }) {
  const lastTouch = useRef(-Infinity);

  function onPointerDown(event) {
    if (event.pointerType !== 'touch' || game().state !== 'playing') return;
    lastTouch.current = performance.now();
    event.preventDefault();
    game().dispatch(action);
  }

  function onClick(event) {
    if (immediate && (event.nativeEvent.pointerType === 'touch' ||
        (event.detail && performance.now() - lastTouch.current < 650))) return;
    game().dispatch(action);
  }

  return (
    <button type="button" data-action={action} {...props}
      onPointerDown={immediate ? onPointerDown : undefined} onClick={onClick}>
      {children}
    </button>
  );
}

export function toggleHud() { game().toggleHud(); }
export function toggleMute() { game().toggleMute(); }
export function customize(field, value) { game().customize(field, value); }
export function openResearch() { game().hangar.open(false); }
