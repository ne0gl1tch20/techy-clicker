import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProductionHistory, recordProductionHistory, getProductionHistorySummary } from '../src/core/production-history.js';

test('production history records hourly and daily generation and the best rate', () => {
  const state = { points: '125', productionRateScaled: '2500000000' };
  recordProductionHistory(state, '100', new Date(2026, 11, 17, 9, 10).getTime());
  const summary = getProductionHistorySummary(state);
  assert.equal(summary.history.hours[0].generated, '25');
  assert.equal(summary.history.days[0].generated, '25');
  assert.equal(summary.history.bestRate, '2500000000');
  assert.equal(summary.trackedHours, 1);
  assert.equal(summary.trackedDays, 1);
});

test('production history aggregates samples in the same period and keeps rolling bounds', () => {
  const state = { points: '10', productionRateScaled: '100' };
  const start = new Date(2026, 0, 1, 0, 5).getTime();
  recordProductionHistory(state, '0', start);
  state.points = '20';
  state.productionRateScaled = '200';
  recordProductionHistory(state, '10', start + 1000);
  assert.equal(state.productionHistory.hours[0].generated, '20');
  assert.equal(state.productionHistory.hours[0].samples, 2);
  for (let day = 1; day <= 40; day++) {
    const at = new Date(2026, 0, day + 1, 12).getTime();
    state.points = String(20 + day);
    recordProductionHistory(state, String(19 + day), at);
  }
  assert.equal(state.productionHistory.days.length, 30);
  assert.equal(state.productionHistory.hours.length, 41);
});

test('legacy saves receive an empty history without fabricated records', () => {
  const history = normalizeProductionHistory(undefined);
  assert.equal(history.startedAt, 0);
  assert.deepEqual(history.hours, []);
  assert.deepEqual(history.days, []);
  assert.equal(history.bestRate, '0');
});
