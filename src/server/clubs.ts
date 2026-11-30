import { z } from 'zod';
import { db } from '@/lib/db';
import { Prisma } from '@/generated/prisma/client';
import { clubKey } from '@/domain/clubs';
import type { Match, MatchInput } from '@/domain/types';

export const CLUBS_PAGE_SIZE = 20;
const tidy = (name: string) => name.replace(/\s+/g, ' ').trim();
const clubSchema = z.object({
  name: z.string().trim().min(1).max(100),
  logoId: z.uuid().nullable(),
});

/** Adds the clubs of a saved match. An existing club only gains a logo it did not have. */
export async function rememberClubs(userId: string, input: MatchInput) {
  for (const [team, logoId] of [
    [input.homeTeam, input.homeLogoId],
    [input.awayTeam, input.awayLogoId],
  ] as const) {
    const name = tidy(team);
    await db.club.createMany({ data: [{ userId, name, logoId }], skipDuplicates: true });
    if (logoId)
      await db.club.updateMany({ where: { userId, name, logoId: null }, data: { logoId } });
  }
}

export async function listClubs(userId: string, query: string, page: number) {
  const where = { userId, name: { contains: tidy(query).slice(0, 100) } };
  const [total, clubs] = await Promise.all([
    db.club.count({ where }),
    db.club.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (Math.max(1, Math.floor(page) || 1) - 1) * CLUBS_PAGE_SIZE,
      take: CLUBS_PAGE_SIZE,
      select: { id: true, name: true, logoId: true },
    }),
  ]);
  return { clubs, total, pageSize: CLUBS_PAGE_SIZE };
}

/** Renames a club or changes its logo, and carries the change to the matches that name it. */
export async function updateClub(userId: string, id: string, input: unknown) {
  const parsed = clubSchema.parse(input);
  const name = tidy(parsed.name);
  const { logoId } = parsed;
  if (logoId && !(await db.mediaAsset.findFirst({ where: { id: logoId, userId } })))
    throw new Error('FORBIDDEN');
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`;
    const club = await tx.club.findFirst({ where: { id, userId } });
    if (!club) throw new Error('NOT_FOUND');
    if (await tx.club.findFirst({ where: { userId, name, id: { not: id } } }))
      throw new Error('CLUB_EXISTS');
    await tx.club.update({ where: { id }, data: { name, logoId } });
    const old = clubKey(club.name);
    for (const row of await tx.match.findMany({ where: { userId } })) {
      const match = row.state as unknown as Match;
      let changed = false;
      for (const side of ['home', 'away'] as const) {
        if (clubKey(match[`${side}Team`]) !== old) continue;
        match[`${side}Team`] = name;
        // Without a new logo, a match keeps the one it already shows.
        if (logoId !== club.logoId) match[`${side}LogoId`] = logoId ?? undefined;
        changed = true;
      }
      if (!changed) continue;
      match.version = row.version + 1;
      await tx.match.update({
        where: { id: row.id },
        data: {
          version: match.version,
          state: JSON.parse(JSON.stringify(match)) as Prisma.InputJsonValue,
        },
      });
    }
    return { id, name, logoId };
  });
}

/** Removes the club from the list only: matches keep their team name and logo. */
export async function deleteClub(userId: string, id: string) {
  const { count } = await db.club.deleteMany({ where: { id, userId } });
  if (!count) throw new Error('NOT_FOUND');
  return { deleted: true };
}
