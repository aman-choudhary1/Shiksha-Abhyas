const db = require('../config/db');

const AUTO_APPROVE = 'registration_auto_approve';

class SettingsService {
  /** Is every new self-registration approved straight away? A missing table or row means no. */
  static async autoApprove() {
    try {
      const r = await db.query('SELECT value FROM app_settings WHERE key = $1', [AUTO_APPROVE]);
      return r.rows[0]?.value === true;
    } catch (err) {
      console.warn('app_settings not readable:', err.message);
      return false;
    }
  }

  /** The approval mode for the admin panel, with who changed it last */
  static async registration() {
    const r = await db.query(
      `SELECT s.value, s.updated_at, u.full_name AS updated_by_name
         FROM app_settings s LEFT JOIN users u ON u.id = s.updated_by
        WHERE s.key = $1`,
      [AUTO_APPROVE]
    );
    const row = r.rows[0];
    return {
      auto_approve: row?.value === true,
      updated_at: row?.updated_at || null,
      updated_by_name: row?.updated_by_name || null,
    };
  }

  static async setAutoApprove(on, adminId) {
    if (typeof on !== 'boolean') throw Object.assign(new Error('auto_approve must be true or false'), { statusCode: 400 });
    await db.query(
      `INSERT INTO app_settings (key, value, updated_by, updated_at) VALUES ($1, $2::jsonb, $3, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
      [AUTO_APPROVE, JSON.stringify(on), adminId]
    );
    return SettingsService.registration();
  }
}

module.exports = SettingsService;
