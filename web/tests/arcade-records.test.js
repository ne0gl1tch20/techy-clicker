import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMinigameRecords } from '../src/core/database.js';

test('Arcade records normalize safely and retain per-game bests and stage progress',()=>{
  const records=normalizeMinigameRecords({
    'gem-rush':{bestScore:120.8,runs:4,completedStages:[1,2,2,99,-1,'3']},
    'bad-entry':null,
    '__proto__':{bestScore:999},
    'factory-flow':{bestScore:-5,runs:'bad',completedStages:'invalid'}
  });
  assert.deepEqual(records['gem-rush'],{bestScore:120,runs:4,completedStages:[1,2,3],medals:{}});
  assert.deepEqual(records['factory-flow'],{bestScore:0,runs:0,completedStages:[],medals:{}});
  assert.equal(Object.keys(records).length,2);
});

test('malformed or array Arcade record containers become empty',()=>{
  assert.deepEqual(normalizeMinigameRecords(null),{});
  assert.deepEqual(normalizeMinigameRecords([]),{});
  assert.deepEqual(normalizeMinigameRecords('bad'),{});
});


test('Arcade medals normalize by valid stage and medal rank',()=>{
  const records=normalizeMinigameRecords({'circuit-connect':{bestScore:50,runs:2,completedStages:[1,2],medals:{'1':'gold','2':'silver','3':'platinum','21':'gold','bad':'bronze'}}});
  assert.deepEqual(records['circuit-connect'].medals,{'1':'gold','2':'silver'});
});
