// BAD CODE ON PURPOSE. Never copy from this file.
// test/lint-rules.spec.ts runs oxlint on it and expects exactly one error per
// line marked "BANNED". Normal lint skips this folder (.oxlintrc.json).
import { Prisma as P } from "../../src/generated/prisma/client.js";
import type { PrismaService } from "../../src/prisma/prisma.service.js";

export async function unsafeQueries(prisma: PrismaService, userInput: string) {
  await prisma.$queryRawUnsafe(`SELECT * FROM organizations WHERE name = '${userInput}'`); // BANNED
  await prisma.$executeRawUnsafe(`DELETE FROM organizations WHERE name = '${userInput}'`); // BANNED
  return P.raw(userInput); // BANNED (renamed import, still caught)
}
