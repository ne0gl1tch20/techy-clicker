import test from 'node:test';
import assert from 'node:assert/strict';
import { NEW_ARCADE_GAMES, createArcadeRun, applyArcadeAction, startSignalInput, validateArcadeCompletion } from '../src/core/arcade-games.js';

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
  const required=run.skip?Math.ceil(run.sequence.length/2):run.sequence.length;
  for(let i=0;i<required;i++){
    const index=run.reverse?run.sequence.length-1-i:i;
    run=applyArcadeAction(run,{type:'signal-input',value:run.sequence[index]}).run;
  }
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

test('core keeper rejects walls and completes only after collecting every core',()=>{
  let run=createArcadeRun('core-keeper',1,1);
  const blocked=applyArcadeAction({...run,position:[0,1]},{type:'move',direction:'down'});
  assert.equal(blocked.ok,false);
  for(let i=0;i<4;i++)run=applyArcadeAction(run,{type:'move',direction:'right'}).run;
  for(let i=0;i<4;i++)run=applyArcadeAction(run,{type:'move',direction:'down'}).run;
  assert.equal(run.status,'complete');
  assert.equal(validateArcadeCompletion(run),true);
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
  let run=createArcadeRun('core-keeper',20,9);
  for(let i=0;i<4;i++)run=applyArcadeAction(run,{type:'move',direction:'right'}).run;
  for(let i=0;i<4;i++)run=applyArcadeAction(run,{type:'move',direction:'down'}).run;
  assert.equal(run.status,'complete');
  assert.equal(validateArcadeCompletion(run),true);
});
