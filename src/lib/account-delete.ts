import "server-only";
import { removeCvFiles } from "./account-cv";
import { db, lockUser } from "./db";

/**
 * "Delete my account": the CV files first, then everything in the database at once. When storage fails, or the
 * database does, every row stays and the person can try again.
 */
export async function deleteAccount(userId: string) {
  await db().$transaction(
    async (tx) => {
      await lockUser(tx, userId);
      // Searches with this email from before sign-in existed, in case none were attached when they signed in.
      await tx.$executeRaw`
        UPDATE searches s SET user_id = u.id
        FROM users u
        WHERE u.id = ${userId}::uuid AND u.email_verified AND s.user_id IS NULL AND lower(s.email) = lower(u.email)`;
      await removeCvFiles(tx, userId);
      await tx.letter.deleteMany({ where: { userId } });
      await tx.application.deleteMany({ where: { job: { search: { userId } } } });
      await tx.job.deleteMany({ where: { search: { userId } } });
      await tx.search.deleteMany({ where: { userId } });
      await tx.cvUpload.deleteMany({ where: { userId } });
      await tx.cvCheck.deleteMany({ where: { userId } });
      await tx.session.deleteMany({ where: { userId } });
      await tx.account.deleteMany({ where: { userId } });
      await tx.user.deleteMany({ where: { id: userId } });
    },
    { timeout: 60_000 },
  );
}
