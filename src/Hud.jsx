import { memo } from 'react';
import { ActionButton, toggleHud, toggleMute } from './controls.jsx';

const coarsePointer = window.matchMedia('(pointer: coarse)').matches;

// The flight engine updates the instrument readouts and radar directly.
export const Hud = memo(function Hud({ compact, muted, inactive }) {
  return (
    <div className={compact ? "hud compact" : "hud"} id="hud" inert={inactive}>
      <header className="hud-top">
        <div className="id-block">
          <div className="sigil"><span></span></div>
          <div className="id-copy">
            <div className="sys-name">J.A.R.V.I.S.</div>
            <div className="sys-sub">PROTOCOLO ÓRION <i>·</i> <span id="hud-time">00:00</span></div>
          </div>
        </div>

        <div className="wave-block panel">
          <div className="wave-main">
            <span className="label">ONDA</span>
            <span className="wave-num" id="hud-wave">01</span>
          </div>
          <div className="threat-wrap">
            <span className="fleet-readout" id="hud-fleet">Ferronitas</span>
            <div className="threat-line"><span>AMEAÇA</span><b id="hud-threat-pct">0%</b></div>
            <div className="meter"><i id="hud-threat"></i></div>
            <div className="wave-sub"><span id="hud-enemies">0 HOSTIS</span><span id="hud-wave-status">STANDBY</span></div>
          </div>
        </div>

        <div className="score-block">
          <div className="score-main">
            <span className="label">PONTUAÇÃO</span>
            <span className="score-num" id="hud-score">000000</span>
          </div>
          <div className="score-sub">
            <span>RECORDE <b id="hud-best">000000</b></span>
            <span className="combo" id="hud-combo">×1.0</span>
          </div>
        </div>
      </header>

      <div className="boss-bar" id="boss-bar" hidden>
        <div className="boss-head"><span id="boss-kind">CHEFE DE FROTA</span><b id="boss-name">CHEFE DA FROTA</b><span id="boss-pct">100%</span></div>
        <div className="boss-track"><i id="boss-fill"></i><em></em></div>
      </div>

      <aside className="hud-left">
        <div className="vitals panel">
          <div className="panel-title"><span>TELEMETRIA VITAL</span><i>BIOSYNC</i></div>
          <div className="vital">
            <div className="vital-line"><span>CASCO</span><b id="hud-hull-num">100</b></div>
            <div className="bar hull"><i id="hud-hull"></i></div>
          </div>
          <div className="vital">
            <div className="vital-line"><span>ESCUDO</span><b id="hud-shield-num">100</b></div>
            <div className="bar shield"><i id="hud-shield"></i></div>
          </div>
          <div className="vital">
            <div className="vital-line"><span>ENERGIA</span><b id="hud-energy-num">100</b></div>
            <div className="bar energy"><i id="hud-energy"></i></div>
          </div>
          <div className="vital">
            <div className="vital-line"><span>TÉRMICA</span><b id="hud-heat-num">0</b></div>
            <div className="bar heat" id="heat-bar"><i id="hud-heat"></i></div>
          </div>
          <div className="vital-status" id="hud-vital-status">SISTEMAS NOMINAIS</div>
          <div className="crew-telemetry">
            <div className="pilot-readout">
              <strong>Cap. André Vale</strong>
              <span id="pilot-condition">Nominal</span>
            </div>
            <dl className="pilot-metrics">
              <div><dt>Vidro</dt><dd id="pilot-glass">Íntegro</dd></div>
              <div className="pilot-speed"><dt>Vel.</dt><dd id="pilot-speed">0 u/s</dd></div>
              <div><dt>Arca</dt><dd id="pilot-carrier">C 100% · E 100%</dd></div>
              <div className="pilot-scrap"><dt>Sucata</dt><dd id="pilot-scrap">0</dd></div>
            </dl>
          </div>
        </div>

        <div className="modules">
          <div className="module" data-mod="pulse">
            <span className="mod-key">PULSO</span><b id="mod-pulse">PRONTO</b>
          </div>
          <div className="module" data-mod="missile">
            <span className="mod-key">MÍSSEIS</span><b id="mod-missile">6</b>
          </div>
          <div className="module" data-mod="dash">
            <span className="mod-key">DASH</span><b id="mod-dash">PRONTO</b>
          </div>
          <div className="module" data-mod="od">
            <span className="mod-key">OVERDRIVE</span><b id="mod-od">0%</b>
          </div>
        </div>
      </aside>

      <aside className="hud-right">
        <div className="radar-wrap">
          <div className="radar-head"><span>VARREDURA TÁTICA</span><b id="radar-count">0</b></div>
          <div className="radar-frame">
            <canvas id="radar" width="340" height="340" aria-hidden="true"></canvas>
            <span className="radar-tick n">N</span>
            <span className="radar-tick e">L</span>
            <span className="radar-tick s">S</span>
            <span className="radar-tick w">O</span>
          </div>
          <div className="radar-foot"><span id="radar-range">ALCANCE 2.4 KM</span><span className="live"><i></i> AO VIVO</span></div>
        </div>

        <div className="loadout panel">
          <div className="panel-title"><span>CARGA TÁTICA</span><i>LOADOUT</i></div>
          <div className="load-row"><span className="key">1</span><div><b>CANHÃO DE PULSO</b><em id="load-pulse">TERMAL · NOMINAL</em></div><i className="pips" id="load-pulse-pips"></i></div>
          <div className="load-row"><span className="key">E</span><div><b>MÍSSEIS GUIADOS</b><em id="load-missile">6 UNIDADES</em></div><i className="pips" id="load-missile-pips"></i></div>
          <div className="load-row"><span className="key">⇧</span><div><b>IMPULSO VETORIAL</b><em id="load-dash">PRONTO</em></div><i className="pips" id="load-dash-pips"></i></div>
          <div className="load-row"><span className="key">Q</span><div><b>PROTOCOLO OVERDRIVE</b><em id="load-od">RECARREGANDO</em></div><i className="pips" id="load-od-pips"></i></div>
        </div>

        <div className="syslog">
          <div className="log-title"><span>REGISTRO DO SISTEMA</span><i>J.A.R.V.I.S.</i></div>
          <ul id="hud-log"></ul>
        </div>
      </aside>

      <div className="combat-dock">
        <section className="cockpit" id="cockpit" data-damage="0" data-reaction="idle" data-direction="front" aria-label="Retrato do capitão André Vale">
          <div className="pilot-picture" aria-hidden="true">
            <img src="assets/pilot-captain.webp" width="336" height="336" alt="" />
            <img className="pilot-impact" src="assets/pilot-captain-wounded.webp" width="336" height="336" alt="" />
            <img className="pilot-impact pilot-critical" src="assets/pilot-captain-critical.webp" width="336" height="336" alt="" />
            <img className="pilot-expression pilot-expression-front" src="assets/pilot-captain-hit.webp" width="336" height="336" alt="" />
            <img className="pilot-expression pilot-expression-side" src="assets/pilot-captain-hit-side.webp" width="336" height="336" alt="" />
          </div>
        </section>
        <div className="power-strip" id="power-strip">
          <span className="pchip" id="chip-weapon"><b id="chip-weapon-name">TIRO BÁSICO</b></span>
          <span className="pchip" id="chip-aim">MIRA AUTO</span>
          <span className="pchip" id="chip-drones">DRONES 0</span>
          <span className="pchip" id="chip-ammo">MÍSSEIS 12/24</span>
          <span className="pchip" id="chip-od">OVERDRIVE 0%</span>
        </div>

        <div className="weapon-bank" role="group" aria-label="Ataques coletados">
          <div className="weapon-slot" data-weapon="pulse" data-status="pending">
            <img width="20" height="20" alt="" hidden /><span className="weapon-name">Pulso</span><span className="sr-only">, por encontrar</span>
            <div className="weapon-charge" hidden><progress max="24" value="0" aria-label="Carga do especial de Pulso"></progress><span className="charge-count" aria-hidden="true">0/24</span></div>
          </div>
          <div className="weapon-slot" data-weapon="spread" data-status="pending">
            <img width="20" height="20" alt="" hidden /><span className="weapon-name">Leque</span><span className="sr-only">, por encontrar</span>
            <div className="weapon-charge" hidden><progress max="12" value="0" aria-label="Carga do especial de Leque"></progress><span className="charge-count" aria-hidden="true">0/12</span></div>
          </div>
          <div className="weapon-slot" data-weapon="lance" data-status="pending">
            <img width="20" height="20" alt="" hidden /><span className="weapon-name">Lança</span><span className="sr-only">, por encontrar</span>
            <div className="weapon-charge" hidden><progress max="9" value="0" aria-label="Carga do especial de Lança"></progress><span className="charge-count" aria-hidden="true">0/9</span></div>
          </div>
          <div className="weapon-slot" data-weapon="plasma" data-status="pending">
            <img width="20" height="20" alt="" hidden /><span className="weapon-name">Plasma</span><span className="sr-only">, por encontrar</span>
            <div className="weapon-charge" hidden><progress max="7" value="0" aria-label="Carga do especial de Plasma"></progress><span className="charge-count" aria-hidden="true">0/7</span></div>
          </div>
          <div className="weapon-slot" data-weapon="arc" data-status="pending">
            <img width="20" height="20" alt="" hidden /><span className="weapon-name">Arco</span><span className="sr-only">, por encontrar</span>
            <div className="weapon-charge" hidden><progress max="6" value="0" aria-label="Carga do especial de Arco"></progress><span className="charge-count" aria-hidden="true">0/6</span></div>
          </div>
        </div>

        <div className="xp-hud" id="xp-hud">
          <span className="xp-level" id="xp-level">NÍVEL 1</span>
          <div className="xp-track" id="xp-track" role="progressbar" aria-label="Experiência" aria-valuemin="0" aria-valuemax="12" aria-valuenow="0"><i id="xp-fill"></i></div>
          <b id="xp-num">0/12</b>
        </div>

      </div>

      <div className="flight-stick" id="flight-stick" aria-hidden="true" hidden={!coarsePointer}>
        <span className="stick-thumb"></span>
      </div>
      <div className="touch-controls" id="touch-controls" role="group" aria-label="Manobras e armas auxiliares" hidden={!coarsePointer}>
        <ActionButton immediate action="dash">Impulso <small id="touch-dash">Pronto</small></ActionButton>
        <ActionButton immediate action="missile">Míssil <small id="touch-missile">12/24</small></ActionButton>
        <ActionButton immediate action="purge">Purga <small id="touch-purge">0% calor</small></ActionButton>
        <ActionButton immediate action="overdrive">Overdrive <small id="touch-overdrive">0%</small></ActionButton>
      </div>

      <div className="announce" id="announce" aria-hidden="true">
        <div className="ann-top" id="ann-top">PROTOCOLO</div>
        <div className="ann-main" id="ann-main">INICIANDO</div>
        <div className="ann-sub" id="ann-sub">aguarde calibração</div>
      </div>

      <footer className="hud-bottom">
        <div className="telemetry">
          <span>FPS <b id="hud-fps">60</b></span>
          <span>ENTIDADES <b id="hud-ent">0</b></span>
          <span>PROJÉTEIS <b id="hud-proj">0</b></span>
          <span>STATUS <b id="hud-status">EM ESPERA</b></span>
        </div>
        <div className="hud-right-foot">
          <div className="hints">WASD MOVER<i>·</i>MIRA AUTO<i>·</i>ESPAÇO DISPARAR<i>·</i>SHIFT IMPULSO<i>·</i>E MÍSSIL<i>·</i>R PURGA<i>·</i>Q OVERDRIVE<i>·</i>T MIRA<i>·</i>H HUD<i>·</i>ESC PAUSA</div>
          <div className="hud-actions">
            <button type="button" className="hud-btn" id="btn-hud" onClick={toggleHud} aria-pressed={compact} aria-label={compact ? "HUD compacto ativo; expandir HUD" : "HUD completo ativo; compactar HUD"}>{compact ? "HUD MIN" : "HUD MAX"}</button>
            <button type="button" className="hud-btn" id="btn-mute" onClick={toggleMute} aria-pressed={muted} aria-label="Alternar áudio">{muted ? "SOM OFF" : "SOM ON"}</button>
            <ActionButton immediate action="pause" className="hud-btn" id="btn-pause" aria-label="Pausar protocolo">PAUSA</ActionButton>
          </div>
        </div>
      </footer>
    </div>
  );
});
