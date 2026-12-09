/* ÓRION — telemetria da piloto e para-brisa */
(function () {
  'use strict';

  var JV = window.JV;
  var readings = [
    { limit:0.09, label:'Nominal', glass:'Íntegro' },
    { limit:0.22, label:'Impacto leve', glass:'Microtrinca' },
    { limit:0.37, label:'Escoriações', glass:'Trincado' },
    { limit:0.52, label:'Ferido', glass:'Fissuras' },
    { limit:0.68, label:'Ferido grave', glass:'Fraturado' },
    { limit:0.83, label:'Crítico', glass:'Estilhaçado' },
    { limit:Infinity, label:'Emergência', glass:'Comprometido' }
  ];
  // Trincas começam nos cantos e preservam o centro do campo de combate.
  var cracks = [
    [[[0,0.26],[0.055,0.30],[0.090,0.235]], [[0.055,0.30],[0.074,0.356]]],
    [[[0.090,0.235],[0.121,0.258],[0.186,0.192],[0.24,0.172]],
     [[0.074,0.356],[0.126,0.395]], [[0.121,0.258],[0.137,0.32],[0.167,0.361]],
     [[0.09,0.235],[0.078,0.177],[0.114,0.131]], [[0.186,0.192],[0.207,0.237],[0.25,0.253]]],
    [[[1,0.55],[0.925,0.502],[0.895,0.519],[0.862,0.462]],
     [[0.925,0.502],[0.917,0.422],[0.891,0.381]], [[0.895,0.519],[0.87,0.586]]],
    [[[0.862,0.462],[0.807,0.447],[0.771,0.379]], [[0.87,0.586],[0.816,0.615]],
     [[0.862,0.462],[0.866,0.382],[0.839,0.323]], [[0.807,0.447],[0.761,0.473],[0.73,0.456]]],
    [[[0,0.85],[0.073,0.781],[0.121,0.805],[0.165,0.735],[0.214,0.698],[0.242,0.631]],
     [[0.073,0.781],[0.078,0.705],[0.102,0.651]], [[0.121,0.805],[0.153,0.868],[0.197,0.921]],
     [[0.165,0.735],[0.171,0.662],[0.147,0.614]], [[0.214,0.698],[0.271,0.733],[0.31,0.71]],
     [[0.137,0.32],[0.209,0.334],[0.235,0.401],[0.283,0.425]], [[0.862,0.462],[0.807,0.531],[0.76,0.57]]],
    [[[0.966,1],[0.904,0.887],[0.882,0.907],[0.833,0.84],[0.795,0.851],[0.734,0.791]],
     [[0.904,0.887],[0.923,0.813],[0.968,0.77]], [[0.882,0.907],[0.838,0.976]],
     [[0.833,0.84],[0.855,0.762],[0.831,0.718]], [[0.795,0.851],[0.755,0.925],[0.710,0.942]],
     [[0.209,0.334],[0.240,0.306],[0.292,0.317]], [[0.771,0.379],[0.738,0.344],[0.695,0.327]]]
  ];

  function Cockpit() {
    this.root = document.getElementById('cockpit');
    this.condition = document.getElementById('pilot-condition');
    this.glass = document.getElementById('pilot-glass');
    this.carrier = document.getElementById('pilot-carrier');
    this.scrap = document.getElementById('pilot-scrap');
    this.speed = document.getElementById('pilot-speed');
    this.stage = 0;
    this.geometry = [];
    this.geometryWidth = 0;
    this.geometryHeight = 0;
  }

  function set(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  Cockpit.prototype.update = function (world) {
    var p = world.player;
    if (!p) return;
    var face = p.dead ? 1 : JV.clamp(p.cockpitWear, 0, 1);
    this.stage = readings.findIndex(function (readout) { return face < readout.limit; });
    if (this.root.dataset.damage !== String(this.stage)) this.root.dataset.damage = this.stage;
    var medium = JV.clamp((face - 0.055) / 0.37, 0, 1).toFixed(2);
    var severe = JV.clamp((face - 0.42) / 0.54, 0, 1).toFixed(2);
    if (this.root.style.getPropertyValue('--pilot-impact') !== medium) this.root.style.setProperty('--pilot-impact', medium);
    if (this.root.style.getPropertyValue('--pilot-critical') !== severe) this.root.style.setProperty('--pilot-critical', severe);
    var impact = p.cockpitImpact && p.cockpitImpact.until > world.time ? p.cockpitImpact : null;
    var pose = p.dead ? 'lost' : impact ? impact.kind : 'idle';
    var direction = impact && !p.dead ? impact.direction : 'front';
    if (this.root.dataset.reaction !== pose) this.root.dataset.reaction = pose;
    if (this.root.dataset.direction !== direction) this.root.dataset.direction = direction;
    var status = readings[this.stage].label;
    if (pose === 'lost') status = 'Sinal perdido';
    if (pose === 'shield') status = 'Escudo atingido';
    if (pose === 'hit') status = 'Impacto no casco';
    set(this.condition, status);
    set(this.glass, readings[this.stage].glass);
    set(this.speed, Math.round(Math.hypot(p.vx, p.vy)) + ' u/s');
    var expedition = world.expedition;
    if (!expedition) return;
    var carrier = expedition.carrier;
    set(this.carrier, carrier.disabled ? 'Avariada' : 'C ' + Math.ceil(carrier.hull / carrier.hullMax * 100) +
      '% · E ' + Math.ceil(carrier.shield / carrier.shieldMax * 100) + '%');
    set(this.scrap, String(expedition.scrap));
  };

  Cockpit.prototype.drawGlass = function (ctx, w, h) {
    if (this.stage < 1) return;
    if (this.geometryWidth !== w || this.geometryHeight !== h) {
      this.geometryWidth = w; this.geometryHeight = h;
      this.geometry = cracks.map(function (paths) {
        var path = new Path2D();
        paths.forEach(function (line) {
          path.moveTo(line[0][0] * w, line[0][1] * h);
          for (var j = 1; j < line.length; j++) path.lineTo(line[j][0] * w, line[j][1] * h);
        });
        return path;
      });
    }
    ctx.save();
    for (var i = 0; i < this.stage; i++) {
      ctx.strokeStyle = 'rgba(2,9,16,0.68)';
      ctx.lineWidth = 3.3;
      ctx.stroke(this.geometry[i]);
      ctx.strokeStyle = i >= 4 ? 'rgba(255,206,186,0.55)' : 'rgba(190,232,248,0.49)';
      ctx.lineWidth = i === 0 ? 0.85 : 1.1;
      ctx.stroke(this.geometry[i]);
    }
    ctx.restore();
  };

  JV.Cockpit = Cockpit;
})();
