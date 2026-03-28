const { Webhook } = require('svix');
const { pool } = require('../config/postgres');

const getPrimaryEmail = (userData) => {
  const emails = Array.isArray(userData?.email_addresses) ? userData.email_addresses : [];
  if (emails.length === 0) {
    return null;
  }

  const primary = emails.find((emailObj) => emailObj.id === userData?.primary_email_address_id);
  if (primary?.email_address) {
    return primary.email_address;
  }

  return emails[0]?.email_address || null;
};

const getDisplayName = (userData, email) => {
  const first = userData?.first_name?.trim() || '';
  const last = userData?.last_name?.trim() || '';
  const fullName = `${first} ${last}`.trim();

  if (fullName) {
    return fullName;
  }

  if (userData?.username) {
    return userData.username;
  }

  if (email) {
    return email.split('@')[0];
  }

  return 'Trader';
};

const handleClerkWebhook = async (req, res) => {
  try {
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return res.status(500).json({ message: 'CLERK_WEBHOOK_SECRET is not configured' });
    }

    const svixId = req.headers['svix-id'];
    const svixTimestamp = req.headers['svix-timestamp'];
    const svixSignature = req.headers['svix-signature'];

    if (!svixId || !svixTimestamp || !svixSignature) {
      return res.status(400).json({ message: 'Missing Svix headers' });
    }

    const payload = req.body.toString('utf8');

    let evt;
    try {
      const wh = new Webhook(webhookSecret);
      evt = wh.verify(payload, {
        'svix-id': svixId,
        'svix-timestamp': svixTimestamp,
        'svix-signature': svixSignature,
      });
    } catch (error) {
      return res.status(401).json({ message: 'Invalid webhook signature' });
    }

    const { type, data } = evt;

    if (type === 'user.created' || type === 'user.updated') {
      const clerkUserId = data?.id;
      const email = getPrimaryEmail(data);
      const name = getDisplayName(data, email);

      if (!clerkUserId || !email) {
        return res.status(400).json({ message: 'Webhook payload missing required user fields' });
      }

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

      return res.status(200).json({ ok: true });
    }

    if (type === 'user.deleted') {
      const clerkUserId = data?.id;
      if (!clerkUserId) {
        return res.status(400).json({ message: 'Webhook payload missing clerk user id' });
      }

      await pool.query('DELETE FROM users WHERE clerk_user_id = $1', [clerkUserId]);
      return res.status(200).json({ ok: true });
    }

    return res.status(200).json({ ok: true, ignored: true });
  } catch (error) {
    console.error('Clerk webhook processing failed:', error.message);
    return res.status(500).json({ message: 'Webhook processing failed' });
  }
};

module.exports = {
  handleClerkWebhook,
};
