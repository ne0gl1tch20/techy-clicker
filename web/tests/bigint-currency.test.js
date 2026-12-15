import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toCurrencyBigInt, serializeCurrency, addCurrency, subtractCurrency,
  canAffordCurrency, compareCurrency, multiplyCurrency, formatCurrency, serializeCurrencyFields, toScaledBigInt, multiplyScaled, formatScaledRate, RATE_SCALE
} from '../src/core/bigint-currency.js';

test('currency primitives preserve values beyond Number.MAX_SAFE_INTEGER', () => {
  const huge = '900719925474099312345678901234567890';
  assert.equal(toCurrencyBigInt(huge).toString(), huge);
  assert.equal(addCurrency(huge, 10n).toString(), '900719925474099312345678901234567900');
  assert.equal(serializeCurrency(huge), huge);
});

test('legacy safe integer balances convert exactly', () => {
  assert.equal(toCurrencyBigInt(9007199254740991).toString(), '9007199254740991');
  assert.equal(toCurrencyBigInt('275').toString(), '275');
  assert.equal(toCurrencyBigInt(-1), 0n);
  assert.equal(toCurrencyBigInt(Number.MAX_SAFE_INTEGER + 1).toString(), '9007199254740992');
});

test('currency spending never goes negative and affordability is exact', () => {
  assert.equal(subtractCurrency('100000000000000000000', '99999999999999999999').toString(), '1');
  assert.equal(subtractCurrency(5, 6), null);
  assert.equal(canAffordCurrency('100000000000000000000', '99999999999999999999'), true);
  assert.equal(canAffordCurrency('99', '100'), false);
});

test('currency multiplication remains exact', () => {
  assert.equal(multiplyCurrency('12345678901234567890', 12).toString(), '148148146814814814680');
});

test('BigInt currency formatting supports existing suffixes and full values', () => {
  assert.equal(formatCurrency('1500'), '1.5K');
  assert.equal(formatCurrency('1234567890123'), '1.23T');
  assert.equal(formatCurrency('900719925474099312345678901234567890'), '900Dc');
  assert.equal(formatCurrency('1' + '0'.repeat(65)), '100Vgn');
  assert.equal(formatCurrency('1' + '0'.repeat(66)), '1.0e+66');
  assert.equal(formatCurrency('1' + '0'.repeat(67)), '1.0e+67');
  assert.equal(formatCurrency('1' + '0'.repeat(1000)), '1.0e+(1.0e+3)');
  assert.equal(formatCurrency('12345678901234567890', { compact: false }), '12,345,678,901,234,567,890');
});

test('scientific-notation display inputs are parsed into exact BigInt values', async () => {
  const { createFormatters } = await import('../src/ui/formatting.js');
  const format = createFormatters({ getSettings: () => ({ compact: true }), getLanguage: () => 'en' });
  assert.equal(format.format('1e+68'), '1.0e+68');
  assert.ok(format.format('1e+68').includes('e+68'));
});

test('save currency serialization produces JSON-safe decimal strings', () => {
  const result = serializeCurrencyFields({ points: 10n, gems: 20n, name: 'slot' });
  assert.deepEqual(result, { points: '10', gems: '20', name: 'slot' });
  assert.doesNotThrow(() => JSON.stringify(result));
});

test('infinite prices remain unaffordable instead of becoming zero-cost', () => {
  assert.equal(compareCurrency('999999999999999999999', Infinity), -1);
  assert.equal(compareCurrency(Infinity, 10), 1);
});

test('fixed-point rate helpers preserve decimal multipliers and format huge rates', () => {
  assert.equal(toScaledBigInt(0.1), 100000000n);
  assert.equal(multiplyScaled(2500000000n, toScaledBigInt(1.2)), 3000000000n);
  assert.equal(formatScaledRate('2500000000'), '2.5');
  assert.equal(formatScaledRate((BigInt('9007199254740992') * RATE_SCALE).toString()), '9Qa');
});
