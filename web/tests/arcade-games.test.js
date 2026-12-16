import test from 'node:test';
import assert from 'node:assert/strict';
import { NEW_ARCADE_GAMES, createArcadeRun, applyArcadeAction, startSignalInput, validateArcadeCompletion, getUnlockedArcadeStage, getArcadeMedal } from '../src/core/arcade-games.js';

function pathBetween(start,target,walls){
  const queue=[{position:start,path:[]}],seen=new Set([start.join(',')]);
  const directions=[['up',-1,0],['right',0,1],['down',1,0],['left',0,-1]];
  for(let i=0;i<queue.length;i++){
    const current=queue[i], [r,c]=current.position;
    if(r===target[0]&&c===target[1])return current.path;
    for(const [direction,dr,dc] of directions){
      const nr=r+dr,nc=c+dc,key=nr+','+nc;
      if(nr<0||nr>4||nc<0||nc>4||seen.has(key)||walls.some(([wr,wc])=>wr===nr&&wc===nc))continue;
      seen.add(key);queue.push({position:[nr,nc],path:[...current.path,direction]});
    }
  }
  return null;
}
function solveCoreKeeper(run){
  for(const target of [...run.cores,run.exit]){
    const path=pathBetween(run.position,target,run.walls);
    assert.ok(path,'generated puzzle has a route to every objective');
    for(const direction of path){const result=applyArcadeAction(run,{type:'move',direction});assert.equal(result.ok,true);run=result.run;}
  }
  return run;
}

test('five new Arcade games have unique catalogue entries',()=>{
  assert.equal(NEW_ARCADE_GAMES.length,5);
  assert.equal(new Set(NEW_ARCADE_GAMES.map(game=>game.id)).size,5);
});

test('factory flow completes only after routing every material',()=>{
  let run=createArcadeRun('factory-flow',1,3);
  for(const choice of run.queue) run=applyArcadeAction(run,{type:'route',choice}).run;
  assert.equal(run.status,'complete');
  assert.equal(validateArcadeCompletion(run),true);
  assert.equal(applyArcadeAction(run,{type:'route',choice:'A'}).ok,false);
});

test('signal sequence requires the watch phase to finish before input',()=>{
  let run=createArcadeRun('signal-sequence',1,4);
  assert.equal(applyArcadeAction(run,{type:'signal-input',value:run.sequence[0]}).ok,false);
  run=startSignalInput(run);
  for(const value of run.inputSequence) run=applyArcadeAction(run,{type:'signal-input',value}).run;
  assert.equal(run.status,'complete');
  assert.equal(validateArcadeCompletion(run),true);
});

test('data sort records correct and incorrect decisions and ends at queue boundary',()=>{
  let run=createArcadeRun('data-sort',2,8);
  for(const tile of run.tiles) run=applyArcadeAction(run,{type:'sort',choice:tile.value%2===0?'EVEN':'ODD'}).run;
  assert.equal(run.status,'complete');
  assert.equal(run.score,run.tiles.length*15);
  assert.equal(validateArcadeCompletion(run),true);
});

test('Core Keeper generates distinct, deterministic and solvable stage puzzles',()=>{
  const layouts=new Set();
  for(let stage=1;stage<=20;stage++){
    const run=createArcadeRun('core-keeper',stage,stage*31+13);
    assert.deepEqual(createArcadeRun('core-keeper',stage,stage*31+13),run,'replaying a stage recreates the same puzzle');
    assert.equal(run.puzzleLabel,['Switchback','Crossroads','Core circuit','Vault maze'][(stage-1)%4]);
    layouts.add(JSON.stringify({walls:run.walls,cores:run.cores,exit:run.exit}));
    const completed=solveCoreKeeper(run);
    assert.equal(completed.status,'complete');
    assert.equal(validateArcadeCompletion(completed),true);
  }
  assert.ok(layouts.size>=15,'stages should not recycle the same maze layouts');
});

test('Core Keeper rejects moves into generated walls',()=>{
  const run=createArcadeRun('core-keeper',1,44);
  const wall=run.walls[0];
  const adjacent=wall[0]===0?[wall[0],wall[1]-1]:[wall[0]-1,wall[1]];
  if(adjacent[0]>=0&&adjacent[1]>=0&&adjacent[0]<=4&&adjacent[1]<=4){
    const positioned={...run,position:adjacent};
    const direction=wall[0]>adjacent[0]?'down':wall[0]<adjacent[0]?'up':wall[1]>adjacent[1]?'right':'left';
    assert.equal(applyArcadeAction(positioned,{type:'move',direction}).ok,false);
  }
});

