import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { MAX_ADDRESSES, addressDto, assertAddressLimit, nextDefaultId, parseAddress } from '../src/addresses.js';

describe('parseAddress', () => {
  test('trims the label and line and defaults to Earth', () => {
    const address = parseAddress({ label: '  Home ', line: ' 42 Slartibartfast Way ' });
    assert.deepEqual(address, { label: 'Home', line: '42 Slartibartfast Way', planet: 'EARTH', isDefault: false });
  });

  test('only a real true makes an address the default', () => {
    assert.equal(parseAddress({ label: 'a', line: 'b', isDefault: true }).isDefault, true);
    assert.equal(parseAddress({ label: 'a', line: 'b', isDefault: 'yes' }).isDefault, false);
  });

  test('refuses a missing or overlong label', () => {
    assert.throws(() => parseAddress({ line: 'x' }), { statusCode: 400 });
    assert.throws(() => parseAddress({ label: 'x'.repeat(41), line: 'x' }), { statusCode: 400 });
  });

  test('refuses a missing or overlong street address', () => {
    assert.throws(() => parseAddress({ label: 'Home', line: '   ' }), { statusCode: 400 });
    assert.throws(() => parseAddress({ label: 'Home', line: 'x'.repeat(121) }), { statusCode: 400 });
  });

  test('refuses an unknown planet', () => {
    assert.throws(() => parseAddress({ label: 'Home', line: 'x', planet: 'PLUTO' }), {
      message: 'Unknown planet PLUTO',
    });
  });
});

describe('address limit', () => {
  test('allows saving until the limit is reached', () => {
    assert.doesNotThrow(() => assertAddressLimit(MAX_ADDRESSES - 1));
    assert.throws(() => assertAddressLimit(MAX_ADDRESSES), { statusCode: 400 });
  });
});

describe('addressDto', () => {
  test('renames the database columns', () => {
    const row = { id: 7, label: 'Work', line: '1 Factory Floor', planet: 'MAGRATHEA', is_default: true, user_id: 3 };
    assert.deepEqual(addressDto(row), { id: 7, label: 'Work', line: '1 Factory Floor', planet: 'MAGRATHEA', isDefault: true });
  });
});

describe('nextDefaultId', () => {
  const rows = [
    { id: 1, is_default: true },
    { id: 4, is_default: false },
    { id: 2, is_default: false },
  ];

  test('does nothing when the removed address was not the default', () => {
    assert.equal(nextDefaultId(rows, { id: 4, is_default: false }), null);
  });

  test('gives the default to the newest remaining address', () => {
    assert.equal(nextDefaultId(rows, rows[0]), 4);
  });

  test('has no successor when the last address goes', () => {
    assert.equal(nextDefaultId([rows[0]], rows[0]), null);
  });
});
