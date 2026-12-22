/**
 * An Indian mobile number as its 10 digits, or null.
 * Accepts "98765 43210", "+91 98765-43210", "09876543210".
 */
function normalizePhone(value) {
  let d = String(value || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/* SQL: a stored phone (any format) reduced to its last 10 digits, to compare with normalizePhone */
const PHONE_DIGITS_SQL = "right(regexp_replace(COALESCE(phone, ''), '\\D', '', 'g'), 10)";

module.exports = { normalizePhone, PHONE_DIGITS_SQL };
