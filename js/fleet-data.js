/* ÓRION — espécies e ordens de batalha */
(function () {
  'use strict';

  var JV = window.JV;
  var roles = ['scout', 'raider', 'lancer', 'rammer', 'support', 'carrier', 'warden', 'hunter', 'boss'];
  var records = [
    ['Ferronitas', '#a34d44', '#251826', '#ff9660', 'forge', .94, 1.16, 1.02, 'fan',
      [[74,0],[42,13],[32,31],[1,27],[-19,49],[-60,43],[-67,20],[-52,9],[-59,0]],
      'Faísca|Bigorna|Forja|Malho|Rebite|Fundição|Crivo Rubro|Martelo Primevo|Coração da Forja'],
    ['Vesperídeos', '#8a5b91', '#1b1530', '#ff83e3', 'sail', 1.22, .87, .92, 'fork',
      [[69,0],[25,17],[-4,24],[-24,59],[-48,52],[-32,21],[-66,29],[-72,10],[-55,0]],
      'Vésper|Asa Oca|Agulha Noctil|Garra do Ocaso|Ninho|Casulo|Manto do Ocaso|Fenda Noturna|Matriarca Vesperal'],
    ['Nacreanos', '#75a6a6', '#173546', '#c4fff1', 'shell', .90, 1.13, 1.14, 'orbit',
      [[68,0],[53,21],[29,42],[-3,52],[-33,45],[-63,31],[-74,14],[-57,0]],
      'Espuma|Náutilo|Estilete Abissal|Maré|Madrepérola|Recife|Vigia Batial|Onda Partida|Coroa Abissal'],
    ['Helióforos', '#b87e37', '#43272a', '#fff27e', 'ray', 1.03, 1.03, .92, 'fan',
      [[78,0],[42,15],[40,34],[9,26],[-1,54],[-17,31],[-54,51],[-68,22],[-54,0]],
      'Fóton|Aurora|Raio Solar|Prominência|Halo Vivo|Helióstato|Sol de Guarda|Periélio|Arconte Solar'],
    ['Keraquins', '#5a8748', '#253229', '#c6ff73', 'thorn', 1.14, .91, 1.00, 'dart',
      [[79,0],[45,12],[34,29],[8,17],[-25,56],[-22,32],[-64,39],[-43,14],[-67,0]],
      'Espinho|Vagem|Flecha Verde|Estaca|Seiva|Canópia|Espora Real|Gume de Jade|A Grande Drusa'],
    ['Micélio de Vhal', '#845278', '#351b35', '#ffc8a6', 'gill', .84, 1.15, 1.13, 'orbit',
      [[65,0],[59,33],[34,45],[18,32],[-2,51],[-33,45],[-52,26],[-73,30],[-63,0]],
      'Esporo|Hifa|Estilete Vhal|Trama|Nódulo|Frutificação|Bolsa-Mãe|Véu de Hifas|Vhal Profundo'],
    ['Ígneos de Ruum', '#bd5540', '#462829', '#ffc369', 'vent', 1.13, .98, .88, 'fork',
      [[75,0],[46,19],[16,13],[22,48],[-5,43],[-22,26],[-33,47],[-68,32],[-74,0]],
      'Brasa|Fornalha|Escória|Ruptura|Cadinho|Caldeira|Câmara Magmática|Dente de Lava|Suserano de Ruum'],
    ['Sílex', '#948b78', '#343242', '#f6d5ac', 'slab', .84, 1.23, 1.20, 'dart',
      [[69,0],[65,24],[34,25],[23,47],[-28,44],[-28,34],[-69,32],[-76,15],[-64,0]],
      'Lascado|Estrato|Obsidiana|Aríete|Marco|Dólmen|Mesa de Pedra|Falha Continental|O Grande Monólito'],
    ['Nimbari', '#568ea0', '#1a354f', '#9deaff', 'cloud', 1.10, .92, .97, 'fan',
      [[74,0],[48,22],[29,26],[11,18],[-8,49],[-36,53],[-63,31],[-54,14],[-72,0]],
      'Sopro|Nimbo|Cisalha|Rajada|Vórtice|Corrente Alta|Cúpula da Tempestade|Ponta do Ciclone|Olho de Nimbra'],
    ['Velários', '#7779b0', '#202a4d', '#d1d9ff', 'cloth', 1.02, .96, 1.11, 'orbit',
      [[67,0],[32,26],[17,48],[-12,57],[-40,46],[-35,26],[-73,37],[-69,18],[-47,0]],
      'Lenço|Flâmula|Mastro|Lâmina Dobrada|Véu|Vela de Carga|Estandarte Mudo|Proa Fantasma|Dossel do Vazio'],
    ['Tessélides', '#a98359', '#2e233a', '#8fffe1', 'tile', 1.00, 1.08, .95, 'fork',
      [[77,0],[57,18],[32,18],[32,38],[8,46],[-15,32],[-38,48],[-64,37],[-70,0]],
      'Téssera|Mosaico|Diagonal|Marco Falso|Azulejo|Retícula|Bastião Fractal|Soma Assimétrica|Poliedro Vivo'],
    ['Órficos', '#704c91', '#281943', '#eab9ff', 'string', .98, .94, 1.03, 'dart',
      [[74,0],[59,7],[32,26],[12,46],[-6,47],[-5,26],[-39,49],[-62,20],[-66,0]],
      'Eco|Intervalo|Uníssono|Dissonância|Coro|Órgão Orbital|Acorde Maior|Limiar de Fase|Ressonância Ômega'],
    ['Umbrenos', '#574861', '#21162f', '#ff77a6', 'eye', 1.15, 1.00, .88, 'fork',
      [[75,0],[36,17],[8,46],[-12,55],[-25,34],[-35,43],[-63,50],[-55,17],[-75,0]],
      'Sombra|Penumbra|Fio Sombrio|Mordida|Vulto|Eclipse|Olho Escuro|Ferro Noturno|Regente da Umbra'],
    ['Coralinos', '#a7605b', '#42293b', '#adf8a2', 'coral', .96, 1.17, .94, 'orbit',
      [[62,0],[58,24],[43,21],[29,46],[9,36],[-3,60],[-20,44],[-52,47],[-68,25],[-54,0]],
      'Pólipo|Medusa|Lança Calcária|Banco de Corais|Anêmona|Colônia|Esqueleto-Rosa|Ferrão Imperial|Coral Ancestral'],
    ['Axiônidas', '#629798', '#163840', '#f3ffbb', 'axis', 1.08, 1.18, .86, 'dart',
      [[80,0],[51,8],[33,17],[14,36],[-8,31],[-31,54],[-47,35],[-73,32],[-62,13],[-68,0]],
      'Ponto|Vetor|Segmento|Normal|Interseção|Matriz|Vértice Infinito|Operador Nulo|Axioma Final']
  ];

  JV.FleetRoles = roles;
  JV.Fleets = records.map(function (entry, id) {
    var names = {};
    var list = entry[10].split('|');
    roles.forEach(function (role, index) { names[role] = list[index]; });
    return {
      id: id, name: entry[0], armor: entry[1], dark: entry[2], light: entry[3],
      motif: entry[4], speed: entry[5], toughness: entry[6], cadence: entry[7],
      shot: entry[8], hull: entry[9], ships: names, beams: 3 + id % 4
    };
  });

  JV.fleetForWave = function (wave) {
    var sector = Math.floor((Math.max(1, wave) - 1) / 5);
    return JV.Fleets[sector % JV.Fleets.length];
  };
})();
