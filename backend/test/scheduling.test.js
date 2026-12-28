import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { assertSchedulable, minutesUntil, parseScheduledFor } from '../src/scheduling.js';

const now = new Date('2026-12-01T12:00:00Z');
const at = (iso) => new Date(iso);

describe('scheduled delivery', () => {
  test('reads an ISO date and time', () => {
    assert.equal(parseScheduledFor('2026-12-01T18:00:00Z').getUTCHours(), 18);
    assert.throws(() => parseScheduledFor('next Thursday'), { statusCode: 400 });
  });

  test('delivers up to closing time and not after', () => {
    assert.doesNotThrow(() => assertSchedulable(at('2026-12-01T22:59:00Z'), 'STANDARD', now));
    assert.throws(() => assertSchedulable(at('2026-12-01T23:00:00Z'), 'STANDARD', now), { statusCode: 422 });
  });

  test('counts the minutes to the slot', () => {
    assert.equal(minutesUntil(at('2026-12-01T14:30:00Z'), now), 150);
  });

  test('accepts a slot later the same day', () => {
    assert.doesNotThrow(() => assertSchedulable(at('2026-12-01T18:00:00Z'), 'STANDARD', now));
  });

  test('refuses slots that are too soon, too far out or after closing', () => {
    for (const slot of ['2026-12-01T12:30:00Z', '2026-12-20T18:00:00Z', '2026-12-02T03:00:00Z']) {
      assert.throws(() => assertSchedulable(at(slot), 'STANDARD', now), { statusCode: 422 }, slot);
    }
  });

  test('cannot schedule a teleport', () => {
    assert.throws(() => assertSchedulable(at('2026-12-01T18:00:00Z'), 'TELEPORT', now), { statusCode: 422 });
  });
});