test('invalid actions and forged completion states are rejected',()=>{
  const run=createArcadeRun('factory-flow');
  assert.equal(applyArcadeAction(run,{type:'route',choice:'Z'}).ok,false);
  assert.equal(validateArcadeCompletion({...run,status:'complete',score:999,moves:1}),false);
});

test('circuit connect can be solved within its move budget',()=>{
  let run=createArcadeRun('circuit-connect',1,5);
  for(let i=0;i<4&&run.status==='playing';i++)run=applyArcadeAction(run,{type:'rotate',index:1}).run;
  assert.equal(run.status,'complete');
  assert.equal(validateArcadeCompletion(run),true);
});

test('Core Keeper remains solvable at the highest supported stage',()=>{
  const run=solveCoreKeeper(createArcadeRun('core-keeper',20,9));
  assert.equal(run.status,'complete');
  assert.equal(validateArcadeCompletion(run),true);
});


test('factory flow cannot award a successful completion with incorrect routes',()=>{
  let run=createArcadeRun('factory-flow',8,3);
  const wrong=run.queue[0]==='A'?'B':'A';
  run=applyArcadeAction(run,{type:'route',choice:wrong}).run;
  while(run.status==='playing')run=applyArcadeAction(run,{type:'route',choice:run.queue[run.index]}).run;
  assert.equal(run.status,'complete');
  assert.equal(validateArcadeCompletion(run),false);
});

test('data sort fails after its mistake limit and cannot validate inaccurate results',()=>{
  let run=createArcadeRun('data-sort',1,12);
  for(let i=0;i<run.mistakeLimit;i++){
    const tile=run.tiles[run.index];
    run=applyArcadeAction(run,{type:'sort',choice:tile.value%2===0?'ODD':'EVEN'}).run;
  }
  assert.equal(run.status,'failed');
  assert.equal(validateArcadeCompletion(run),false);
});

test('signal skip rule omits one marked signal rather than accepting only half the pattern',()=>{
  let run=createArcadeRun('signal-sequence',4,21);
  assert.equal(run.skip,true);
  assert.equal(run.inputSequence.length,run.sequence.length-1);
  run=startSignalInput(run);
  for(const value of run.inputSequence)run=applyArcadeAction(run,{type:'signal-input',value}).run;
  assert.equal(run.status,'complete');
  assert.equal(validateArcadeCompletion(run),true);
  const forged={...run,actions:[...run.actions.slice(0,-1),99]};
  assert.equal(validateArcadeCompletion(forged),false);
});


test('Arcade stage progression unlocks only the next stage and caps at twenty',()=>{
  assert.equal(getUnlockedArcadeStage([]),1);
  assert.equal(getUnlockedArcadeStage([1]),2);
  assert.equal(getUnlockedArcadeStage([1,2,2,4]),3);
  assert.equal(getUnlockedArcadeStage(Array.from({length:20},(_,i)=>i+1)),20);
});

test('Arcade medals reward clean fast runs more highly',()=>{
  assert.equal(getArcadeMedal(false,0,5),null);
  assert.equal(getArcadeMedal(true,0,20),'gold');
  assert.equal(getArcadeMedal(true,1,50),'silver');
  assert.equal(getArcadeMedal(true,2,15),'bronze');
  assert.equal(getArcadeMedal(true,0,90),'bronze');
});

test('Core Keeper allows reaching the exit before collecting both cores',()=>{
  let run={
    id:'core-keeper',stage:1,status:'playing',score:0,moves:0,
    position:[0,0],cores:[[0,2],[0,3]],exit:[0,1],walls:[],
    movesLeft:8,actions:[]
  };
  run=applyArcadeAction(run,{type:'move',direction:'right'}).run;
  assert.equal(run.position[0],0);
  assert.equal(run.position[1],1);
  assert.equal(run.status,'playing');
  run=applyArcadeAction(run,{type:'move',direction:'right'}).run;
  assert.equal(run.cores.length,1);
  run=applyArcadeAction(run,{type:'move',direction:'right'}).run;
  assert.equal(run.cores.length,0);
  run=applyArcadeAction(run,{type:'move',direction:'left'}).run;
  assert.equal(run.status,'playing');
  run=applyArcadeAction(run,{type:'move',direction:'left'}).run;
  assert.equal(run.status,'complete');
  assert.equal(validateArcadeCompletion(run),true);
});
