import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCADE_GAME_IDS } from '../src/core/minigames.js';
import { create2048State, move2048, createGuessNumberState, submitNumberGuess, createDinoState, jumpDino, stepDino } from '../src/minigames/arcade-extra.js';

test('Arcade catalogue includes 2048, Guess the Number and Dino Run',()=>{
  for(const id of ['2048','guess-number','dino-run'])assert.ok(ARCADE_GAME_IDS.includes(id),id+' is selectable');
});

test('2048 board creation is deterministic and valid moves merge once per turn',()=>{
  assert.deepEqual(create2048State(44),create2048State(44));
  const initial=create2048State(44);
  assert.equal(initial.board.length,16);
  assert.equal(initial.board.filter(Boolean).length,2);
  const crafted={...initial,board:[2,2,2,2,0,0,0,0,0,0,0,0,0,0,0,0],score:0};
  const moved=move2048(crafted,'left');
  assert.deepEqual(moved.board.slice(0,2),[4,4]);
  assert.equal(moved.score,8);
  assert.equal(moved.moves,1);
  assert.ok([10,12].includes(moved.board.reduce((sum,value)=>sum+value,0)));
  assert.equal(move2048(moved,'sideways'),moved);
});

test('2048 detects a 2048 win and a full immovable board',()=>{
  const winning={board:[1024,1024,0,0,...Array(12).fill(0)],score:0,moves:0,status:'playing',rngState:7,lastMerge:0};
  assert.equal(move2048(winning,'left').status,'won');
  const stuck={board:[2,4,2,4,4,2,4,2,2,4,2,4,4,2,4,2],score:0,moves:0,status:'playing',rngState:7,lastMerge:0};
  assert.equal(move2048(stuck,'left').status,'over');
});

test('Guess the Number awards score for correct answers and compounds streak bonuses',()=>{
  let state=createGuessNumberState(1,123);
  const first=submitNumberGuess(state,state.target);
  assert.equal(first.result,'correct');
  assert.ok(first.points>=95,'a correct guess scores enough to contribute Gem progress');
  assert.equal(first.state.streak,1);
  const second=submitNumberGuess(first.state,first.state.target);
  assert.equal(second.state.streak,2);
  assert.ok(second.points>first.points);
  const wrong=submitNumberGuess(second.state,second.state.target===1?2:1);
  assert.ok(['higher','lower','reveal'].includes(wrong.result));
  assert.equal(wrong.state.streak,0);
});

test('Dino Run jumps, advances distance and detects collisions',()=>{
  const initial=createDinoState(1);
  const jumped=jumpDino(initial);
  assert.ok(jumped.jumpFrames>0);
  const advanced=stepDino(jumped);
  assert.ok(advanced.distance>0);
  assert.ok(advanced.obstacles[0].x<initial.obstacles[0].x);
  const collision=stepDino({...initial,obstacles:[{id:9,x:19,width:7}],jumpFrames:0});
  assert.equal(collision.status,'over');
});
