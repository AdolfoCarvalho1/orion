/* ÓRION — docagem e pesquisa da Arca-07 */
(function () {
  'use strict';

  var JV = window.JV;
  var research = JV.ArkaResearch;
  var categoryNames = {ship:'Interceptor', carrier:'Arca-07', research:'Pesquisa'};

  function Hangar(game) {
    this.game = game;
    this.meta = game.research;
    this.campaign = false;
    this.kind = 'ship';
    this.feedback = '';
  }

  Hangar.prototype.select = function (kind) {
    if (this.game.state !== 'hangar' || !Object.hasOwn(categoryNames, kind)) return;
    this.kind = kind;
    this.publish();
  };

  Hangar.prototype.setDoctrine = function (doctrine) {
    if (this.kind !== 'research' || !Object.hasOwn(research.doctrines, doctrine)) return;
    this.meta.doctrine = doctrine;
    research.save(this.meta);
    this.feedback = 'Perfil de partida salvo.';
    this.publish();
  };

  Hangar.prototype.open = function (campaign) {
    var g = this.game;
    if (campaign ? g.state !== 'playing' || g.world.waveState !== 'docked' : g.state !== 'boot') return;
    this.campaign = campaign;
    this.kind = campaign ? 'ship' : 'research';
    g.state = campaign ? 'hangar' : 'research';
    document.body.dataset.state = g.state;
    g.audio.duck(true);
    this.feedback = '';
    this.publish();
    g.showScreen('hangar');
  };

  Hangar.prototype.close = function () {
    var g = this.game;
    if (g.state !== 'hangar' && g.state !== 'research') return;
    g.last = 0;
    g.acc = 0;
    g.audio.duck(false);
    if (this.campaign) {
      g.world.waveState = 'intermission';
      g.world.intermission = 1.65;
      g.state = 'playing';
      document.body.dataset.state = 'playing';
      g.hideScreens();
      g.hud.update(g.world, 0);
      g.hud.announce('LANÇAMENTO AUTORIZADO', 'ONDA ' + JV.pad(g.world.wave + 1, 2), 'good', 1.35);
    } else {
      g.state = 'boot';
      document.body.dataset.state = 'boot';
      g.showScreen('boot', '#btn-research');
    }
  };

  Hangar.prototype.publish = function () {
    var w = this.game.world;
    var mission = w.expedition;
    var inRun = this.campaign;
    var theory = this.kind === 'research';
    var wallet = [{
      image: JV.Assets.list['pickup-research'].path,
      text: this.meta.cores + (this.meta.cores === 1 ? ' NÚCLEO' : ' NÚCLEOS')
    }];
    if (inRun) wallet.unshift({ image: JV.Assets.list['pickup-scrap'].path, text: mission.scrap + ' SUCATA' });

    var catalogue = theory ? research.tree : JV.ArkaShop[this.kind];
    var items = catalogue.map(function (item) {
      var level = theory ? this.meta.levels[item.id] : mission.level(item.id);
      var price = theory ? item.cost + level * 2 : mission.price(item.id);
      var balance = theory ? this.meta.cores : mission.scrap;
      var maxed = level >= item.max;
      var label = maxed ? (item.service ? 'Usado' : 'Máximo') : String(price) + (theory ? ' núcleos' : ' sucata');
      if (!maxed && !theory && mission.offers.has(item.id)) label += ' · oferta';
      return {
        id: item.id, name: item.name, desc: item.desc, max: item.max,
        service: item.service, image: JV.Assets.equipmentPath(item),
        level: level, label: label, enabled: !maxed && balance >= price
      };
    }, this);

    this.game.updateView({ hangar: {
      campaign: inRun,
      kind: this.kind,
      title: inRun ? 'Hangar da Arca-07' : 'Pesquisa da Arca-07',
      place: inRun ? 'Docagem após a onda ' + JV.pad(w.wave, 2) : 'Entre expedições',
      lead: inRun ? 'Prepare as duas naves para a próxima onda.' : 'Invista núcleos de pesquisa e escolha como iniciar a próxima missão.',
      depart: inRun ? 'Lançar para a onda ' + JV.pad(w.wave + 1, 2) : 'Voltar ao briefing',
      label: theory ? 'Melhorias permanentes' : categoryNames[this.kind],
      specs: inRun ? 'Arca-07 · Casco ' + Math.ceil(mission.carrier.hull) + '/' + mission.carrier.hullMax +
        ' · Escudo ' + Math.ceil(mission.carrier.shield) + '/' + mission.carrier.shieldMax :
        'Núcleos ganhos ao concluir a primeira docagem e derrotar chefes de setor.',
      doctrine: this.meta.doctrine,
      doctrineHint: research.doctrines[this.meta.doctrine].desc,
      feedback: this.feedback,
      wallet: wallet,
      items: items
    } });
  };

  Hangar.prototype.buy = function (id) {
    var mission = this.game.world.expedition;
    var name;
    if (this.kind === 'research') {
      var node = research.tree.find(function (o) { return o.id === id; });
      if (!node) return;
      var level = this.meta.levels[id], price = node.cost + level * 2;
      if (level >= node.max || this.meta.cores < price) return;
      this.meta.cores -= price;
      this.meta.levels[id]++;
      research.save(this.meta);
      name = node.name + ' patente ' + (level + 1) + '. Válida a partir da próxima expedição.';
    } else {
      if (!mission.buy(this.kind, id)) return;
      var item = JV.ArkaShop[this.kind].find(function (o) { return o.id === id; });
      name = item.name + (item.service ? ' realizada.' : ' instalado.');
    }
    this.game.audio.ensure();
    this.game.audio.sfx('pickup');
    this.feedback = name;
    this.publish();
  };

  JV.Hangar = Hangar;
})();
