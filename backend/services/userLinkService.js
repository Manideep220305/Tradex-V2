const { createClerkClient, getAuth } = require('@clerk/express');

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY,
});

const buildDisplayName = ({ firstName, lastName, username, email }) => {
  const fullName = `${firstName || ''} ${lastName || ''}`.trim();
  if (fullName) return fullName;
  if (username) return username;
  if (email) return email.split('@')[0];
  return 'Trader';
};

const buildPlaceholderEmail = (clerkUserId) => `${clerkUserId}@clerk.local`;

const getAuthObject = (req) => {
  if (!req) {
    return {};
  }

  if (typeof req.auth === 'function') {
    try {
      return req.auth() || {};
    } catch (_error) {
      // Fall through to getAuth fallback.
    }
  }

  if (req.auth && typeof req.auth === 'object') {
    return req.auth;
  }

  try {
    return getAuth(req) || {};
  } catch (_error) {
    return {};
  }
};

const getClaims = (req) => {
  const authObject = getAuthObject(req);

  return (
    authObject.sessionClaims ||
    authObject.claims ||
    req.sessionClaims ||
    {}
  );
};

const getFirstNonEmptyString = (values = []) => {
  const value = values.find((item) => typeof item === 'string' && item.trim().length > 0);
  return value ? value.trim() : null;
};

const getClerkUserIdFromRequest = (req) => {
  const claims = getClaims(req);
  const authObject = getAuthObject(req);
  return getFirstNonEmptyString([
    authObject.userId,
    authObject.user?.id,
    claims.sub,
    claims.user_id,
    claims.userId,
    claims.uid,
  ]);
};

const getEmailFromRequest = (req) => {
  const claims = getClaims(req);
  const emailFromClaims = getFirstNonEmptyString([
    claims.email,
    claims.email_address,
    claims.primary_email_address,
    claims.primaryEmailAddress,
    Array.isArray(claims.email_addresses) ? claims.email_addresses[0] : null,
    Array.isArray(claims.emailAddresses) ? claims.emailAddresses[0] : null,
  ]);

  return emailFromClaims || req.user?.email || null;
};

const getPrimaryEmailFromClerkUser = (clerkUser) => {
  const emailAddresses = Array.isArray(clerkUser?.emailAddresses)
    ? clerkUser.emailAddresses
    : Array.isArray(clerkUser?.email_addresses)
      ? clerkUser.email_addresses
      : [];

  if (emailAddresses.length === 0) {
    return null;
  }

  const primaryId = clerkUser?.primaryEmailAddressId || clerkUser?.primary_email_address_id;
  const primary = emailAddresses.find(
    (emailObj) => (emailObj?.id || null) === primaryId
  );

  if (primary?.emailAddress) return primary.emailAddress;
  if (primary?.email_address) return primary.email_address;

  return emailAddresses[0]?.emailAddress || emailAddresses[0]?.email_address || null;
};

const hydrateIdentityFromClerk = async (identity) => {
  if (!identity.clerkUserId) {
    return identity;
  }

  if (identity.email) {
    return identity;
  }

  try {
    const clerkUser = await clerkClient.users.getUser(identity.clerkUserId);
    return {
      ...identity,
      email: getPrimaryEmailFromClerkUser(clerkUser),
      firstName: identity.firstName || clerkUser?.firstName || clerkUser?.first_name || null,
      lastName: identity.lastName || clerkUser?.lastName || clerkUser?.last_name || null,
      username: identity.username || clerkUser?.username || null,
    };
  } catch (_error) {
    return identity;
  }
};

const getIdentityFromRequest = (req) => {
  const claims = getClaims(req);
  const email = getEmailFromRequest(req);

  return {
    clerkUserId: getClerkUserIdFromRequest(req),
    email,
    firstName: claims.first_name || claims.firstName || null,
    lastName: claims.last_name || claims.lastName || null,
    username: claims.username || claims.preferred_username || null,
  };
};

const ensurePostgresUserId = async (client, req) => {
  let identity = getIdentityFromRequest(req);
  identity = await hydrateIdentityFromClerk(identity);

  if (identity.clerkUserId) {
    const existing = await client.query(
      `SELECT clerk_user_id
       FROM users
       WHERE clerk_user_id = $1
       LIMIT 1`,
      [identity.clerkUserId]
    );

    if (existing.rowCount > 0) {
      return existing.rows[0].clerk_user_id;
    }

    const emailToPersist = identity.email || buildPlaceholderEmail(identity.clerkUserId);

    const name = buildDisplayName({
      firstName: identity.firstName,
      lastName: identity.lastName,
      username: identity.username,
      email: emailToPersist,
    });

    const upserted = await client.query(
      `INSERT INTO users (clerk_user_id, email, name, is_deleted, updated_at)
       VALUES ($1, $2, $3, FALSE, NOW())
       ON CONFLICT (clerk_user_id)
       DO UPDATE SET
         email = EXCLUDED.email,
         name = EXCLUDED.name,
          is_deleted = FALSE,
          updated_at = NOW()
       RETURNING clerk_user_id`,
      [identity.clerkUserId, emailToPersist, name]
    );

    return upserted.rows[0].clerk_user_id;
  }

  if (!identity.email) {
    return null;
  }

  const byEmail = await client.query(
    `SELECT clerk_user_id
     FROM users
     WHERE email = $1
     LIMIT 1`,
    [identity.email]
  );

  if (byEmail.rowCount === 0) {
    return null;
  }

  return byEmail.rows[0].clerk_user_id;
};

module.exports = {
  ensurePostgresUserId,
};
