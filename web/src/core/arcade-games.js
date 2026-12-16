export const NEW_ARCADE_GAMES = [
  { id:'circuit-connect', name:'Circuit Connect', icon:'⌘', description:'Rotate circuit tiles to connect the source to the target.', hint:'Connect every tile in the power path before moves run out.' },
  { id:'factory-flow', name:'Factory Flow', icon:'⚙', description:'Route each material to the matching production bin.', hint:'Read the incoming material and choose the matching lane.' },
  { id:'signal-sequence', name:'Signal Sequence', icon:'◉', description:'Repeat the signal pattern, including its rule changes.', hint:'Watch the pattern first. Some stages reverse or skip a marked signal.' },
  { id:'data-sort', name:'Data Sort', icon:'▤', description:'Sort data tiles using the active rule.', hint:'Classify each tile correctly. Accuracy matters more than speed.' },
  { id:'core-keeper', name:'Core Keeper', icon:'◇', description:'Collect every energy core and reach the exit.', hint:'Plan a route. You have a limited number of moves.' }
];

const clampStage = value => Math.max(1, Math.min(20, Math.floor(Number(value) || 1)));
const rotate = (ports, turns) => ports.map(port => (port + turns) % 4);
const DIRECTIONS = { up:[-1,0], right:[0,1], down:[1,0], left:[0,-1] };

export function createArcadeRun(id, stage=1, seed=1) {
  const level=clampStage(stage), rng=makeRng(seed);
  if (id==='circuit-connect') {
    const tiles=[0,1,2].map((index)=>({ports:[1,3],turns:index===1?1+rng(3):0,locked:index!==1}));
    return {id,stage:level,status:'playing',score:0,moves:0,movesLeft:Math.max(3,6-Math.floor(level/3)),tiles,source:0,target:2,actions:[]};
  }
  if (id==='factory-flow') {
    const types=['A','B','C'];
    const queue=Array.from({length:Math.min(8,4+Math.ceil(level/2))},(_,i)=>types[(i+level)%types.length]);
    return {id,stage:level,status:'playing',score:0,moves:0,index:0,queue,mistakes:0,mistakeLimit:Math.min(4,1+Math.floor(level/7)),actions:[]};
  }
  if (id==='signal-sequence') {
    const length=Math.min(12,3+level);
    const sequence=Array.from({length},()=>rng(4));
    const reverse=level%3===0, skip=level%4===0;
    const skipIndex=skip?Math.floor(level/4)%sequence.length:-1;
    const inputSequence=sequence.filter((_,index)=>index!==skipIndex);
    if(reverse)inputSequence.reverse();
    return {id,stage:level,status:'playing',score:0,moves:0,sequence,reverse,skip,skipIndex,inputSequence,actions:[],phase:'watch'};
  }
  if (id==='data-sort') {
    const tiles=Array.from({length:Math.min(12,5+level)},()=>({value:1+rng(99),kind:rng(2)===0?'EVEN':'ODD'}));
    return {id,stage:level,status:'playing',score:0,moves:0,tiles,index:0,mistakes:0,mistakeLimit:3,actions:[],rule:'Sort by parity'};
  }
  if (id==='core-keeper') {
    const puzzle=createCoreKeeperPuzzle(rng,level);
    return {id,stage:level,status:'playing',score:0,moves:0,position:[0,0],...puzzle,actions:[]};
  }
  return null;
}

export function createCoreKeeperPuzzle(rng, stage=1) {
  const start=[0,0];
  const distance=(from,to,walls)=>{
    const queue=[[from[0],from[1],0]],seen=new Set([from.join(',')]);
    for(let i=0;i<queue.length;i++){
      const [r,c,d]=queue[i];
      if(r===to[0]&&c===to[1])return d;
      for(const [dr,dc] of Object.values(DIRECTIONS)){
        const nr=r+dr,nc=c+dc,key=nr+','+nc;
        if(nr<0||nr>4||nc<0||nc>4||seen.has(key)||walls.some(([wr,wc])=>wr===nr&&wc===nc))continue;
        seen.add(key);queue.push([nr,nc,d+1]);
      }
    }
    return Infinity;
  };
  for(let attempt=0;attempt<160;attempt++){
    const wallCount=5+rng(4),walls=[];
    while(walls.length<wallCount){
      const cell=1+rng(23),point=[Math.floor(cell/5),cell%5];
      if(!walls.some(([r,c])=>r===point[0]&&c===point[1]))walls.push(point);
    }
    const open=Array.from({length:25},(_,i)=>[Math.floor(i/5),i%5])
      .filter(([r,c])=>!(r===0&&c===0)&&!walls.some(([wr,wc])=>wr===r&&wc===c));
    for(let i=open.length-1;i>0;i--){const j=rng(i+1);[open[i],open[j]]=[open[j],open[i]];}
    if(open.length<3)continue;
    const cores=[open[0],open[1]],exit=open[2];
    const first=distance(start,cores[0],walls),second=distance(cores[0],cores[1],walls),last=distance(cores[1],exit,walls);
    const route=first+second+last;
    if(Number.isFinite(route)&&route>=8&&route<=20){
      return {cores,exit,walls,movesLeft:route+3,puzzleLabel:['Switchback','Crossroads','Core circuit','Vault maze'][(Math.max(1,stage)-1)%4],solutionMoves:route};
    }
  }
  // Safe connected fallback, used only if a seeded layout cannot be generated.
  return {cores:[[0,2],[2,4]],exit:[4,4],walls:[[1,1],[1,3],[2,1],[3,1],[3,3]],movesLeft:15,puzzleLabel:'Classic vault',solutionMoves:12};
}

