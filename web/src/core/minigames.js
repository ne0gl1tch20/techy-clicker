import { NEW_ARCADE_GAMES, createArcadeRun, applyArcadeAction, startSignalInput, validateArcadeCompletion, getUnlockedArcadeStage, getArcadeMedal } from './arcade-games.js';
import { t } from './i18n.js';
import { create2048State, move2048, createGuessNumberState, submitNumberGuess, createDinoState, jumpDino, stepDino } from '../minigames/arcade-extra.js';
const GAMES = [
  { id: 'gem-rush', name: 'Gem Rush', icon: '💎', description: 'Grab the gems. Avoid the unstable shards.', hint: 'Build a streak for bonus points.' },
  { id: 'number-sprint', name: 'Number Sprint', icon: '∑', description: 'Solve quick equations before the clock runs out.', hint: 'Correct answers build a combo. Wrong answers cost time.' },
  { id: 'reaction-strike', name: 'Reaction Strike', icon: '⚡', description: 'Wait for the signal, then strike fast.', hint: 'Early taps are false starts. Five rounds.' },
  { id: 'memory-grid', name: 'Memory Grid', icon: '▦', description: 'Memorize the sequence and repeat it.', hint: 'Each successful round adds another tile.' },
  { id: 'crystal-breaker', name: 'Crystal Breaker', icon: '◇', description: 'Track the falling crystal and catch its lane.', hint: 'The crystal accelerates as your score rises.' },
  { id: '2048', name: '2048', icon: '▦', description: 'Slide, merge and build your way to the 2048 tile.', hint: 'Use swipes or the arrow controls. Every move spawns a new tile.' },
  { id: 'guess-number', name: 'Guess the Number', icon: '？', description: 'Crack the hidden number before your attempts run out.', hint: 'Correct guesses build a streak. Faster, longer streaks score more.' },
  { id: 'dino-run', name: 'Dino Run', icon: 'DINO', description: 'Jump over obstacles and survive the endless run.', hint: 'Tap JUMP or use Space. Your distance becomes your score.' },
  ...NEW_ARCADE_GAMES
];
export const ARCADE_GAME_IDS = GAMES.map(game => game.id);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function formatMinigameActiveTime(activeSeconds) {
  const total = Math.max(0, Math.floor(Number(activeSeconds) || 0));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function calculateMinigameGemReward(score, activeSeconds, testMode = false) {
  if (testMode) return 0;
  const points = Math.max(0, Math.floor(Number(score) || 0));
  const seconds = clamp(Math.floor(Number(activeSeconds) || 0), 0, 300);
  return clamp(Math.floor(seconds / 20) + Math.floor(points / 80), 0, 25);
}

export function getMinigameDifficulty(stage = 1) {
  const level = clamp(Math.floor(Number(stage) || 1), 1, 20);
  return {
    stage: level,
    gemTrapChance: clamp(0.2 + (level - 1) * 0.01, 0.2, 0.39),
    numberBonusLevel: Math.floor((level - 1) * 12 / 50),
    reactionWaitMin: Math.max(480, 900 - (level - 1) * 20),
    reactionWaitRange: Math.max(760, 2400 - (level - 1) * 55),
    memoryStartingLength: 1 + Math.floor((level - 1) / 5),
    crystalInitialSpeed: Math.min(1.6, 1 + (level - 1) * 0.03)
  };
}

export function getMinigameMistakeCount(game) {
  return Math.max(0, Math.floor(Number(game?.mistakes) || 0), Math.floor(Number(game?.engine?.mistakes) || 0));
}
const random = max => Math.floor(Math.random() * max);
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const MINIGAME_SCENE_LOADERS = {
  'gem-rush': () => import('../minigames/gem-rush.js'),
  'number-sprint': () => import('../minigames/number-sprint.js'),
  'reaction-strike': () => import('../minigames/reaction-strike.js'),
  'memory-grid': () => import('../minigames/memory-grid.js'),
  'crystal-breaker': () => import('../minigames/crystal-breaker.js'),
  '2048': () => import('../minigames/2048.js'),
  'guess-number': () => import('../minigames/guess-number.js'),
  'dino-run': () => import('../minigames/dino-run.js'),
  'circuit-connect': () => import('../minigames/circuit-connect.js'),
  'factory-flow': () => import('../minigames/factory-flow.js'),
  'signal-sequence': () => import('../minigames/signal-sequence.js'),
  'data-sort': () => import('../minigames/data-sort.js'),
  'core-keeper': () => import('../minigames/core-keeper.js')
};

export function mountMinigames(root, { onReward, onResult, reducedMotion = false, testMode = false, testLaunch = null, records = {}, ambientWorld = null } = {}) {
  const previousRoot = root;
  root = previousRoot.cloneNode(false);
  previousRoot.replaceWith(root);
  let game = null, timer = null, animation = null, roundTimer = null, visualToken = 0;
  let gameSuccess = true, gameId = '', gameStage = 1;
  let arcadeAudioContext = null;
  const playArcadeSound = (kind = 'tap') => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    let volume = 0.55;
    try {
      const prefs = JSON.parse(localStorage.getItem('techy-clicker-music-v1') || '{}');
      if (Number.isFinite(prefs.sfxVolume)) volume = Math.max(0, Math.min(1, prefs.sfxVolume));
    } catch {}
    if (!volume) return;
    const patterns = {
      good: [[587,.075,0],[784,.11,.045]],
      bad: [[220,.14,0],[165,.18,.065]],
      signal: [[440,.12,0],[587,.12,.075],[784,.16,.15]],
      memory: [[392,.13,0]],
      rotate: [[330,.07,0],[494,.09,.045]],
      move: [[294,.055,0]],
      win: [[523,.19,0],[659,.19,.12],[784,.22,.24],[1047,.3,.38]]
    };
    try {
      arcadeAudioContext ||= new AudioContextClass();
      const ctx = arcadeAudioContext;
      if (ctx.state === 'suspended') void ctx.resume();
      const master = ctx.createGain();
      master.gain.value = volume * 0.48;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 4200;
      filter.Q.value = .55;
      master.connect(filter);
      filter.connect(ctx.destination);
      const notes = patterns[kind] || patterns.good;
      const now = ctx.currentTime;
      notes.forEach(([frequency, duration, delay]) => {
        const start = now + delay, end = start + duration;
        const oscillator = ctx.createOscillator();
        const envelope = ctx.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, start);
        envelope.gain.setValueAtTime(.0001, start);
        envelope.gain.linearRampToValueAtTime(.12, start + .012);
        envelope.gain.exponentialRampToValueAtTime(.0001, end);
        oscillator.connect(envelope);
        envelope.connect(master);
        oscillator.start(start);
        oscillator.stop(end + .02);
      });
      const total = Math.max(...notes.map(note => note[2] + note[1])) + .08;
      window.setTimeout(() => { try { master.disconnect(); filter.disconnect(); } catch {} }, total * 1000 + 80);
    } catch {}
  };
  const clearVisuals = () => { visualToken++; ambientWorld?.clearMinigameScene?.(); };
  const mountVisuals = async id => {
    clearVisuals();
    const token = visualToken;
    if (!ambientWorld || !MINIGAME_SCENE_LOADERS[id]) return;
    try {
      const module = await MINIGAME_SCENE_LOADERS[id]();
      if (token !== visualToken) return;
      const scene = module.createScene();
      if (token !== visualToken || !ambientWorld.setMinigameScene(scene)) {
        scene.traverse(node => {
          if (!node.isMesh) return;
          node.geometry?.dispose();
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          materials.forEach(material => material?.dispose());
        });
      }
    } catch (error) {
      console.warn('Minigame scene unavailable; keeping the 2D game controls.', error);
    }
  };
  const clearTimers = () => { clearInterval(timer); clearInterval(animation); clearTimeout(roundTimer); timer = animation = roundTimer = null; clearVisuals(); };
  const menu = () => {
    clearTimers(); game = null;
    root.innerHTML = `
      <div class="page-heading mini-arcade-heading"><button class="text-button" data-mini-back data-nav="more">‹ BACK TO MORE</button><span class="kicker">TECHY ARCADE · GEM REWARDS</span><h1>Arcade</h1><p>${GAMES.length} bite-sized games. Chase records, build streaks and turn skill into Gems.</p></div>
      <div class="mini-arcade-hero"><div><span class="mini-arcade-overline">PLAYER ARCADE</span><strong>Pick your next high score.</strong><small>${GAMES.length} games · 20 stages each · personal records</small></div><span class="mini-arcade-hero-mark" aria-hidden="true">✦</span></div>
      <div class="mini-reward-note"><b>✦ Score + active time = Gems</b><span>1 Gem per 20 active seconds + 1 Gem per 80 points. Failed runs still earn for the score and time you put in. 25 Gems max per run.</span></div>
      <div class="mini-game-list mini-arcade-grid">${GAMES.map(g=>{const record=records[g.id]||{},completed=Array.isArray(record.completedStages)?record.completedStages:[],unlocked=getUnlockedArcadeStage(completed);const medals=record.medals||{};return `<section class="mini-game-entry"><button class="mini-game-card mini-game-card-${g.id}" data-mini-start="${g.id}" data-stage="${unlocked}"><span class="mini-game-art" aria-hidden="true"><span class="mini-game-icon">${g.icon}</span><i></i><b></b></span><span class="mini-game-copy"><b>${g.name}</b><small>${g.description}</small><em>${g.hint}</em><small class="mini-game-record">BEST ${Number(record.bestScore)||0} · ${completed.length} STAGES · ${Object.keys(medals).length} MEDALS</small><small class="mini-next-stage">NEXT STAGE <b>${unlocked}</b></small></span><span class="mini-game-arrow">›</span></button>${unlocked>1?`<div class="mini-stage-list" aria-label="Unlocked stages">${Array.from({length:unlocked},(_,i)=>{const stage=i+1,medal=medals[stage],symbol=medal==='gold'?'🥇':medal==='silver'?'🥈':medal==='bronze'?'🥉':'';return `<button class="mini-stage-button" data-mini-start="${g.id}" data-stage="${stage}" aria-label="Stage ${stage}${medal?', '+medal+' medal':''}">${stage}${symbol?'<span>'+symbol+'</span>':''}</button>`;}).join('')}</div>`:''}</section>`;}).join('')}</div>`;
  };
  const shell = (g, body, sub='') => {
    root.innerHTML = `
      <section class="mini-session" data-mini-session="${gameId}">
        <div class="page-heading mini-session-heading"><button class="text-button" data-mini-menu>‹ ARCADE</button><span class="kicker">ARCADE CHALLENGE · STAGE <b>${gameStage}</b></span><h1>${g.icon} ${g.name}</h1><p>${g.description}</p></div>
        <div class="mini-hud" aria-live="polite">
          <div class="mini-hud-score"><small>SCORE</small><strong id="mini-score">0</strong><span class="mini-hud-accent"></span></div>
          <div class="mini-hud-time"><small>TIME</small><strong id="mini-time">45s</strong><span class="mini-hud-accent"></span></div>
          <div class="mini-hud-streak"><small>BEST STREAK</small><strong id="mini-streak">0</strong><span class="mini-hud-accent"></span></div>
        </div>
        <div class="mini-arena mini-arena-${gameId}" id="mini-arena" data-game="${gameId}" data-stage="${gameStage}">${body}</div>
        <p class="mini-hint" id="mini-hint">${sub || g.hint}</p>
        <button class="text-button mini-quit" data-mini-menu>END SESSION</button>
      </section>`;
    mountVisuals(gameId);
  };
  const hud = () => {
    const score = root.querySelector('#mini-score'), time = root.querySelector('#mini-time'), streak = root.querySelector('#mini-streak');
    if (score) score.textContent = game.score;
    if (time) time.textContent = game.remaining == null ? 'GO!' : Math.ceil(game.remaining) + 's';
    if (streak) streak.textContent = game.bestStreak || 0;
  };
  const startClock = (seconds=45) => {
    game.startedAt = Date.now(); game.remaining = seconds; game.activeSeconds = 0; game.lastAction = Date.now();
    hud();
    timer = setInterval(() => {
      if (!game || document.hidden) return;
      const now = Date.now();
      if (now - game.lastAction <= 18000) game.activeSeconds = Math.min(300, game.activeSeconds + 1);
      if (game.remaining != null) { game.remaining -= 1; hud(); if (game.remaining <= 0) { if (gameId === 'guess-number' && !(game.engine?.correct > 0)) gameSuccess = false; if (gameId === '2048' && game.engine?.status !== 'won') gameSuccess = false; finish(); } }
    }, 1000);
  };
  const activity = () => { if (game) game.lastAction = Date.now(); };
  const feedback = (label, kind = 'good') => {
    const arena = root.querySelector('#mini-arena');
    if (!arena) return;
    ambientWorld?.triggerMinigameEvent?.(kind === 'bad' ? 'bad' : 'good');
    playArcadeSound(kind === 'bad' ? 'bad' : 'good');
    const pop = document.createElement('span');
    pop.className = 'mini-feedback-pop is-' + kind;
    pop.setAttribute('aria-hidden', 'true');
    pop.textContent = label;
    arena.append(pop);
    arena.classList.remove('has-feedback-good', 'has-feedback-bad');
    void arena.offsetWidth;
    arena.classList.add(kind === 'good' ? 'has-feedback-good' : 'has-feedback-bad');
    window.setTimeout(() => {
      pop.remove();
      arena.classList.remove('has-feedback-good', 'has-feedback-bad');
    }, reducedMotion ? 80 : 680);
    if (!reducedMotion && kind === 'good' && typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(10); } catch {}
    }
  };
  const award = () => {
    clearTimers();
    const active = Math.min(300, Math.floor(game.activeSeconds || 0));
    const reward = calculateMinigameGemReward(game.score, active, testMode);
    const rewardBreakdown = testMode ? 'TEST MODE · REWARDS DISABLED' : 'TIME +'+Math.floor(active/20)+' · SCORE +'+Math.floor(Math.max(0,game.score)/80)+' · TOTAL '+reward+' GEMS';
    const score = game.score, name = game.name, successful = gameSuccess !== false;
    const mistakes = getMinigameMistakeCount(game);
    const medal = getArcadeMedal(successful,mistakes,active);
    playArcadeSound(successful ? 'win' : 'bad');
    const nextStage = Math.min(20,gameStage+1);
    game = null;
    root.innerHTML = `
      <div class="page-heading"><button class="text-button" data-mini-menu>‹ ARCADE</button><span class="kicker">SESSION COMPLETE · STAGE <b>${gameStage}</b></span><h1>${successful?'RUN COMPLETE':'RUN ENDED'}</h1><p><b>${esc(name)}</b><span>Final score: ${score}</span></p></div>
      <div class="mini-result-card"><span class="mini-result-gem">${medal==='gold'?'🥇':medal==='silver'?'🥈':medal==='bronze'?'🥉':'✦'}</span><small>${medal?medal.toUpperCase()+' MEDAL':'NO MEDAL'}</small><strong>${medal?'STAGE CLEARED':'TRY AGAIN'}</strong><p>${esc(t('Active time played: {time}', { time: formatMinigameActiveTime(active) }))} · ${score} points</p><small class="mini-result-breakdown">${rewardBreakdown}</small><span class="mini-result-caption">${testMode ? 'Test mode: no rewards or player records are changed.' : reward ? 'Reward added to your Gem wallet.' : 'Play a little longer or score higher to earn Gems.'}</span></div>
      <div class="mini-result-actions"><button class="buy-button" data-mini-menu>ARCADE</button><button class="buy-button" data-mini-replay data-game="${gameId}" data-stage="${gameStage}">REPLAY STAGE</button>${successful&&gameStage<20?`<button class="buy-button" data-mini-replay data-game="${gameId}" data-stage="${nextStage}">NEXT STAGE ${nextStage}</button>`:''}</div>`;
    onResult?.({ game: gameId, name, score, activeSeconds: active, stage: gameStage, successful, medal, testMode });
    if (reward > 0 && !testMode) onReward?.(reward, { score, activeSeconds: active, game: name });
  };
  function finish() { if (!game || game.finished) return; game.finished = true; award(); }
  const init = (id, stage = 1) => {
    clearTimers();
    const def = GAMES.find(g=>g.id===id); if (!def) return;
    gameId=id; gameStage=Math.max(1,Math.min(20,Math.floor(Number(stage)||1))); gameSuccess=true;
    game = { id, name:def.name, score:0, streak:0, bestStreak:0, mistakes:0, finished:false, activeSeconds:0, remaining:45 };
    const difficulty = getMinigameDifficulty(gameStage);
    if (id==='gem-rush') {
      shell(def, '<div class="mini-instruction">Tap gems. Skip unstable shards.</div><div class="mini-choice-grid" id="gem-rush-grid"></div>');
      const grid=root.querySelector('#gem-rush-grid');
      const next=()=>{ const cells=Array.from({length:9},(_,i)=>({i,trap:Math.random()<difficulty.gemTrapChance})); if(cells.filter(cell=>!cell.trap).length<5)cells.slice(0,5).forEach(cell=>cell.trap=false); grid.innerHTML=cells.map(({i,trap})=>{return `<button class="mini-tile" data-gem-tile="${trap?'trap':'gem'}" aria-label="${trap?'Unstable shard':'Gem'}">${trap?'✕':'✦'}</button>`;}).join(''); };
      next(); grid.addEventListener('click',e=>{const b=e.target.closest('[data-gem-tile]');if(!b||game.finished)return;activity();if(b.dataset.gemTile==='gem'){game.score+=10+Math.min(20,game.streak*2);game.streak++;game.bestStreak=Math.max(game.bestStreak,game.streak);b.classList.add('is-correct');feedback('+'+(10+Math.min(20,(game.streak-1)*2))+' PTS');}else{game.mistakes++;game.score=Math.max(0,game.score-8);game.streak=0;b.classList.add('is-wrong');feedback('SHARD!','bad');}hud();next();});
    } else if(id==='number-sprint') {
      shell(def, '<div class="mini-equation" id="mini-equation"></div><div class="mini-answer-grid" id="mini-answers"></div>');
      const question=()=>{const level=1+difficulty.numberBonusLevel+Math.floor(game.score/50),a=1+random(9*level),b=1+random(9*level),op=random(3),answer=op===0?a+b:op===1?a*b:a-b;game.answer=answer;root.querySelector('#mini-equation').textContent=`${a} ${op===0?'+':op===1?'×':'−'} ${b} = ?`;const opts=new Set([answer]);while(opts.size<4)opts.add(answer+random(15)-7);root.querySelector('#mini-answers').innerHTML=[...opts].sort(()=>Math.random()-.5).map(n=>`<button class="mini-answer" data-answer="${n}">${n}</button>`).join('');};
      question();root.querySelector('#mini-answers').addEventListener('click',e=>{const b=e.target.closest('[data-answer]');if(!b)return;activity();if(Number(b.dataset.answer)===game.answer){game.score+=10+Math.min(20,game.streak*2);game.streak++;game.bestStreak=Math.max(game.bestStreak,game.streak);feedback('CORRECT','good');}else{game.mistakes++;game.streak=0;game.remaining=Math.max(0,game.remaining-3);feedback('−3 SECONDS','bad');}hud();question();});
    } else if(id==='reaction-strike') {
      shell(def, '<div class="mini-reaction-state" id="mini-reaction-state">Wait for the signal…</div><button class="mini-reaction-button" id="mini-reaction" disabled>WAIT</button>');
      game.round=0;game.waiting=false;game.signalAt=0;
      const next=()=>{game.round++;game.waiting=false;const b=root.querySelector('#mini-reaction');b.disabled=false;b.textContent='WAIT';root.querySelector('#mini-reaction-state').textContent=`Round ${game.round} of 5 · Stay ready`;roundTimer=setTimeout(()=>{if(!game||game.finished)return;game.waiting=true;game.signalAt=performance.now();b.disabled=false;b.textContent='STRIKE!';root.querySelector('#mini-reaction-state').textContent='NOW!';playArcadeSound('signal');},difficulty.reactionWaitMin+random(difficulty.reactionWaitRange));};
      root.querySelector('#mini-reaction').addEventListener('click',()=>{if(!game||game.finished)return;activity();if(!game.waiting){game.mistakes++;game.score=Math.max(0,game.score-10);game.streak=0;root.querySelector('#mini-reaction-state').textContent='False start!';feedback('FALSE START','bad');clearTimeout(roundTimer);roundTimer=setTimeout(next,700);return;}const ms=performance.now()-game.signalAt;game.score+=Math.max(5,Math.round(100-ms/8));game.streak++;game.bestStreak=Math.max(game.bestStreak,game.streak);game.waiting=false;feedback(Math.round(ms)+' MS','good');hud();if(game.round>=5){finish();return;}root.querySelector('#mini-reaction-state').textContent=Math.round(ms)+' ms';roundTimer=setTimeout(next,700);});
      next(); game.remaining=null;
    } else if(id==='memory-grid') {
      shell(def, '<div class="mini-memory-status" id="mini-memory-status">Watch the sequence</div><div class="mini-memory-grid" id="mini-memory-grid"></div>');
      game.sequence=[];game.inputIndex=0;game.showing=false;const grid=root.querySelector('#mini-memory-grid');
      grid.innerHTML=Array.from({length:9},(_,i)=>`<button class="mini-memory-tile" data-memory="${i}" aria-label="Tile ${i+1}"></button>`).join('');
      const flash=()=>{game.showing=true;game.inputIndex=0;root.querySelector('#mini-memory-status').textContent='Memorize…';let i=0;const step=()=>{if(!game||game.finished)return;grid.querySelectorAll('button').forEach(x=>x.classList.remove('is-lit'));if(i>=game.sequence.length){game.showing=false;root.querySelector('#mini-memory-status').textContent='Your turn';return;}const tile=grid.querySelector('[data-memory="'+game.sequence[i]+'"]');tile.classList.add('is-lit');playArcadeSound('memory');i++;roundTimer=setTimeout(step, reducedMotion?650:430);};step();};
      const next=()=>{game.sequence.push(random(9));flash();};for(let i=0;i<difficulty.memoryStartingLength;i++)game.sequence.push(random(9));flash();
      grid.addEventListener('click',e=>{const b=e.target.closest('[data-memory]');if(!b||game.showing)return;activity();const n=Number(b.dataset.memory);if(n===game.sequence[game.inputIndex]){b.classList.add('is-lit');roundTimer=setTimeout(()=>b.classList.remove('is-lit'),180);game.inputIndex++;if(game.inputIndex===game.sequence.length){game.score+=game.sequence.length*12;game.streak++;game.bestStreak=Math.max(game.bestStreak,game.streak);game.showing=true;feedback('SEQUENCE CLEAR','good');hud();roundTimer=setTimeout(next,450);}}else{game.mistakes++;game.streak=0;game.score=Math.max(0,game.score-5);hud();game.sequence=[];game.showing=true;feedback('SEQUENCE BROKEN','bad');roundTimer=setTimeout(next,650);}});
    } else if(id==='crystal-breaker') {
      shell(def, '<div class="mini-lane-status" id="mini-lane-status">Catch the falling crystal</div><div class="mini-lanes" id="mini-lanes"></div><div class="mini-lane-controls" id="mini-lane-controls"></div>');
      game.lane=random(5);game.fall=0;game.speed=difficulty.crystalInitialSpeed;const lanes=root.querySelector('#mini-lanes'),controls=root.querySelector('#mini-lane-controls');
      lanes.innerHTML='<div class="mini-falling-crystal" id="mini-falling-crystal">✦</div>';
      controls.innerHTML=Array.from({length:5},(_,i)=>`<button data-lane="${i}">${i+1}</button>`).join('');
      const drop=()=>{if(!game||game.finished||document.hidden)return;game.fall+=game.speed;const crystal=root.querySelector('#mini-falling-crystal');crystal.style.left=(game.lane*20+10)+'%';crystal.style.top=game.fall+'%';if(game.fall>=85){game.mistakes++;game.score=Math.max(0,game.score-5);game.streak=0;game.fall=0;game.lane=random(5);game.speed=Math.min(3.8,difficulty.crystalInitialSpeed+game.score/160);root.querySelector('#mini-lane-status').textContent='Missed! Watch the next crystal.';feedback('MISSED','bad');hud();}};
      animation=setInterval(drop,70);
      controls.addEventListener('click',e=>{const b=e.target.closest('[data-lane]');if(!b)return;activity();const lane=Number(b.dataset.lane);if(lane===game.lane&&game.fall>45){game.score+=15+Math.min(25,game.streak*2);game.streak++;game.bestStreak=Math.max(game.bestStreak,game.streak);game.fall=0;game.lane=random(5);game.speed=Math.min(3.8,1+game.score/160);root.querySelector('#mini-lane-status').textContent='Crystal caught!';feedback('CRYSTAL +PTS','good');}else{game.mistakes++;game.score=Math.max(0,game.score-3);game.streak=0;root.querySelector('#mini-lane-status').textContent='Missed. Track the falling crystal.';feedback('MISS','bad');}hud();});
    } else if(id==='circuit-connect') {
      game.engine=createArcadeRun(id,gameStage,gameStage*17+3);
      shell(def,'<div class="mini-instruction">Rotate the middle circuit until the source reaches the target.</div><div class="arcade-circuit" id="arcade-circuit"></div><p class="mini-lane-status" id="arcade-status"></p>');
      const draw=()=>{const board=root.querySelector('#arcade-circuit');board.innerHTML=game.engine.tiles.map((tile,i)=>{const glyph=['─','╲','│','╱'][tile.turns];return '<button class="arcade-circuit-tile" data-circuit="'+i+'" '+(tile.locked?'disabled':'')+' aria-label="Rotate circuit tile">'+(i===0?'SOURCE ':i===2?'TARGET ':'')+glyph+'</button>';}).join('');root.querySelector('#arcade-status').textContent='Moves left: '+game.engine.movesLeft;};
      draw();root.querySelector('#arcade-circuit').addEventListener('click',event=>{const b=event.target.closest('[data-circuit]');if(!b||!game||game.finished)return;activity();const result=applyArcadeAction(game.engine,{type:'rotate',index:Number(b.dataset.circuit)});if(!result.ok)return;playArcadeSound('rotate');game.engine=result.run;draw();feedback(game.engine.status==='complete'?'CIRCUIT LIVE':'ROTATED','good');if(game.engine.status==='complete' && validateArcadeCompletion(game.engine)){game.score=game.engine.score;finish();}else if(game.engine.status==='complete'){gameSuccess=false;finish();}else if(game.engine.status==='failed'){gameSuccess=false;finish();}});
    } else if(id==='factory-flow') {
      game.engine=createArcadeRun(id,gameStage,gameStage*19+7);
      shell(def,'<div class="mini-instruction">Route the incoming material to its matching bin.</div><div class="mini-equation" id="factory-item"></div><div class="mini-answer-grid" id="factory-routes"><button data-route="A">BIN A</button><button data-route="B">BIN B</button><button data-route="C">BIN C</button></div><p class="mini-lane-status" id="factory-progress"></p>');
      const draw=()=>{root.querySelector('#factory-item').textContent='MATERIAL '+(game.engine.queue[game.engine.index]||'✓');root.querySelector('#factory-progress').textContent=game.engine.index+' / '+game.engine.queue.length+' routed';};
      draw();root.querySelector('#factory-routes').addEventListener('click',event=>{const b=event.target.closest('[data-route]');if(!b||!game||game.finished)return;activity();const result=applyArcadeAction(game.engine,{type:'route',choice:b.dataset.route});if(!result.ok)return;game.engine=result.run;draw();feedback('ROUTE LOCKED','good');if(game.engine.status==='complete' && validateArcadeCompletion(game.engine)){game.score=game.engine.score;finish();}else if(game.engine.status==='complete'||game.engine.status==='failed'){gameSuccess=false;finish();}});
    } else if(id==='signal-sequence') {
      game.engine=createArcadeRun(id,gameStage,gameStage*23+5);
      shell(def,'<div class="mini-instruction" id="signal-instruction">Memorize the signals.</div><div class="mini-equation" id="signal-pattern"></div><div class="mini-answer-grid" id="signal-input"><button data-signal="0">●</button><button data-signal="1">◆</button><button data-signal="2">▲</button><button data-signal="3">■</button></div>');
      const symbols=['●','◆','▲','■'];root.querySelector('#signal-pattern').textContent=game.engine.sequence.map((n,index)=>game.engine.skipIndex===index?'⊘':symbols[n]).join('  ')+(game.engine.reverse?' · REVERSE':'')+(game.engine.skip?' · SKIP MARKED SIGNAL':'');
      root.querySelector('#signal-input').classList.add('is-disabled');
      roundTimer=setTimeout(()=>{if(!game||game.finished)return;game.engine=startSignalInput(game.engine);root.querySelector('#signal-pattern').textContent='';root.querySelector('#signal-input').classList.remove('is-disabled');root.querySelector('#signal-instruction').textContent=game.engine.skip?'Repeat the pattern and skip the marked signal.':'Repeat the pattern.';},reducedMotion?900:2200);
      root.querySelector('#signal-input').addEventListener('click',event=>{const b=event.target.closest('[data-signal]');if(!b||!game||game.finished)return;activity();const result=applyArcadeAction(game.engine,{type:'signal-input',value:Number(b.dataset.signal)});if(!result.ok)return;game.engine=result.run;feedback(game.engine.status==='failed'?'SIGNAL LOST':'SIGNAL OK',game.engine.status==='failed'?'bad':'good');if(game.engine.status==='complete' && validateArcadeCompletion(game.engine)){game.score=game.engine.score;finish();}else if(game.engine.status==='complete'){gameSuccess=false;finish();}else if(game.engine.status==='failed'){gameSuccess=false;finish();}});
      game.remaining=null;
    } else if(id==='data-sort') {
      game.engine=createArcadeRun(id,gameStage,gameStage*29+11);
      shell(def,'<div class="mini-instruction">Sort the tile by parity.</div><div class="mini-equation" id="sort-value"></div><div class="mini-answer-grid" id="sort-actions"><button data-sort="EVEN">EVEN</button><button data-sort="ODD">ODD</button></div><p class="mini-lane-status" id="sort-progress"></p>');
      const draw=()=>{const tile=game.engine.tiles[game.engine.index];root.querySelector('#sort-value').textContent=tile?String(tile.value):'✓';root.querySelector('#sort-progress').textContent=game.engine.index+' / '+game.engine.tiles.length+' sorted';};
      draw();root.querySelector('#sort-actions').addEventListener('click',event=>{const b=event.target.closest('[data-sort]');if(!b||!game||game.finished)return;activity();const result=applyArcadeAction(game.engine,{type:'sort',choice:b.dataset.sort});if(!result.ok)return;game.engine=result.run;draw();feedback('SORTED','good');if(game.engine.status==='complete' && validateArcadeCompletion(game.engine)){game.score=game.engine.score;finish();}else if(game.engine.status==='complete'||game.engine.status==='failed'){gameSuccess=false;finish();}});
    } else if(id==='2048') {
      game.engine=create2048State(gameStage*7919+17);
      shell(def,'<div class="mini-instruction">MERGE MATCHING TILES · REACH 2048</div><div class="mini-2048-board" id="mini-2048-board" role="grid" aria-label="2048 game board"></div><div class="mini-2048-controls"><button data-2048="up" aria-label="Move up">↑</button><button data-2048="left" aria-label="Move left">←</button><button data-2048="down" aria-label="Move down">↓</button><button data-2048="right" aria-label="Move right">→</button></div><p class="mini-lane-status" id="mini-2048-status">Combine equal tiles. Swipes and arrow buttons both work.</p>');
      const board=root.querySelector('#mini-2048-board');
      const draw=()=>{board.innerHTML=game.engine.board.map((value,index)=>'<span class="mini-2048-cell '+(value?'has-value value-'+Math.min(value,2048):'')+'" role="gridcell" aria-label="'+(value||'Empty')+'">'+(value||'')+'</span>').join('');root.querySelector('#mini-2048-status').textContent='Moves '+game.engine.moves+' · Best tile '+Math.max(...game.engine.board);};
      const move=direction=>{if(!game||game.finished)return;const result=move2048(game.engine,direction);if(result===game.engine)return;activity();game.engine=result;game.score=result.score;game.streak=result.lastMerge?game.streak+1:0;game.bestStreak=Math.max(game.bestStreak,game.streak);draw();hud();feedback(result.lastMerge?'+'+result.lastMerge+' MERGE':'MOVED',result.lastMerge?'good':'good');if(result.status==='won'){gameSuccess=true;finish();}else if(result.status==='over'){gameSuccess=false;finish();}};
      root.querySelector('.mini-2048-controls').addEventListener('click',event=>{const b=event.target.closest('[data-2048]');if(b)move(b.getAttribute('data-2048'));});
      let swipe=null;
      board.addEventListener('pointerdown',event=>{swipe={x:event.clientX,y:event.clientY};});
      board.addEventListener('pointerup',event=>{if(!swipe)return;const dx=event.clientX-swipe.x,dy=event.clientY-swipe.y;swipe=null;if(Math.max(Math.abs(dx),Math.abs(dy))<22)return;move(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));});
      draw();
    } else if(id==='guess-number') {
      game.engine=createGuessNumberState(gameStage,gameStage*3571+29);
      shell(def,'<div class="mini-instruction">A NUMBER IS HIDING IN THE RANGE</div><div class="mini-guess-range" id="mini-guess-range"></div><div class="mini-guess-display" id="mini-guess-display">Your first clue is waiting.</div><form class="mini-guess-form" id="mini-guess-form"><input id="mini-guess-input" type="number" inputmode="numeric" min="1" max="120" placeholder="Enter your guess" autocomplete="off" required><button type="submit">GUESS</button></form><div class="mini-guess-stats" id="mini-guess-stats"></div>');
      const input=root.querySelector('#mini-guess-input');input.max=String(game.engine.range);
      const draw=()=>{const e=game.engine;root.querySelector('#mini-guess-range').textContent='1  —  '+e.range;root.querySelector('#mini-guess-stats').textContent='CORRECT '+e.correct+' · STREAK '+e.streak+' · ATTEMPTS LEFT '+e.attemptsLeft;};
      draw();root.querySelector('#mini-guess-form').addEventListener('submit',event=>{event.preventDefault();if(!game||game.finished)return;const value=Number(input.value);if(!Number.isInteger(value)||value<1||value>game.engine.range){feedback('OUT OF RANGE','bad');return;}activity();const result=submitNumberGuess(game.engine,value);game.engine=result.state;game.score=game.engine.score;game.streak=game.engine.streak;game.bestStreak=game.engine.bestStreak;draw();const display=root.querySelector('#mini-guess-display');if(result.result==='correct'){feedback('+'+result.points+' PTS · CORRECT','good');display.textContent='Correct! New number, streak '+game.engine.streak+'.';playArcadeSound('signal');}else if(result.result==='reveal'){feedback('NUMBER WAS '+result.answer,'bad');display.textContent='New round. The hidden number was '+result.answer+'.';}else{feedback(result.result==='higher'?'GO HIGHER':'GO LOWER','bad');display.textContent=result.result==='higher'?'Too low. Go higher!':'Too high. Go lower!';}input.value='';input.focus();hud();});
    } else if(id==='dino-run') {
      game.engine=createDinoState(gameStage);
      shell(def,'<div class="mini-instruction">RUN FAR. DODGE THE CACTI.</div><div class="mini-dino-world" id="mini-dino-world" role="img" aria-label="Dinosaur running across a desert with moving clouds and cactus obstacles"><div class="mini-dino-skyline" aria-hidden="true"><span></span><span></span><span></span></div><svg class="mini-dino-cloud mini-dino-cloud-one" viewBox="0 0 90 28" aria-hidden="true"><path d="M8 23h70a10 10 0 0 0 0-20 15 15 0 0 0-28 2A13 13 0 0 0 8 23Z"/></svg><svg class="mini-dino-cloud mini-dino-cloud-two" viewBox="0 0 90 28" aria-hidden="true"><path d="M8 23h70a10 10 0 0 0 0-20 15 15 0 0 0-28 2A13 13 0 0 0 8 23Z"/></svg><svg class="mini-dino-player" id="mini-dino-player" viewBox="0 0 96 76" role="img" aria-label="Running dinosaur"><g class="dino-tail"><path d="M24 43 5 51 22 55 32 50Z"/></g><g class="dino-body"><path d="M23 43c0-15 12-27 29-27h14c11 0 18 8 18 19v17H29c-4 0-6-4-6-9Z"/><path d="M58 20 61 7l7 13 6-13 7 17Z"/><path d="M70 29h19c5 0 8 4 8 9v8H72Z"/><circle cx="79" cy="32" r="2.8" class="dino-eye"/><path d="M85 44h8" class="dino-mouth"/></g><g class="dino-legs"><path class="dino-leg dino-leg-back" d="M39 49v15l-7 5h17l-2-20Z"/><path class="dino-leg dino-leg-front" d="M62 49v15l-7 5h17l-2-20Z"/></g><path class="dino-belly" d="M42 43h25v7H42Z"/></svg><div class="mini-dino-obstacles" id="mini-dino-obstacles"></div><div class="mini-dino-ground" aria-hidden="true"><span></span><span></span><span></span></div><div class="mini-dino-distance" aria-hidden="true">RUN!</div></div><button class="mini-dino-jump" data-dino-jump>JUMP <span>↑</span></button><p class="mini-lane-status" id="mini-dino-status">Tap jump or press Space.</p>');
      const world=root.querySelector('#mini-dino-world'),player=root.querySelector('#mini-dino-player'),obstacles=root.querySelector('#mini-dino-obstacles');
      const jump=()=>{if(!game||game.finished)return;const next=jumpDino(game.engine);if(next!==game.engine){game.engine=next;activity();playArcadeSound('move');}};
      root.querySelector('[data-dino-jump]').addEventListener('click',jump);
      root.tabIndex=0;root.focus({preventScroll:true});
      world.addEventListener('pointerdown',event=>{if(event.target.closest('[data-dino-jump]'))return;jump();});
      animation=setInterval(()=>{if(!game||game.finished||document.hidden)return;game.engine=stepDino(game.engine);activity();player.classList.toggle('is-jumping',game.engine.jumpFrames>0);world.classList.toggle('is-airborne',game.engine.jumpFrames>0);const live=new Set();for(const obstacle of game.engine.obstacles){live.add(String(obstacle.id));let node=obstacles.querySelector('[data-dino-obstacle="'+obstacle.id+'"]');if(!node){node=document.createElement('span');node.className='mini-dino-cactus';node.dataset.dinoObstacle=obstacle.id;node.setAttribute('aria-hidden','true');node.innerHTML='<svg viewBox="0 0 34 48" focusable="false"><path d="M13 46V13a4 4 0 0 1 8 0v33ZM13 27H8v-8a4 4 0 0 0-8 0v12a5 5 0 0 0 5 5h8ZM21 22h5v-7a4 4 0 0 1 8 0v11a5 5 0 0 1-5 5h-8Z"/></svg>';obstacles.append(node);}node.style.left=obstacle.x+'%';}obstacles.querySelectorAll('[data-dino-obstacle]').forEach(node=>{if(!live.has(node.dataset.dinoObstacle))node.remove();});game.score=game.engine.score;if(game.engine.tick%4===0)hud();if(game.engine.status==='over'){gameSuccess=false;finish();}},50);
    } else if(id==='core-keeper') {
      game.engine=createArcadeRun(id,gameStage,gameStage*31+13);
      shell(def,'<div class="mini-instruction" id="core-keeper-instruction"></div><div class="core-keeper-grid" id="core-keeper-grid"></div><div class="mini-lane-controls core-keeper-controls"><button data-move="up">↑</button><button data-move="left">←</button><button data-move="down">↓</button><button data-move="right">→</button></div><p class="mini-lane-status" id="core-keeper-status"></p>');
      root.querySelector('#core-keeper-instruction').textContent=game.engine.puzzleLabel+': collect both cores, then reach the exit.';
      const draw=()=>{const e=game.engine;root.querySelector('#core-keeper-grid').innerHTML=Array.from({length:25},(_,i)=>{const r=Math.floor(i/5),c=i%5,here=e.position[0]===r&&e.position[1]===c,wall=e.walls.some(([x,y])=>x===r&&y===c),core=e.cores.some(([x,y])=>x===r&&y===c),exit=e.exit[0]===r&&e.exit[1]===c;return '<span class="core-cell '+(wall?'is-wall ':'')+(here?'is-player ':'')+(core?'is-core ':'')+(exit?'is-exit':'')+'">'+(here?'●':wall?'▪':core?'✦':exit?'⌂':'')+'</span>';}).join('');root.querySelector('#core-keeper-status').textContent='Moves left: '+e.movesLeft+' · Cores: '+e.cores.length+' · '+e.puzzleLabel;};
      draw();root.querySelector('.core-keeper-controls').addEventListener('click',event=>{const b=event.target.closest('[data-move]');if(!b||!game||game.finished)return;activity();const result=applyArcadeAction(game.engine,{type:'move',direction:b.dataset.move});if(!result.ok)return;playArcadeSound('move');game.engine=result.run;draw();feedback('MOVE','good');if(game.engine.status==='complete' && validateArcadeCompletion(game.engine)){game.score=game.engine.score;finish();}else if(game.engine.status==='complete'){gameSuccess=false;finish();}else if(game.engine.status==='failed'){gameSuccess=false;finish();}});
      game.remaining=null;
    }
    if(id==='2048')startClock(90);
    else if(id!=='reaction-strike'&&id!=='signal-sequence'&&id!=='core-keeper')startClock(45);
    else { game.activeSeconds=0;game.startedAt=Date.now(); game.lastAction=Date.now(); timer=setInterval(()=>{if(!game||document.hidden)return;if(Date.now()-game.lastAction<=18000)game.activeSeconds=Math.min(300,game.activeSeconds+1);},1000); }
  };
  root.addEventListener('click',e=>{
    if(e.target.closest('[data-mini-back]')){clearTimers();game=null;return;}
    if(e.target.closest('[data-mini-menu]')){menu();return;}
    const start=e.target.closest('[data-mini-start]');if(start)init(start.dataset.miniStart,Number(start.dataset.stage)||1);
    const replay=e.target.closest('[data-mini-replay]');if(replay)init(replay.dataset.game,Number(replay.dataset.stage)||1);
  });
  root.addEventListener('keydown',event=>{if((event.code==='Space'||event.code==='ArrowUp')&&gameId==='dino-run'&&game&&!game.finished){event.preventDefault();const next=jumpDino(game.engine);if(next!==game.engine){game.engine=next;activity();playArcadeSound('move');}}});
  menu();
  if(testLaunch?.id)init(testLaunch.id,testLaunch.stage);
  return { destroy(){clearTimers();game=null;root.replaceChildren();} };
}


