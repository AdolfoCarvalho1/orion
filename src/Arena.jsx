export function Arena() {
  return (
    <>
      <canvas id="stage" tabIndex={-1} width="1600" height="900" aria-label="Campo de batalha orbital. Use WASD ou arraste para mover. A mira e o disparo são automáticos.">
        Seu navegador não suporta Canvas. O protocolo Órion requer um navegador moderno.
      </canvas>

      <div className="fx-layer" aria-hidden="true">
        <div className="scanlines"></div>
        <div className="vignette"></div>
        <div className="grain"></div>
        <div className="frame"></div>
      </div>

      <div id="live-region" className="sr-only" aria-live="polite" aria-atomic="true"></div>
    </>
  );
}
