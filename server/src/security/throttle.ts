import { prisma } from "../db.js";

const WINDOW_FAILURES = 5;

function lockMs(failures: number) {
  if (failures < WINDOW_FAILURES) return 0;
  const extra = Math.min(failures - WINDOW_FAILURES, 6);
  return Math.min(15 * 60 * 1000, 30_000 * 2 ** extra);
}

export async function assertNotThrottled(keys: string[]) {
  const rows = await prisma.authThrottle.findMany({ where: { id: { in: keys } } });
  const now = Date.now();
  for (const row of rows) {
    if (row.lockedUntil && row.lockedUntil.getTime() > now) {
      throw new Error("Too many attempts. Try again later.");
    }
  }
}

export async function recordAuthFailure(keys: string[]) {
  for (const id of keys) {
    const current = await prisma.authThrottle.findUnique({ where: { id } });
    const failures = (current?.failures || 0) + 1;
    const delay = lockMs(failures);
    await prisma.authThrottle.upsert({
      where: { id },
      create: { id, failures, lockedUntil: delay ? new Date(Date.now() + delay) : null },
      update: { failures, lockedUntil: delay ? new Date(Date.now() + delay) : null },
    });
  }
}

export async function clearAuthFailures(keys: string[]) {
  await prisma.authThrottle.deleteMany({ where: { id: { in: keys } } });
}

export function throttleKeys(kind: string, ip: string, account: string) {
  return [`${kind}:ip:${ip || "unknown"}`, `${kind}:acct:${account.trim().toLowerCase() || "unknown"}`];
}
