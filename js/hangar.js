/* ÓRION — docagem e pesquisa da Arca-07 */
(function () {
  'use strict';

  var JV = window.JV;
  var research = JV.ArkaResearch;
  var categoryNames = {ship:'Interceptor', carrier:'Arca-07', research:'Pesquisa'};

  function Hangar(game) {
    this.game = game;
    this.meta = game.research;
    this.root = document.getElementById('screen-hangar');
    this.title = document.getElementById('hangar-title');
    this.place = document.getElementById('hangar-place');
    this.lead = document.getElementById('hangar-lead');
    this.wallet = document.getElementById('hangar-wallet');
    this.details = document.getElementById('hangar-specs');
    this.options = document.getElementById('hangar-options');
    this.category = document.getElementById('hangar-tabs');
    this.label = document.getElementById('hangar-items-title');
    this.doctrineBox = document.getElementById('hangar-doctrine');
    this.doctrine = document.getElementById('doctrine');
    this.doctrineHint = document.getElementById('doctrine-desc');
    this.depart = document.getElementById('hangar-depart');
    this.feedback = document.getElementById('hangar-feedback');
    this.campaign = false;
    this.kind = 'ship';

    var self = this;
    this.category.addEventListener('click', function (e) {
      var button = e.target.closest('button[data-bay]');
      if (!button) return;
      self.kind = button.dataset.bay;
      self.render();
    });
    this.options.addEventListener('click', function (e) {
      var button = e.target.closest('button[data-buy]');
      if (!button || button.getAttribute('aria-disabled') === 'true') return;
      self.buy(button.dataset.buy);
    });
    this.depart.addEventListener('click', function () { self.close(); });
    this.root.addEventListener('cancel', function (e) { e.preventDefault(); self.close(); });
    this.doctrine.addEventListener('change', function () {
      self.meta.doctrine = self.doctrine.value;
      research.save(self.meta);
      self.doctrineHint.textContent = research.doctrines[self.meta.doctrine].desc;
      self.feedback.textContent = 'Perfil de partida salvo.';
    });
    document.getElementById('btn-research').addEventListener('click', function () { self.open(false); });
  }

  Hangar.prototype.open = function (campaign) {
    var g = this.game;
    if (campaign ? g.state !== 'playing' || g.world.waveState !== 'docked' : g.state !== 'boot') return;
    this.campaign = campaign;
    this.kind = campaign ? 'ship' : 'research';
    g.state = campaign ? 'hangar' : 'research';
    document.body.dataset.state = g.state;
    g.audio.duck(true);
    g.showScreen('hangar');
    this.feedback.textContent = '';
    this.render();
    this.root.showModal();
    this.title.focus({preventScroll:true});
  };

  Hangar.prototype.close = function () {
    var g = this.game;
    if (g.state !== 'hangar' && g.state !== 'research') return;
    this.root.close();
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
      g.canvas.focus({preventScroll:true});
      g.hud.announce('LANÇAMENTO AUTORIZADO', 'ONDA ' + JV.pad(g.world.wave + 1, 2), 'good', 1.35);
    } else {
      g.state = 'boot';
      document.body.dataset.state = 'boot';
      g.showScreen('boot');
      document.getElementById('btn-research').focus({preventScroll:true});
    }
  };

  Hangar.prototype.render = function () {
    var w = this.game.world;
    var mission = w.expedition;
    var inRun = this.campaign;
    this.title.textContent = inRun ? 'Hangar da Arca-07' : 'Pesquisa da Arca-07';
    this.place.textContent = inRun ? 'Docagem após a onda ' + JV.pad(w.wave, 2) : 'Entre expedições';
    this.lead.textContent = inRun ? 'Prepare as duas naves para a próxima onda.' : 'Invista núcleos de pesquisa e escolha como iniciar a próxima missão.';
    this.depart.textContent = inRun ? 'Lançar para a onda ' + JV.pad(w.wave + 1, 2) : 'Voltar ao briefing';
    var wallet = this.meta.cores + (this.meta.cores === 1 ? ' NÚCLEO' : ' NÚCLEOS');
    var counts = inRun ? [['pickup-scrap', mission.scrap + ' SUCATA'], ['pickup-research', wallet]] : [['pickup-research', wallet]];
    this.wallet.replaceChildren.apply(this.wallet, counts.map(function (entry) {
      var count = document.createElement('span');
      var icon = document.createElement('img');
      icon.width = icon.height = 22;
      icon.alt = '';
      icon.src = JV.Assets.list[entry[0]].path;
      count.append(icon, entry[1]);
      return count;
    }));
    this.category.hidden = !inRun;
    this.category.querySelectorAll('button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.bay === this.kind));
    }, this);
    this.label.textContent = this.kind === 'research' ? 'Melhorias permanentes' : categoryNames[this.kind];
    this.details.textContent = inRun ? 'Arca-07 · Casco ' + Math.ceil(mission.carrier.hull) + '/' + mission.carrier.hullMax +
      ' · Escudo ' + Math.ceil(mission.carrier.shield) + '/' + mission.carrier.shieldMax : 'Núcleos ganhos ao concluir a primeira docagem e derrotar chefes de setor.';
    this.doctrineBox.hidden = this.kind !== 'research';
    this.doctrine.value = this.meta.doctrine;
    this.doctrineHint.textContent = research.doctrines[this.meta.doctrine].desc;

    var catalogue = this.kind === 'research' ? research.tree : JV.ArkaShop[this.kind];
    var items = catalogue.map(function (item) {
      var theory = this.kind === 'research';
      var level = theory ? this.meta.levels[item.id] : mission.level(item.id);
      var price = theory ? item.cost + level * 2 : mission.price(item.id);
      var balance = theory ? this.meta.cores : mission.scrap;
      var maxed = level >= item.max;
      var label = maxed ? (item.service ? 'Usado' : 'Máximo') : String(price) + (theory ? ' núcleos' : ' sucata');
      if (!maxed && !theory && mission.offers.has(item.id)) label += ' · oferta';
      return this.row(item, level, label, !maxed && balance >= price);
    }, this);
    this.options.replaceChildren.apply(this.options, items);
  };

  Hangar.prototype.row = function (item, level, label, enabled) {
    var li = document.createElement('li');
    var illustration = document.createElement('img');
    illustration.className = 'hangar-item-art';
    illustration.width = illustration.height = 34;
    illustration.alt = '';
    illustration.decoding = 'async';
    illustration.src = JV.Assets.equipmentPath(item);
    var text = document.createElement('div');
    var title = document.createElement('h4');
    var description = document.createElement('p');
    var button = document.createElement('button');
    var rank = document.createElement('small');
    title.textContent = item.name;
    title.id = 'bay-name-' + item.id;
    description.textContent = item.desc;
    description.id = 'bay-desc-' + item.id;
    button.type = 'button';
    button.dataset.buy = item.id;
    button.textContent = label;
    button.id = 'bay-buy-' + item.id;
    button.setAttribute('aria-labelledby', title.id + ' ' + button.id);
    button.setAttribute('aria-describedby', description.id);
    button.setAttribute('aria-disabled', String(!enabled));
    if (!item.service) {
      rank.textContent = 'NÍVEL ' + level + '/' + item.max;
      title.append(' ', rank);
    }
    text.append(title, description);
    li.append(illustration, text, button);
    return li;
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
    this.render();
    document.getElementById('bay-buy-' + id).focus({preventScroll:true});
    this.feedback.textContent = name;
  };

  JV.Hangar = Hangar;
})();
