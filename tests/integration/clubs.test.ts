import { expect, it } from 'vitest';
import { db } from '@/lib/db';
import { newMatch } from '@/server/matches';
import { deleteClub, listClubs, updateClub } from '@/server/clubs';
import type { Match } from '@/domain/types';

it('remembers clubs of matches, renames them in those matches and keeps them private', async () => {
  const userId = crypto.randomUUID(),
    otherId = crypto.randomUUID();
  for (const id of [userId, otherId])
    await db.user.create({
      data: {
        id,
        name: 'Clubs',
        email: `${id}@test.local`,
        passwordHash: 'unused-test-only',
        preferences: {},
        inventory: { equipment: [], outfits: [] },
      },
    });
  try {
    const input = {
      homeTeam: 'Étoile  FC',
      awayTeam: 'Union Sportive',
      practice: 'FOOT_11',
      kickoffAt: '2026-12-01T14:00:00Z',
      timezone: 'Europe/Paris',
    };
    const match = await newMatch(userId, input);
    await newMatch(userId, { ...input, homeTeam: 'etoile fc' });
    expect((await listClubs(userId, '', 1)).total).toBe(2);
    const [club] = (await listClubs(userId, 'etoile', 1)).clubs;
    await expect(updateClub(otherId, club.id, { name: 'X', logoId: null })).rejects.toThrow(
      'NOT_FOUND',
    );
    await expect(
      updateClub(userId, club.id, { name: 'union sportive', logoId: null }),
    ).rejects.toThrow('CLUB_EXISTS');
    await updateClub(userId, club.id, { name: 'Étoile Paris', logoId: null });
    const row = await db.match.findUniqueOrThrow({ where: { id: match.id } });
    expect((row.state as unknown as Match).homeTeam).toBe('Étoile Paris');
    expect((row.state as unknown as Match).version).toBe(row.version);
    expect(row.version).toBe(match.version + 1);
    await expect(deleteClub(otherId, club.id)).rejects.toThrow('NOT_FOUND');
    await deleteClub(userId, club.id);
    expect((await listClubs(userId, '', 1)).total).toBe(1);
    expect(await db.match.count({ where: { userId } })).toBe(2);
  } finally {
    await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
  }
});