function makeRng(seed) {
  let value=(Number(seed)>>>0)||1;
  return max=>{ value=(value*1664525+1013904223)>>>0; return value%max; };
}

export function arcadeCircuitSolved(run) {
  if (!run || run.id!=='circuit-connect') return false;
  const ports=run.tiles.map(tile=>rotate(tile.ports,tile.turns));
  return ports[0].includes(1) && ports[1].includes(3) && ports[1].includes(1) && ports[2].includes(3);
}

export function applyArcadeAction(run, action) {
  if (!run || run.status!=='playing' || !action || typeof action.type!=='string') return {ok:false,run};
  const next=structuredClone(run);
  if (next.id==='circuit-connect' && action.type==='rotate') {
    const index=Number(action.index);
    if (!Number.isInteger(index)||index<0||index>=next.tiles.length||next.tiles[index].locked||next.movesLeft<=0) return {ok:false,run};
    next.tiles[index].turns=(next.tiles[index].turns+1)%4; next.moves++; next.movesLeft--;
    if(arcadeCircuitSolved(next)){next.status='complete';next.score=100+next.movesLeft*10;}
    else if(next.movesLeft===0){next.status='failed';}
  } else if(next.id==='factory-flow' && action.type==='route') {
    const choice=String(action.choice||'').toUpperCase();
    if(!['A','B','C'].includes(choice)||next.index>=next.queue.length)return {ok:false,run};
    const correct=choice===next.queue[next.index]; next.moves++; next.index++;
    if(correct)next.score+=20; else { next.mistakes++; next.score=Math.max(0,next.score-8); }
    next.actions.push({choice,correct});
    if(next.mistakes>=next.mistakeLimit)next.status='failed';
    else if(next.index===next.queue.length)next.status='complete';
  } else if(next.id==='signal-sequence' && action.type==='signal-input') {
    if(next.phase!=='input')return {ok:false,run};
    const value=Number(action.value);
    if(!Number.isInteger(value)||value<0||value>3)return {ok:false,run};
    const target=next.inputSequence[next.actions.length];
    if(value!==target){next.status='failed';next.moves++;return {ok:true,run:next};}
    next.actions.push(value);next.moves++;next.score+=10;
    if(next.actions.length>=next.inputSequence.length)next.status='complete';
  } else if(next.id==='data-sort' && action.type==='sort') {
    if(next.index>=next.tiles.length)return {ok:false,run};
    const choice=String(action.choice||'').toUpperCase();
    if(!['EVEN','ODD'].includes(choice))return {ok:false,run};
    const tile=next.tiles[next.index], correct=(tile.value%2===0?'EVEN':'ODD')===choice;
    next.score+=correct?15:-5;next.moves++;next.index++;if(!correct)next.mistakes++;next.actions.push({choice,correct});
    if(next.mistakes>=next.mistakeLimit)next.status='failed';
    else if(next.index===next.tiles.length)next.status='complete';
  } else if(next.id==='core-keeper' && action.type==='move') {
    const delta=DIRECTIONS[action.direction];if(!delta||next.movesLeft<=0)return {ok:false,run};
    const row=next.position[0]+delta[0],col=next.position[1]+delta[1];
    if(row<0||row>4||col<0||col>4||next.walls.some(([r,c])=>r===row&&c===col))return {ok:false,run};
    next.position=[row,col];next.moves++;next.movesLeft--;
    const coreIndex=next.cores.findIndex(([r,c])=>r===row&&c===col);
    if(coreIndex>=0){next.cores.splice(coreIndex,1);next.score+=30;}
    if(row===next.exit[0]&&col===next.exit[1])next.status=next.cores.length===0?'complete':'failed';
    else if(next.movesLeft===0)next.status='failed';
  } else return {ok:false,run};
  next.actions=next.actions||[];
  if(next.actions.length===0 && action.type!=='signal-input')next.actions.push(action);
  return {ok:true,run:next};
}

export function startSignalInput(run) {
  if(!run||run.id!=='signal-sequence'||run.status!=='playing'||run.phase!=='watch')return run;
  return {...run,phase:'input'};
}

export function validateArcadeCompletion(run) {
  if(!run||run.status!=='complete'||!Number.isFinite(run.score)||run.score<0||!Number.isInteger(run.moves)||run.moves<1)return false;
  if(run.id==='circuit-connect')return arcadeCircuitSolved(run);
  if(run.id==='factory-flow')return run.index===run.queue.length&&run.actions.length===run.queue.length&&run.actions.every(action=>action.correct);
  if(run.id==='signal-sequence')return Array.isArray(run.inputSequence)&&run.actions.length===run.inputSequence.length&&run.actions.every((value,index)=>value===run.inputSequence[index]);
  if(run.id==='data-sort')return run.index===run.tiles.length&&run.actions.length===run.tiles.length&&run.actions.every(action=>action.correct);
  if(run.id==='core-keeper')return run.cores.length===0&&run.position[0]===run.exit[0]&&run.position[1]===run.exit[1];
  return false;
}


export function getUnlockedArcadeStage(completedStages=[]) {
  const valid=new Set((Array.isArray(completedStages)?completedStages:[]).map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=20));
  let next=1;while(next<20&&valid.has(next))next++;
  return next;
}

export function getArcadeMedal(successful, mistakes=0, activeSeconds=0) {
  if(!successful)return null;
  const errors=Math.max(0,Number(mistakes)||0),seconds=Math.max(0,Number(activeSeconds)||0);
  if(errors===0&&seconds<=30)return 'gold';
  if(errors<=1&&seconds<=60)return 'silver';
  return 'bronze';
}
