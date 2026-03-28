require('dotenv').config();
const { createClerkClient } = require('@clerk/express');
const { pool } = require('../config/postgres');

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY,
});

const getPrimaryEmail = (user) => {
  const emails = Array.isArray(user?.emailAddresses)
    ? user.emailAddresses
    : Array.isArray(user?.email_addresses)
      ? user.email_addresses
      : [];

  if (emails.length === 0) return null;

  const primaryId = user?.primaryEmailAddressId || user?.primary_email_address_id;
  const primary = emails.find((emailObj) => emailObj?.id === primaryId);

  return (
    primary?.emailAddress ||
    primary?.email_address ||
    emails[0]?.emailAddress ||
    emails[0]?.email_address ||
    null
  );
};

const getDisplayName = (user, email) => {
  const firstName = user?.firstName || user?.first_name || '';
  const lastName = user?.lastName || user?.last_name || '';
  const full = `${firstName} ${lastName}`.trim();
  if (full) return full;
  if (user?.username) return user.username;
  if (email) return email.split('@')[0];
  return 'Trader';
};

const run = async () => {
  const summary = {
    fetched: 0,
    upserted: 0,
    skipped: 0,
  };

  try {
    const list = await clerkClient.users.getUserList({ limit: 100 });
    const users = list?.data || list || [];
    summary.fetched = users.length;

    for (const user of users) {
      const clerkUserId = user?.id;
      const email = getPrimaryEmail(user);
      if (!clerkUserId || !email) {
        summary.skipped += 1;
        continue;
      }

      const name = getDisplayName(user, email);

      await pool.query(
        `INSERT INTO users (clerk_user_id, email, name, is_deleted, updated_at)
         VALUES ($1, $2, $3, FALSE, NOW())
         ON CONFLICT (clerk_user_id)
         DO UPDATE SET
           email = EXCLUDED.email,
           name = EXCLUDED.name,
           is_deleted = FALSE,
           updated_at = NOW()`,
        [clerkUserId, email, name]
      );

      summary.upserted += 1;
    }

    console.log('Clerk sync completed:', summary);
  } catch (error) {
    console.error('Clerk sync failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

run();
