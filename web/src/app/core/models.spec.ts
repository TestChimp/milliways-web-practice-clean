import { BackendOrder, buildScheduleSlots, canCancel } from './models';

const placedAt = Date.parse('2026-12-01T12:00:00Z');
const order: BackendOrder = {
  id: 1,
  status: 'received',
  totalCents: 2200,
  createdAt: '2026-12-01T12:00:00Z',
};

describe('canCancel', () => {
  it('offers cancelling for ten minutes', () => {
    expect(canCancel(order, placedAt + 9 * 60_000)).toBeTrue();
    expect(canCancel(order, placedAt + 11 * 60_000)).toBeFalse();
  });

  it('does not offer it for cancelled orders', () => {
    expect(canCancel({ ...order, status: 'cancelled' }, placedAt)).toBeFalse();
  });
});

describe('buildScheduleSlots', () => {
  it('starts on the next hour at least 75 minutes away', () => {
    const [first] = buildScheduleSlots(new Date('2026-12-01T12:00:00Z'));
    expect(first.value).toBe('2026-12-01T14:00:00.000Z');
  });

  it('skips the hours when the kitchen is closed', () => {
    const slots = buildScheduleSlots(new Date('2026-12-01T20:00:00Z'), 3);
    expect(slots.map((s) => s.value)).toEqual([
      '2026-12-01T22:00:00.000Z',
      '2026-12-02T11:00:00.000Z',
      '2026-12-02T12:00:00.000Z',
    ]);
  });
});
