import { ActionButton, toggleHud, toggleMute } from './controls.jsx';

export function Pause({ visible, compact, muted, stats }) {
  return (
    <section className="screen pause" id="screen-pause" hidden={!visible}>
      <div className="modal">
        <div className="modal-kicker">PROTOCOLO SUSPENSO</div>
        <h2>PAUSA TÁTICA</h2>
        <p className="modal-lead">O tempo está congelado. O enxame, por algum motivo, também. Aproveite enquanto a física colabora.</p>
        <div className="modal-stats">
          <div><span>ONDA</span><b id="pause-wave">{stats?.wave}</b></div>
          <div><span>PONTOS</span><b id="pause-score">{stats?.score}</b></div>
          <div><span>ABATES</span><b id="pause-kills">{stats?.kills}</b></div>
          <div><span>PRECISÃO</span><b id="pause-acc">{stats?.acc}</b></div>
        </div>
        <div className="touch-settings" aria-label="Opções de voo">
          <button type="button" className="hud-btn" id="pause-hud" onClick={toggleHud} aria-pressed={compact}>{compact ? "HUD compacto" : "HUD completo"}</button>
          <button type="button" className="hud-btn" id="pause-mute" onClick={toggleMute} aria-pressed={muted}>{muted ? "Som desligado" : "Som ligado"}</button>
        </div>
        <div className="modal-actions">
          <ActionButton action="resume" className="btn btn-primary"><span>RETOMAR</span><i>ESC</i></ActionButton>
          <ActionButton action="abort" className="btn btn-ghost"><span>ABORTAR MISSÃO</span></ActionButton>
        </div>
      </div>
    </section>
  );
}

export function MissionResult({ visible, stats }) {
  return (
    <section className="screen gameover" id="screen-gameover" hidden={!visible}>
      <div className="modal wide">
        <div className="modal-kicker danger">CASCO COMPROMETIDO</div>
        <h2>INTERCEPTOR PERDIDO</h2>
        <p className="modal-lead" id="go-lead">{stats?.lead}</p>
        <div className="go-grid">
          <div className="modal-stats">
            <div><span>ONDA ALCANÇADA</span><b id="go-wave">{stats?.wave}</b></div>
            <div><span>PONTUAÇÃO</span><b id="go-score">{stats?.score}</b></div>
            <div><span>ABATES</span><b id="go-kills">{stats?.kills}</b></div>
            <div><span>PRECISÃO</span><b id="go-acc">{stats?.acc}</b></div>
            <div><span>TEMPO</span><b id="go-time">{stats?.time}</b></div>
            <div><span>DANO ABSORVIDO</span><b id="go-dmg">{stats?.dmg}</b></div>
          </div>
          <div className="go-side">
            <div className="record-line" id="go-record">{stats?.record}</div>
            <div className="rank-line"><span>CLASSIFICAÇÃO</span><b id="go-rank">{stats?.rank}</b></div>
            <p className="modal-lead small" id="go-comment">{stats?.comment}</p>
          </div>
        </div>
        <div className="modal-actions">
          <ActionButton action="restart" className="btn btn-primary"><span>REINICIAR PROTOCOLO</span><i>↵</i></ActionButton>
          <ActionButton action="menu" className="btn btn-ghost"><span>VOLTAR AO BRIEFING</span></ActionButton>
        </div>
      </div>
    </section>
  );
}
