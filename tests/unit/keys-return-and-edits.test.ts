import { expect, it } from 'vitest';
import { createMatch, applyOperation, requiresCheckout } from '@/domain/match';
import { normalizeStepPreferences } from '@/domain/step-settings';
import { templates } from '@/domain/templates';
import { actionSchema } from '@/server/validation';
import { preparationActions } from '../helpers/preparation';
import type { Match, OperationInput } from '@/domain/types';

const input = {
  homeTeam: 'A',
  awayTeam: 'B',
  practice: 'FOOT_11' as const,
  kickoffAt: '2026-12-01T14:00:00Z',
  timezone: 'Europe/Paris',
};
const act = (m: Match, action: OperationInput, occurredAt = '2026-12-01T13:00:00Z') =>
  applyOperation(m, {
    id: crypto.randomUUID(),
    matchId: m.id,
    deviceId: 'a',
    expectedVersion: m.version,
    fencingVersion: m.fencingVersion,
    occurredAt,
    action,
  });
function prepared(checkoutEnabled = true, keysEnabled = true) {
  const settings = { ...normalizeStepPreferences(), checkoutEnabled, keysEnabled };
  let m = act(createMatch(input, [], templates.FOOT_11, undefined, settings), { type: 'START' });
  for (const action of preparationActions(m)) m = act(m, action);
  return m;
}
const kickoff = (m: Match) => act(m, { type: 'KICKOFF', acknowledged: true });

it('asks to return the locker room keys after the checkout', () => {
  let m = kickoff(prepared());
  m = act(m, { type: 'SPORTCASH_CHECKOUT' });
  expect(requiresCheckout(m)).toBe(true);
  expect(actionSchema.safeParse({ type: 'KEYS_RETURNED' }).success).toBe(true);
  m = act(m, { type: 'KEYS_RETURNED' });
  expect(m.keys?.completedAt).toBeTruthy();
  expect(requiresCheckout(m)).toBe(false);
});
it('follows the journey settings for the keys step', () => {
  expect(requiresCheckout(kickoff(prepared(false, true)))).toBe(true);
  const off = kickoff(prepared(false, false));
  expect(requiresCheckout(off)).toBe(false);
  expect(() => act(off, { type: 'KEYS_RETURNED' })).toThrow('KEYS_UNAVAILABLE');
});
it('keeps locker rooms and kit colours editable after validation until kickoff', () => {
  let m = prepared();
  const validated = { locker: m.runs['team-lockers'].completedAt, kit: m.runs.kit.completedAt };
  const later = '2026-12-01T13:30:00Z';
  m = act(m, { type: 'LOCKER_ROOMS', rooms: { referee: '9' } }, later);
  m = act(m, { type: 'LOCKER_ROOMS', rooms: { home: '7', away: '8' } }, later);
  m = act(m, { type: 'COLORS', colors: { ...m.colors, home: ['Rouge'] } }, later);
  expect(m.lockerRooms).toEqual({ referee: '9', home: '7', away: '8' });
  expect(m.colors.home).toEqual(['Rouge']);
  // The validation time of the step does not move.
  expect(m.runs['team-lockers'].completedAt).toBe(validated.locker);
  expect(m.runs.kit.completedAt).toBe(validated.kit);
  expect(() => act(kickoff(m), { type: 'LOCKER_ROOMS', rooms: { referee: '1' } })).toThrow(
    'CLOSED',
  );
});
