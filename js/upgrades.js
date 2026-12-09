/* ÓRION — catálogo de melhorias entre ondas */
(function () {
  'use strict';

  var JV = window.JV;

  var LIST = [
    {
      id: 'chill_rounds', name: 'MUNIÇÃO CRIOGÊNICA', tag: 'ARMA', icon: '✳', color: '#a9eaff', max: 2,
      desc: 'Pulso, Leque e Lança desaceleram hostis comuns ao acertar.',
      levelDesc: ['Pulso, Leque e Lança desaceleram por 1,3 s.', 'Estende o efeito criogênico para 2,1 s.'],
      apply: function (p) { p.chillShots = p.chillShots ? 2.1 : 1.3; }
    },
    {
      id: 'bounce_rounds', name: 'MUNIÇÃO DE RICOCHETE', tag: 'ARMA', icon: '↗', color: '#ffce79', max: 2,
      desc: 'Pulso e Leque saltam para outro inimigo próximo após o impacto.',
      levelDesc: ['Pulso e Leque podem ricochetear uma vez.', 'Pulso e Leque podem ricochetear duas vezes.'],
      apply: function (p) { p.ricochetShots += 1; }
    },
    {
      id: 'thrusters', name: 'PROPULSORES VETORIAIS', tag: 'MOBILIDADE', icon: '»', color: '#4fe3ff', max: 3,
      desc: '+10% de velocidade de voo por nível.',
      apply: function (p) { p.speedMult += 0.1; }
    },
    {
      id: 'dash_core', name: 'CAPACITOR DE IMPULSO', tag: 'MOBILIDADE', icon: 'ϟ', color: '#ffdd78', max: 2,
      desc: '+15 de energia máxima e −12% no tempo de recarga do impulso.',
      apply: function (p) { p.energyMax += 15; p.energy += 15; p.dashRecovery *= 0.88; }
    },
    {
      id: 'weapon_damage', name: 'CALIBRAÇÃO DE DANO', tag: 'ARMA', icon: '✦', color: '#4fe3ff', max: 3,
      desc: '+12% de dano em todas as armas primárias.',
      apply: function (p) { p.damageMult += 0.12; }
    },
    {
      id: 'weapon_tier', name: 'CALIBRAÇÃO DE ARMA', tag: 'ARMA', icon: '✦✦', color: '#ffd166', max: 3,
      desc: 'Aumenta o MK da nave: mais projéteis, cadência e alcance em todos os estilos.',
      levelDesc: [
        'MK2: pulso duplo, leque com 7 tiros e lança dupla.',
        'MK3: pulso triplo, leque com 9 tiros, plasma duplo e arco com mais saltos.',
        'MK4: pulso quádruplo, lança tripla, plasma triplo e arco em cadeia máxima.'
      ],
      apply: function (p) { p.weaponTier = Math.min(4, p.weaponTier + 1); }
    },
    {
      id: 'fire_rate', name: 'CICLO RÁPIDO', tag: 'ARMA', icon: '⟳', color: '#ffb454', max: 2,
      desc: '−10% no intervalo entre disparos e +5% de cadência no overdrive.',
      apply: function (p) { p.fireRateMult *= 0.9; }
    },
    {
      id: 'heat_sink', name: 'DISSIPADOR TÉRMICO', tag: 'SISTEMA', icon: '❄', color: '#79c8ff', max: 2,
      desc: '−18% de calor por disparo e +4/s na dissipação passiva.',
      apply: function (p) { p.heatMult *= 0.82; p.heatDissipation += 4; }
    },
    {
      id: 'ammo', name: 'PAYLOAD EXTRA', tag: 'MUNIÇÃO', icon: '▮', color: '#ffb454', max: 2,
      desc: '+8 mísseis no máximo e +8 unidades agora.',
      apply: function (p) {
        p.maxMissiles += 8;
        p.missiles = Math.min(p.maxMissiles, p.missiles + 8);
      }
    },
    {
      id: 'shield_cap', name: 'CAPACITOR DE ESCUDO', tag: 'DEFESA', icon: '◈', color: '#79c8ff', max: 2,
      desc: '+35 de escudo máximo e +15% de regeneração.',
      apply: function (p) {
        p.shieldMax += 35;
        p.shield = Math.min(p.shieldMax, p.shield + 35);
        p.shieldRegenMult += 0.15;
      }
    },
    {
      id: 'shield_reactive', name: 'ESCUDO REATIVO', tag: 'DEFESA', icon: '✹', color: '#ff4f7b', max: 2,
      desc: 'Ao quebrar, libera uma onda de choque que danifica hostis próximos.',
      apply: function (p) { p.shieldOnBreak += 1; }
    },
    {
      id: 'shield_deflect', name: 'DEFLETOR CINÉTICO', tag: 'DEFESA', icon: '◌', color: '#a8f4ff', max: 2,
      desc: '+12% de chance de defletir projéteis enquanto o escudo estiver ativo.',
      apply: function (p) { p.deflectChance = Math.min(0.45, p.deflectChance + 0.12); }
    },
    {
      id: 'hull_plate', name: 'PLACA DE CASCO', tag: 'DEFESA', icon: '▣', color: '#6dffb0', max: 2,
      desc: '+20 de casco máximo e repara 20 unidades agora.',
      apply: function (p) {
        p.hullMax += 20;
        p.hull = Math.min(p.hullMax, p.hull + 20);
      }
    },
    {
      id: 'drone_combat', name: 'DRONE DE COMBATE', tag: 'DRONE', icon: '▲', color: '#4fe3ff', max: 6,
      desc: 'Um drone aliado orbita a nave e dispara automaticamente no hostil mais próximo.',
      levelDesc: [
        'Nv1: pulso simples a cada 0,68 s.',
        'Nv2: pulso duplo a cada 0,48 s e +dano.',
        'Nv3: plasma triplo em área a cada 0,34 s.'
      ],
      apply: function (p) { p.addOrUpgradeDrone('combat'); }
    },
    {
      id: 'drone_shield', name: 'DRONE DE ESCUDO', tag: 'DRONE', icon: '◇', color: '#79c8ff', max: 6,
      desc: 'Um drone de suporte que acelera a regeneração do escudo continuamente.',
      levelDesc: [
        'Nv1: regenera +4 de escudo/s.',
        'Nv2: +7,2/s e dispara pulso de cobertura.',
        'Nv3: +10,4/s e pulso mais rápido.'
      ],
      apply: function (p) { p.addOrUpgradeDrone('shield'); }
    },
    {
      id: 'drone_repair', name: 'DRONE DE REPARO', tag: 'DRONE', icon: '+', color: '#6dffb0', max: 6,
      desc: 'Um drone que repara o casco lentamente enquanto a nave está viva.',
      levelDesc: [
        'Nv1: repara +0,55 de casco/s.',
        'Nv2: +1,10/s e dispara nanites ofensivos.',
        'Nv3: +1,65/s e nanites mais rápidos.'
      ],
      apply: function (p) { p.addOrUpgradeDrone('repair'); }
    },
    {
      id: 'drone_laser', name: 'DRONE DE LASER', tag: 'DRONE', icon: '↯', color: '#c79bff', max: 6,
      desc: 'Drone que dispara uma lança de fóton perfurante.',
      levelDesc: [
        'Nv1: 1 lança perfurante a cada 1,25 s.',
        'Nv2: 2 lanças a cada 0,95 s.',
        'Nv3: 3 lanças, mais dano e perfuração.'
      ],
      apply: function (p) { p.addOrUpgradeDrone('laser'); }
    },
    {
      id: 'drone_missile', name: 'DRONE DE MÍSSEIS', tag: 'DRONE', icon: '▲', color: '#ffb454', max: 6,
      desc: 'Drone que lança mísseis guiados com dano em área.',
      levelDesc: [
        'Nv1: 1 míssil guiado a cada 2,3 s.',
        'Nv2: 2 mísseis a cada 1,8 s.',
        'Nv3: 3 mísseis com área maior a cada 1,4 s.'
      ],
      apply: function (p) { p.addOrUpgradeDrone('missile'); }
    },
    {
      id: 'drone_collector', name: 'DRONE COLETOR', tag: 'DRONE', icon: '◎', color: '#9a7bff', max: 6,
      desc: 'Drone trator: atrai orbes de XP e aumenta o raio de coleta.',
      levelDesc: [
        'Nv1: raio de coleta 240.',
        'Nv2: raio 330 e atração mais forte.',
        'Nv3: raio 420 e coleta de longo alcance.'
      ],
      apply: function (p) { p.addOrUpgradeDrone('collector'); }
    },
    {
      id: 'xp_boost', name: 'ANÁLISE DE COMBATE', tag: 'SISTEMA', icon: '✦', color: '#9ff2ff', max: 3,
      desc: '+20% de XP por abate. A horda fornece o resto.',
      apply: function (p) { p.xpMult += 0.2; }
    },
    {
      id: 'overdrive_core', name: 'NÚCLEO OVERDRIVE', tag: 'SISTEMA', icon: 'ϟ', color: '#ffb454', max: 2,
      desc: '+25% de carga de overdrive por abate.',
      apply: function (p) { p.overdriveGain += 0.25; }
    },
    {
      id: 'magnet', name: 'CAMPO MAGNÉTICO', tag: 'UTIL', icon: '◎', color: '#c79bff', max: 1,
      desc: '+80% de raio de atração dos coletáveis.',
      apply: function (p) { p.pickupRadius += 80; }
    },
    {
      id: 'repair', name: 'KIT DE REPARO', tag: 'SUPORTE', icon: '+', color: '#6dffb0', max: Infinity,
      desc: 'Repara 30 pontos de casco imediatamente.',
      apply: function (p) { p.hull = Math.min(p.hullMax, p.hull + 30); }
    },
    {
      id: 'restock', name: 'RESERVA DE MÍSSEIS', tag: 'SUPORTE', icon: '▮', color: '#ffb454', max: Infinity,
      desc: 'Recupera até 12 mísseis.',
      apply: function (p) { p.missiles = Math.min(p.maxMissiles, p.missiles + 12); }
    },
    {
      id: 'restore_shield', name: 'CARGA DE ESCUDO', tag: 'SUPORTE', icon: '◈', color: '#79c8ff', max: Infinity,
      desc: 'Recupera até 65 pontos de escudo.',
      apply: function (p) { p.shield = Math.min(p.shieldMax, p.shield + 65); }
    },
    {
      id: 'burst_cell', name: 'CÉLULA DE IMPULSO', tag: 'SUPORTE', icon: '▰', color: '#ffdd78', max: Infinity,
      desc: 'Restaura a energia e libera o próximo impulso.',
      apply: function (p) { p.energy = p.energyMax; p.dashCd = 0; }
    },
    {
      id: 'charge_od', name: 'CARGA DE OVERDRIVE', tag: 'SUPORTE', icon: 'ϟ', color: '#c79bff', max: Infinity,
      desc: 'Adiciona 50 pontos de carga de Overdrive.',
      apply: function (p) { p.overdrive = Math.min(100, p.overdrive + 50); }
    }
  ];

  var DRONES = JV.DroneSupport.registry;
  Object.keys(DRONES).forEach(function (id) {
    var drone = DRONES[id];
    LIST.push({
      id:'drone_' + id, name:('Drone ' + drone[0]).toUpperCase(), tag:'DRONE', icon:'◈', color:drone[2], max:6,
      desc:drone[4], specialty:true,
      apply:function (p) { p.addOrUpgradeDrone(id); }
    });
  });

  LIST.push(
    {id:'reserve_cap', name:'CAPACITOR DE RESERVA', tag:'SISTEMA', icon:'▰', color:'#83e7f0', max:3,
      desc:'+12 de energia máxima e +12% na regeneração de energia.',
      apply:function (p) { p.energyMax += 12; p.energy += 12; p.energyRegen += 0.12; }},
    {id:'hull_lattice', name:'MALHA DE AMORTECIMENTO', tag:'DEFESA', icon:'◇', color:'#9cf6b6', max:3,
      desc:'Absorve 7% do dano que alcançaria o casco.',
      apply:function (p) { p.hullArmor += 0.07; }},
    {id:'phase_cap', name:'RELÉ DE FASE', tag:'DEFESA', icon:'ϟ', color:'#8ad3ff', max:3,
      desc:'Inicia a regeneração do escudo 0,45 s mais cedo.',
      apply:function (p) { p.shieldDelay -= 0.45; }},
    {id:'warhead', name:'OGIVA DE DISPERSÃO', tag:'MUNIÇÃO', icon:'✦', color:'#ffb275', max:3,
      desc:'Mísseis causam +12 de dano e têm +12 de raio de explosão.',
      apply:function (p) { p.missilePower++; }},
    {id:'burner', name:'INJETOR OVERDRIVE', tag:'SISTEMA', icon:'↟', color:'#ffd078', max:3,
      desc:'+1,5 s de duração do Overdrive.',
      apply:function (p) { p.odMax += 1.5; }},
    {id:'medbay', name:'ESTABILIZADOR DE COMBATE', tag:'SUPORTE', icon:'+', color:'#a2f5cf', max:3,
      desc:'Recupera 6 pontos de casco por patente ao concluir uma onda.',
      apply:function (p) { p.serviceHull += 6; }},
    {id:'plasma_cache', name:'CAPACITOR DE SUPERNOVA', tag:'ARMA', icon:'✧', color:'#88ffc0', max:2, requires:'plasma',
      desc:'O super de Plasma carrega com um disparo a menos.',
      apply:function (p) { p.plasmaCapacity++; }}
  );

  JV.UPGRADES = LIST;

  var ONBOARD = new Set([
    'thrusters', 'dash_core', 'weapon_damage', 'weapon_tier', 'fire_rate', 'heat_sink',
    'ammo', 'shield_cap', 'hull_plate', 'repair', 'restock', 'restore_shield', 'burst_cell', 'charge_od'
  ]);
  var AMPLIFIERS = [
    ['pulse', 'PULSO'], ['spread', 'LEQUE'], ['lance', 'LANÇA'], ['plasma', 'PLASMA'], ['arc', 'ARCO']
  ].map(function (entry) {
    return {
      id: 'amplifier_' + entry[0], weapon: entry[0], name: 'AMPLIFICADOR DE ' + entry[1], tag: 'ARMA',
      icon: '✦', color: JV.SuperWeapons.specs[entry[0]].color, max: 3,
      desc: '+18% de dano base neste módulo e no especial dele.'
    };
  });
  var PROTOTYPES = [
    {
      id: 'experimental_hull', name: 'BLINDAGEM EXP.', tag: 'DEFESA', icon: '▣', color: '#6dffb0', max: 2,
      desc: '+8 de casco máximo e recupera 8 pontos de casco.',
      apply: function (p) { p.hullMax += 8; p.hull = Math.min(p.hullMax, p.hull + 8); }
    },
    {
      id: 'experimental_coil', name: 'BOBINA EXP.', tag: 'ARMA', icon: '✦', color: '#ffb454', max: 2,
      desc: '+4% de dano em todas as armas primárias.',
      apply: function (p) { p.damageMult += 0.04; }
    }
  ];

  JV.upgradeLevel = function (player, upgrade) {
    if (upgrade.tag !== 'DRONE') return player.upgradeCounts[upgrade.id] || 0;
    var drone = player.getDrone(upgrade.id.slice(6));
    return drone ? drone.level : 0;
  };

  JV.pickUpgrades = function (player) {
    var pool = LIST.filter(function (u) { return !u.requires || player.weapons[u.requires]; })
      .concat(AMPLIFIERS.filter(function (u) { return player.weapons[u.weapon]; }));
    var nextPrototypes = PROTOTYPES.map(function (base) {
      var serial = 1;
      var card;
      do {
        card = Object.assign({}, base, { id: base.id + '_' + serial, name: base.name + ' ' + serial });
        if (player.upgradeCounts[card.id]) pool.push(card);
        serial++;
      } while (player.upgradeCounts[card.id]);
      return card;
    });
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var swap = pool[i]; pool[i] = pool[j]; pool[j] = swap;
    }

    var owned = [], fresh = [];
    pool.forEach(function (u) {
      var level = JV.upgradeLevel(player, u);
      if (level >= u.max) return;
      (u.weapon || level > 0 || ONBOARD.has(u.id) ? owned : fresh).push(u);
    });
    var novel = fresh.concat(nextPrototypes).slice(0, 2);
    if (!player.drones.length && !novel.some(function (u) { return u.tag === 'DRONE'; })) {
      var drone = fresh.find(function (u) { return u.tag === 'DRONE'; });
      if (drone) novel[1] = drone;
    }
    var installed = owned.slice(0, 3);
    function carried(u) { return u.weapon || u.tag === 'DRONE'; }
    if (!installed.some(carried)) {
      var carriedUpgrade = owned.find(carried);
      if (carriedUpgrade) installed[2] = carriedUpgrade;
    }
    return installed.concat(novel);
  };
})();
