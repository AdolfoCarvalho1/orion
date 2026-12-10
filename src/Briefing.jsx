import { ActionButton, customize, openResearch } from './controls.jsx';

export function Briefing({ visible, best, customization }) {
  return (
    <section className="screen boot" id="screen-boot" hidden={!visible} aria-labelledby="briefing-title">
      <picture className="boot-art" aria-hidden="true">
        <source media="(max-width: 720px) and (orientation: portrait)" srcSet="assets/briefing-khepri-mobile.webp" />
        <img src="assets/briefing-khepri.webp" width="1672" height="941" alt="" fetchPriority="high" />
      </picture>
      <div className="boot-shell">
        <header className="boot-mast">
          <div className="boot-identity"><span className="boot-mark" aria-hidden="true"></span><b>J.A.R.V.I.S.</b><span>Khepri-9</span></div>
          <p id="boot-best" className="boot-record">RECORDE {best}</p>
        </header>

        <div className="boot-layout">
          <div className="boot-brief">
            <h1 id="briefing-title">ÓRION</h1>
            <p className="boot-subtitle">Protocolo de Interceptação</p>
            <p className="boot-lead">Um enxame hostil rompeu o perímetro de Khepri-9. O Senhor pilota a última nave interceptora. Eu cuido do resto, dentro do razoável.</p>
            <ActionButton action="start" className="btn btn-primary boot-start" id="btn-start">
              <span>Iniciar missão</span><kbd>Enter</kbd>
            </ActionButton>

            <button type="button" className="btn btn-ghost boot-research" id="btn-research" onClick={openResearch}>Pesquisa da Arca-07</button>
            <div className="boot-options">
              <details className="briefing-controls">
                <summary>Controles de voo</summary>
                <div className="briefing-help">
                  <p className="touch-help">Encoste e arraste em qualquer ponto do campo para mover. Use o outro polegar para as manobras. A mira e os disparos são automáticos.</p>
                  <dl className="ctrl-grid">
                    <div><dt><kbd>WASD</kbd></dt><dd>Mover</dd></div>
                    <div><dt><kbd>Espaço</kbd></dt><dd>Disparar</dd></div>
                    <div><dt><kbd>Shift</kbd></dt><dd>Impulso</dd></div>
                    <div><dt><kbd>E</kbd></dt><dd>Míssil guiado</dd></div>
                    <div><dt><kbd>R</kbd></dt><dd>Purga térmica</dd></div>
                    <div><dt><kbd>Q</kbd></dt><dd>Overdrive</dd></div>
                    <div><dt><kbd>T</kbd></dt><dd>Alternar mira</dd></div>
                    <div><dt><kbd>H</kbd></dt><dd>Alternar HUD</dd></div>
                    <div><dt><kbd>M</kbd></dt><dd>Alternar áudio</dd></div>
                    <div><dt><kbd>Esc</kbd></dt><dd>Pausar</dd></div>
                  </dl>
                  <p>A nave dispara no hostil travado. Recolha os módulos para ativar ataques simultâneos. O escudo se regenera após alguns segundos sem dano. Para recuperar o casco, colete reparos ou instale um módulo de suporte.</p>
                </div>
              </details>
              <details className="briefing-controls">
                <summary>Personalizar nave</summary>
                <div className="briefing-help ship-options">
                  <div className="ship-palette">
                    <label htmlFor="ship-color">Cor dos sistemas</label>
                    <select id="ship-color" value={customization.color} onChange={event => customize("color", event.target.value)}>
                      <option value="cyan">Ciano</option>
                      <option value="amber">Âmbar</option>
                      <option value="violet">Violeta</option>
                      <option value="mint">Menta</option>
                    </select>
                    <span id="ship-swatch" style={{ "--ship-swatch": customization.swatch }} aria-hidden="true"></span>
                  </div>
                  <label htmlFor="ship-trim">Acabamento da blindagem</label>
                  <select id="ship-trim" value={customization.trim} onChange={event => customize("trim", event.target.value)}>
                    <option value="titanium">Titânio</option>
                    <option value="ceramic">Cerâmica polar</option>
                    <option value="stealth">Grafite furtivo</option>
                  </select>
                  <label htmlFor="flight-profile">Perfil de voo</label>
                  <select id="flight-profile" value={customization.profile} onChange={event => customize("profile", event.target.value)} aria-describedby="profile-description">
                    <option value="standard">Equilibrado</option>
                    <option value="agile">Ágil</option>
                    <option value="armored">Blindado</option>
                  </select>
                  <p id="profile-description">{customization.description}</p>
                </div>
              </details>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
