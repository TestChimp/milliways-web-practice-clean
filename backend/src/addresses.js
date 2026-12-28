// Rules for the address book (/addresses).

import { CheckoutError, PLANETS } from './checkout.js';

export const MAX_ADDRESSES = 5;
const MAX_LABEL_LENGTH = 40;
const MAX_LINE_LENGTH = 120;

/** Reads and validates the body of POST /addresses. */
export function parseAddress(body) {
  const label = String(body.label ?? '').trim();
  const line = String(body.line ?? '').trim();
  const planet = body.planet ?? 'EARTH';

  if (!label || label.length > MAX_LABEL_LENGTH) {
    throw new CheckoutError(400, `Give the address a label of up to ${MAX_LABEL_LENGTH} characters`);
  }
  if (!line || line.length > MAX_LINE_LENGTH) {
    throw new CheckoutError(400, `Enter a street address of up to ${MAX_LINE_LENGTH} characters`);
  }
  if (!PLANETS.includes(planet)) {
    throw new CheckoutError(400, `Unknown planet ${planet}`);
  }
  return { label, line, planet, isDefault: body.isDefault === true };
}

export function assertAddressLimit(savedCount) {
  if (savedCount >= MAX_ADDRESSES) {
    throw new CheckoutError(400, `You can save up to ${MAX_ADDRESSES} addresses`);
  }
}

export function addressDto(row) {
  return {
    id: row.id,
    label: row.label,
    line: row.line,
    planet: row.planet,
    isDefault: row.is_default,
  };
}

/** When the default address is deleted, the newest remaining one takes its place. */
export function nextDefaultId(rows, removed) {
  if (!removed.is_default) return null;
  const remaining = rows.filter((row) => row.id !== removed.id);
  return remaining.length ? Math.max(...remaining.map((row) => row.id)) : null;
}
