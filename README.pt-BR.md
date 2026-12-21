# ÓRION // Protocolo de Interceptação

Jogo de nave 2D com interface em React, combate em Canvas 2D e trilha sintetizada com Web Audio. As 15 frotas têm sprites próprios.

[Jogar no navegador](https://orion-sigma-taupe.vercel.app/) · [English](README.md)

![Gameplay do ÓRION — nave, drone e HUD em combate](docs/screens/gameplay.png)

## Jogar

Use Node.js 20.19 ou 22.12 em diante. No Windows, `JOGAR.cmd` instala as dependências na primeira execução e abre o jogo no navegador. Também dá para iniciar pelo terminal.

```sh
npm ci
npm run dev
```

Para validar a compilação de produção, execute `npm run build` e `npm run preview`. O build inclui as artes em `dist/` e roda em um servidor estático. O recorde, a personalização e a pesquisa da Arca-07 são salvos no armazenamento local do navegador.

## Controles

| Ação | Entrada |
|---|---|
| Vetorizar | `W A S D` ou setas |
| Mirar | **automática por padrão**; `T` alterna automática/manual |
| Disparar | automático com alvo travado; `Espaço` ou clique também dispara |
| Impulso com i-frame | `Shift` |
| Mísseis guiados | `E` ou botão direito |
| Purga térmica manual | `R` |
| Overdrive | `Q` |
| Alternar HUD compacto / completo | `H` |
| Pausar | `Esc` ou `P` |
| Áudio | `M` |
| Reiniciar / confirmar | `Enter` |

No celular, arraste no campo para mover com o joystick flutuante. Use o outro polegar para Impulso, Míssil, Purga e Overdrive. A mira e o disparo são automáticos, e as opções de som e HUD ficam na pausa. Na tela de melhoria, toque no card ou pressione 1–5 no teclado.

## Sistemas de combate

- **Mira automática**: por padrão a nave trava no hostil mais próximo e dispara sozinha quando há alvo. `T` alterna para mira manual no mouse; o cursor some no modo automático.
- **Casco** não regenera sozinho, mas pode ser reparado por drone, kit ou placa. **Escudo** regenera após 3,4 s sem dano e pode ganhar defletor/onda reativa. **Energia** alimenta o impulso.
- **Térmica**: o canhão esquenta e trava em 100%; agora dissipa mais rápido, tem aviso em 75%, anel térmico ao redor da nave e **purga manual em `R`**. A purga alivia 42 pontos durante o superaquecimento e libera o canhão.
- **Ataques acumuláveis**: a nave parte com um tiro básico. Pulso, Leque, Lança, Plasma e Arco caem em sequência nos abates 1, 7, 16, 29 e 45. Cada módulo coletado permanece instalado e dispara junto com os demais, na própria cadência. Criogenia e ricochete podem ser instalados como melhorias.
- **MK da nave**: a carta `CALIBRAÇÃO DE ARMA` sobe o MK de 1 a 4 e melhora todos os estilos: mais projéteis, dano, perfuração e saltos do arco. A nave mostra pods extras conforme o MK.
- **Mísseis**: dano em área, busca o alvo mais próximo, começam em **12/24** e sobem com `PAYLOAD EXTRA`; caixas de munição dão +8.
- **Impulso**: 0,16 s de deslocamento com invulnerabilidade curta; custa 30 de energia.
- **Overdrive**: carrega com abates; 7 s de cadência e dano elevados.
- **Horda contínua**: formações maiores entram pelas bordas visíveis, com reforços mais frequentes. O limite simultâneo é de 280 hostis e portais pendentes.
- **15 drones aliados**: combate, escudo, reparo, laser, mísseis, coletor, criogênico, antiprojetil, fabricante, demolidor, minador, sincronizador, gravitacional, termorregulador e holográfico. Cada tipo tem função, silhueta e seis níveis. O XP coletado também evolui os drones. Com a bateria vazia, eles voam até o convés da Arca-07, interrompem o suporte enquanto recarregam e voltam automaticamente. A Oficina de campanha acelera a recarga. Uma Arca avariada deixa os drones aguardando antes de pousar.
- **Arena ampliada**: pelo menos 2,15× a largura e 1,9× a altura da tela (3.440×1.710 em 1600×900), com mínimos adicionais para telas pequenas e a câmera seguindo a nave.
- **XP, bônus e níveis**: abates rendem o dobro de XP. Orbes, bônus e módulos permanecem no campo até a coleta. Ao limpar a onda, a nave recolhe toda a carga restante antes da próxima horda. Cada nível oferece três melhorias de itens instalados e duas opções de itens novos.
- **15 raças**: cada setor tem seis modelos comuns, dois minibosses e um chefe com identidade visual própria. Os minibosses entram na segunda e na quarta onda do setor, e o chefe entra na quinta. São 75 ondas para conhecer as 15 frotas. A horda continua em ciclos.
- **Durabilidade visível**: inimigos pesados e elites têm uma camada de **armadura** (barra âmbar) acima do casco, com números de dano flutuantes.
- **Combo**: abates em sequência multiplicam a pontuação (até ×3).
- **Diretor adaptativo**: se o Senhor vai bem, a pressão sobe; se o casco está crítico, o sistema alivia — e comenta.
- **Supers automáticos**: Pulso dispara uma nova radial a cada 24 rajadas, Leque cobre a frente a cada 12, Lança corta em linha a cada 9, Plasma solta um núcleo explosivo a cada 7 e Arco libera uma tempestade em cadeia a cada 6. Cada arma tem seu próprio contador no HUD.
- **Personalização**: ajuste a cor, a blindagem e o perfil de voo no briefing. O casco recebe novas peças nos níveis 4, 8, 13 e 19. O acabamento escolhido também aparece na blindagem dos drones.

## Expedições e hangar

- A **Arca-07** mantém formação no canto superior direito do campo, combate automaticamente e lança caças que retornam ao convés. Ela tem escudo e casco próprios, absorve tiros hostis que acertarem seu casco e pode ficar avariada até a docagem.
- Depois da **onda 2** e de cada chefe de setor, a recuperação de loot e as escolhas de XP são concluídas antes de abrir o hangar. Lance pela tela para seguir viagem.
- **Sucata** de ondas e abates financia melhorias durante a missão. No Interceptor, instale blindagem, escudo, canhões, reator ou melhorias de drones. Na Arca, instale torres, canhão de trilho, torpedos, escudo, defesa de ponto e suporte. Cada docagem oferece descontos em três instalações disponíveis.
- **Núcleos** ganhos na onda 2 e contra chefes ficam salvos entre partidas. Invista em casco, escudo da Arca ou sucata por onda em **Pesquisa da Arca-07** no briefing. A doutrina de entrada altera os recursos iniciais da próxima missão.
- O **cockpit do capitão André Vale** mostra o piloto, o para-brisa, a velocidade e o estado da Arca. O rosto no centro do painel reage no instante de cada impacto recebido e se vira na direção do atacante. Os ferimentos e as trincas do vidro acompanham sete estados de dano ao casco. A revisão de emergência no hangar troca o para-brisa e recupera o casco.
- As opções de nível continuam em três melhorias instaladas e dois itens novos. Entre as novidades estão ogivas dispersoras, malha de amortecimento, injetor de Overdrive e recarga mais rápida do super de Plasma.

## Estrutura

```
index.html          entrada da aplicação
src/                componentes React, telas, controles e adaptação ao motor
vite.config.js      compilação e inclusão dos sprites na distribuição
css/hud.css         interface e camadas de CRT
css/mobile.css      HUD de combate e telas para toque
js/util.js          matemática, input, pool e persistência
js/assets.js        carregador de sprites com fallback procedural
js/audio.js         síntese de SFX e trilha procedural
js/fx.js            nebulosa, estrelas, destroços, partículas e shake
js/entities.js      jogador, projéteis, coletáveis e portais
js/drones.js        drones aliados, evolução e recarga
js/enemies.js       drone, interceptor, bombardeiro e torreta
js/enemies-extra.js enxame, cuspidor, investidor e parasita reparador
js/boss.js          Nó de Comando e suas fases
js/upgrades.js      catálogo de melhorias
js/world.js         hordas, XP, colisões, diretor e desenho do campo
js/hud.js           atualização da telemetria e desenho do radar
js/main.js          estados, loop fixo, resize e atalhos
assets/             pinturas, sprites, frotas, ícones e fontes do jogo
tools/              geradores reprodutíveis de placeholders e assets v4
qa/                 capturas e folhas de contato da validação visual
```

## Arte

Os 15 sprites base, os 10 de horda/drones e os 16 do pacote v4 estão em `assets/` e são carregados por `js/assets.js`:

- Jogador, drone, interceptor, bombardeiro, torreta e núcleo do chefe.
- Fundo pintado 1920×1080, quatro tokens de coleta e três projéteis.
- Flash de explosão usado como overlay aditivo.
- **Novos**: enxame, cuspidor, investidor, parasita reparador e seis drones aliados (combate, escudo, reparo, laser, mísseis e coletor), em arte pintada sobre os prompts v3.
- Todos os PNGs têm alpha 0 nas bordas (exceto o fundo) e foram medidos em `assets/manifest.json`.
- O gerador de placeholders fica em `tools/gerar-sprites-horda.py` e escreve em `tools/placeholders/`; ele não sobrescreve a arte final em `assets/`.

Se um arquivo faltar ou falhar ao carregar, o desenho procedural antigo assume no lugar sem quebrar a partida. A nave e os inimigos são rotacionados pelo ângulo de mira; o pulso do jogador foi espelhado para apontar para a direita. O fundo pintado substitui a nebulosa procedural; estrelas, destroços, partículas, escudo e feixes continuam em código.

O pacote v2 (`PROMPTS-CODEX-v2.txt`) traz cinco opcionais: projétil de leque, lança de fóton, drone aliado genérico, caixa de munição e impacto de escudo. O pacote v3 (`PROMPTS-CODEX-v3.txt`) traz dez prompts para substituir por arte pintada os seis drones aliados e os quatro inimigos novos. O pacote v4 (`PROMPTS-CODEX-v4.txt`) cobre as cinco naves por estilo de arma, cinco ícones de HUD, o projétil de plasma, o impacto do arco e quatro camadas de parallax. Todos entram automaticamente ao salvar em `assets/`; os que faltarem usam o fallback procedural. O HUD inicia compacto; `H` alterna para completo e a preferência fica salva.

## Notas técnicas

- Loop fixo de 1/60 com acumulador (máx. 4 passos), render separado.
- Resize apenas marca uma flag; dimensões e DPR são aplicados no frame seguinte.
- Canvas com área reservada, `contain: layout style paint` e DPR limitado a 2.
- Pausa automática ao trocar de aba; botões visíveis de pausa e áudio (WCAG 2.2.2).
- `prefers-reduced-motion` reduz shake e partículas; anúncios usam região `aria-live` fora do HUD decorativo.
- Zero `eval`, zero dependências de rede.

## QA executado

- Chrome real em 1600×900 (janela redimensionada e DPR 1): HUD compacto sem sobreposição, nave em 84 px, seis drones visíveis e faixa de armas/XP legível.
- Horda medida: **103 inimigos simultâneos a 75 FPS**; onda 12 com todos os oito tipos (`swarm`, `drone`, `interceptor`, `spitter`, `charger`, `healer`, `bomber`, `turret`).
- Início, disparo, dano de escudo e casco, coleta, pausa, retomada, chefe nas fases 2 e 3, morte do chefe, game over, reinício e volta ao briefing.
- **Pós-chefe**: matar o Nó de Comando fecha a onda, entrega XP, abre a(s) escolha(s) de nível e inicia a onda seguinte (onda 6 confirmada), sem game over artificial.
- **Correção do congelamento pós-chefe**: quando o chefe morria dentro de `World.collide`, `clearEnemyBullets` removia itens do array de projéteis durante a iteração e o loop lia um item `undefined` (`b.dead`). Agora os projéteis são marcados como mortos e removidos no fim do update; a colisão ignora itens nulos. Teste de combate real: onda 5 → SETOR LIMPO → onda 6 ativa, `errors: []`.
- `H` alterna compacto/completo e grava `orion.hud`; o compacto é o padrão.
- Térmica: fogo contínuo leva ~6 s para 100%, anel no campo mostra o percentual, `R` purga 42 pontos e libera o canhão; aviso em 75%.
- XP: orbes coletados, barra e nível atualizados; `addXp` abre a tela `SUBA DE NÍVEL` e o jogo retorna ao estado `playing` após a escolha.
- **Mira automática**: alvo travado no hostil mais próximo; tiro primário automático com alvo (8–12 disparos observados sem input); `T` alterna manual/automático e o cursor some no modo automático.
- **Drone garantido**: sem drones, a primeira tela de nível inclui um card `DRONE`; selecionar `DRONE DE COMBATE` fez `DRONES 1` e o drone apareceu no campo. Os seis tipos simultâneos foram confirmados a 74–75 FPS.
- Armas: `fireSpread()` gera 5–9 projéteis; `fireLance()` gera 1–3 lanças com perfuração; plasma tem splash e o arco acerta em cadeia.
- Drones: seis tipos simultâneos; níveis 1–3; `DRONES 6 · NV 18` no HUD; escudo, casco e coleta de XP observados.
- Durabilidade: bombardeiro com armadura 28→14 e torreta 24→16 após dano; barra âmbar acima do casco.
- Carga em `file://`: 41/46 assets carregados (15 base + 10 drones/inimigos + 16 do pacote v4), 5 opcionais antigos ausentes entram no fallback procedural sem erro.
- **Armas novas**: plasma gera orbes com splash; arco gera cadeia instantânea e desenha o raio; `weaponTier` 1–4 muda contagem/dano/perfuração; HUD mostra `ARMA ... MK`.
- **Drones nível 3**: combate vira plasma triplo, laser vira três lanças, mísseis viram três unidades; `DRONES 6 · NV 18` no HUD.
- **Mapa/câmera**: 2.480×1.260 em 1600×900; câmera segue a nave; quatro camadas de parallax carregadas; movimento de câmera de 440→833 px validado.
- Console limpo (`window.__errors` vazio) em todos os fluxos testados.
- Diagnóstico exposto em `window.__JARVIS__.stats()` / `debug()` para inspeção.

## Arte raster em jogo

As pranchas originais foram geradas com ImageGen e recortadas em PNGs RGBA individuais em `assets/art/`. Cada uma das 15 raças tem nove pinturas exclusivas em `assets/art/fleets/`. O conjunto inclui os 15 drones, seis versões do Interceptor, um caça da Arca, todos os coletáveis e módulos de arma e os ícones das melhorias e da pesquisa. O jogo carrega as frotas por setor.
