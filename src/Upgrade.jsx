import { useState } from 'react';
import { game } from './engine.js';

const groups = [
  { kind: 'owned', heading: 'Melhorar itens instalados', start: 0, end: 3 },
  { kind: 'new', heading: 'Instalar itens novos', start: 3, end: 5 }
];

function UpgradeCard({ card, index }) {
  const [imageFailed, setImageFailed] = useState(false);
  const shortcut = String(index + 1);
  return (
    <button type="button" className="upgrade-card" data-index={index} aria-keyshortcuts={shortcut}
      style={{ '--accent': card.color }} onClick={() => game().chooseUpgrade(index)}>
      <span className="uc-tag">{card.tag}</span>
      <span className="uc-icon" aria-hidden="true">
        {imageFailed ? card.icon : (
          <img src={card.image} width="44" height="44" alt="" decoding="async"
            onError={() => setImageFailed(true)} />
        )}
      </span>
      <span className="uc-name">{card.name}</span>
      <span className="uc-desc">{card.description}</span>
      <span className="uc-stack">{card.stack}</span>
      <span className="uc-key" aria-hidden="true">{shortcut}</span>
    </button>
  );
}

export function Upgrade({ visible, details }) {
  return (
    <section className="screen upgrade" id="screen-upgrade" aria-labelledby="upgrade-title" hidden={!visible}>
      <div className="upgrade-panel">
        <div className="modal-kicker">PROTOCOLO DE EVOLUÇÃO</div>
        <h2 id="upgrade-title">{details?.title}</h2>
        <p className="modal-lead" id="upgrade-lead">{details?.lead}</p>
        <div className="upgrade-grid" id="upgrade-cards">
          {details && groups.map(({ kind, heading, start, end }) => (
            <section className="upgrade-group" data-kind={kind} key={kind}>
              <h3 id={`upgrade-group-${kind}`}>{heading}</h3>
              <div className="upgrade-group-cards" role="group" aria-labelledby={`upgrade-group-${kind}`}>
                {details.cards.slice(start, end).map((card, index) => (
                  <UpgradeCard key={card.id} card={card} index={start + index} />
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="upgrade-foot">TECLAS <b>1–5</b></div>
      </div>
    </section>
  );
}