export function createMinigameDevSuite({ onLaunch = () => {}, onClose = () => {} } = {}) {
  const overlay=document.createElement('div');
  overlay.className='animation-lab-backdrop minigame-dev-backdrop';
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-label','Arcade developer test suite');
  overlay.innerHTML='<section class="animation-lab minigame-dev-suite"><header><div><span class="kicker">ISOLATED DEVELOPER TOOLS</span><h2>Arcade test suite</h2><p>Quick-launch any game and stage. Test runs never grant Gems or modify player records.</p></div><button type="button" class="text-button" data-dev-close>CLOSE</button></header><label>Stage <input type="number" min="1" max="20" value="1" data-dev-stage></label><div class="mini-game-list" data-dev-games></div><div class="mini-result-card" data-dev-simulation><small>SIMULATION CONTROLS</small><strong>Ready</strong><p>Simulations are display-only and never touch a save.</p><div class="ota-test-actions"><button class="buy-button" data-sim="success">SIMULATE SUCCESS</button><button class="buy-button" data-sim="failure">SIMULATE FAILURE</button><button class="buy-button" data-sim="interrupt">SIMULATE INTERRUPTION</button><button class="buy-button" data-sim="replay">REPLAY RESULT</button><button class="danger-button" data-sim="reset">RESET TEST RECORDS</button></div></div></section>';
  const list=overlay.querySelector('[data-dev-games]');
  for(const game of GAMES){
    const button=document.createElement('button');
    button.type='button';button.className='mini-game-card';button.dataset.devLaunch=game.id;
    const icon=document.createElement('span');icon.className='mini-game-icon';icon.textContent=game.icon;
    const copy=document.createElement('span');copy.className='mini-game-copy';
    const title=document.createElement('b');title.textContent=game.name;
    const desc=document.createElement('small');desc.textContent=game.description;
    copy.append(title,desc);button.append(icon,copy);list.append(button);
  }
  let lastSimulation='Ready';
  const simulation=overlay.querySelector('[data-dev-simulation]');
  const showSimulation=value=>{lastSimulation=value;simulation.querySelector('strong').textContent=value;simulation.querySelector('p').textContent='Display-only simulation · no save changes · no reward transactions.';};
  list.addEventListener('click',event=>{
    const button=event.target.closest('[data-dev-launch]');if(!button)return;
    const stage=Math.max(1,Math.min(20,Math.floor(Number(overlay.querySelector('[data-dev-stage]').value)||1)));
    overlay.remove();document.removeEventListener('keydown',onKey);onClose();
    onLaunch({id:button.dataset.devLaunch,stage});
  });
  simulation.addEventListener('click',event=>{
    const action=event.target.closest('[data-sim]')?.dataset.sim;if(!action)return;
    if(action==='reset'){showSimulation('Test-only records reset');return;}
    showSimulation(({success:'Success result preview',failure:'Failure result preview',interrupt:'Interrupted session recovery preview',replay:'Replayed result preview'})[action]);
  });
  const close=()=>{overlay.remove();document.removeEventListener('keydown',onKey);onClose();};
  const onKey=event=>{if(event.key==='Escape')close();};
  overlay.querySelector('[data-dev-close]').addEventListener('click',close);
  overlay.addEventListener('click',event=>{if(event.target===overlay)close();});
  document.addEventListener('keydown',onKey);
  return overlay;
}
