import test from 'node:test';
import assert from 'node:assert/strict';
import { getNewYearCountdownSchedule } from '../src/ui/newyear-countdown.js';

test('New Year countdown becomes a celebration immediately from January 1 through January 5', () => {
  for (const day of [1, 2, 3, 4, 5]) {
    const now = new Date(2027, 0, day, 12, 30);
    const schedule = getNewYearCountdownSchedule(now);
    assert.equal(schedule.startImmediately, true, 'January ' + day + ' starts in celebration mode');
    assert.equal(schedule.targetTime, now.getTime(), 'no hours-long countdown remains');
    assert.equal(schedule.seasonEndTime, new Date(2027, 0, 6).getTime());
  }
});

test('New Year countdown still targets local midnight before January 1', () => {
  const now = new Date(2026, 11, 31, 23, 59);
  const schedule = getNewYearCountdownSchedule(now);
  assert.equal(schedule.startImmediately, false);
  assert.equal(schedule.targetTime, new Date(2027, 0, 1).getTime());
  assert.equal(schedule.seasonEndTime, new Date(2027, 0, 6).getTime());
});

test('New Year celebration schedule expires at the end of January 5', () => {
  const jan5 = getNewYearCountdownSchedule(new Date(2027, 0, 5, 23, 59, 59));
  const jan6 = getNewYearCountdownSchedule(new Date(2027, 0, 6, 0, 0, 0));
  assert.equal(jan5.seasonEndTime, new Date(2027, 0, 6).getTime());
  assert.equal(jan6.startImmediately, false);
  assert.equal(jan6.seasonEndTime, 0);
});

test('countdown hides its clock and closes at the seasonal end', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/ui/newyear-countdown.js', import.meta.url), 'utf8');
  assert.match(source, /clock\.hidden=true/);
  assert.match(source, /setTimeout\(close,seasonEndTime-Date\.now\(\)\)/);
  assert.match(source, /if\(!fired\) overlay\.querySelector\('\.tc-newyear-clock'\)\.textContent/);
});
