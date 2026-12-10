import { useLayoutEffect, useRef } from 'react';
import { game } from './engine.js';

const bays = [
  ['ship', 'Interceptor'],
  ['carrier', 'Arca-07'],
  ['research', 'Pesquisa']
];

function HangarItem({ item }) {
  const nameId = 'bay-name-' + item.id;
  const descriptionId = 'bay-desc-' + item.id;
  const buyId = 'bay-buy-' + item.id;
  return (
    <li>
      <img className="hangar-item-art" width="34" height="34" alt="" decoding="async" src={item.image} />
      <div>
        <h4 id={nameId}>
          {item.name}{!item.service && <> <small>NÍVEL {item.level}/{item.max}</small></>}
        </h4>
        <p id={descriptionId}>{item.desc}</p>
      </div>
      <button type="button" id={buyId} data-buy={item.id} aria-labelledby={nameId + ' ' + buyId}
        aria-describedby={descriptionId} aria-disabled={!item.enabled}
        onClick={() => { if (item.enabled) game().hangar.buy(item.id); }}>
        {item.label}
      </button>
    </li>
  );
}

export function Hangar({ visible, details }) {
  const dialog = useRef(null);
  const title = useRef(null);

  useLayoutEffect(() => {
    const panel = dialog.current;
    if (visible) {
      panel.showModal();
      panel.scrollTop = 0;
      title.current.focus({ preventScroll: true });
    } else if (panel.open) {
      panel.close();
    }
  }, [visible]);

  function close() {
    game().hangar.close();
  }

  return (
    <dialog ref={dialog} className="screen hangar" id="screen-hangar" aria-labelledby="hangar-title"
      aria-describedby="hangar-lead" hidden={!visible} onCancel={event => { event.preventDefault(); close(); }}>
      {details && (
        <div className="hangar-panel">
          <div className="hangar-brief">
            <div className="hangar-id">
              <h2 ref={title} id="hangar-title" tabIndex={-1}>{details.title}</h2>
              <span id="hangar-place">{details.place}</span>
              <p id="hangar-lead">{details.lead}</p>
            </div>
            <strong id="hangar-wallet" className="hangar-wallet">
              {details.wallet.map(entry => (
                <span key={entry.image}><img width="22" height="22" alt="" src={entry.image} />{entry.text}</span>
              ))}
            </strong>
          </div>
          <div className="hangar-body">
            <figure className="hangar-vessel">
              <img src="assets/art/arka-07.png" width="780" height="260"
                alt="Vista superior do porta-aviões Arca-07" fetchPriority="low" />
              <figcaption id="hangar-specs">{details.specs}</figcaption>
            </figure>
            <div className="hangar-console">
              <div className="hangar-tabs" id="hangar-tabs" role="group" aria-label="Áreas do hangar" hidden={!details.campaign}>
                {bays.map(([kind, label]) => (
                  <button type="button" key={kind} data-bay={kind} aria-pressed={details.kind === kind}
                    onClick={() => game().hangar.select(kind)}>
                    {label}
                  </button>
                ))}
              </div>
              <div id="hangar-doctrine" className="hangar-doctrine" hidden={details.kind !== 'research'}>
                <label htmlFor="doctrine">Doutrina da próxima missão</label>
                <select id="doctrine" aria-describedby="doctrine-desc" value={details.doctrine}
                  onChange={event => game().hangar.setDoctrine(event.target.value)}>
                  <option value="escort">Escolta</option>
                  <option value="pilot">Vanguarda</option>
                  <option value="repair">Logística</option>
                </select>
                <p id="doctrine-desc">{details.doctrineHint}</p>
              </div>
              <h3 id="hangar-items-title">{details.label}</h3>
              <ul className="hangar-options" id="hangar-options" key={details.kind}>
                {details.items.map(item => <HangarItem item={item} key={item.id} />)}
              </ul>
            </div>
          </div>
          <div className="hangar-actions">
            <p id="hangar-feedback" role="status">{details.feedback}</p>
            <button type="button" className="btn btn-primary" id="hangar-depart" onClick={close}>
              {details.depart}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
