# shiksha-pariksha-backend/src/services/auth.service.js

- invalid · function · L8-L8 — invalid = ()
- fail · function · L9-L9 — fail = (statusCode, message, code)
- blockedReason · function · L18-L22 — function blockedReason(user)
- AuthService · class · L24-L216 — class AuthService
- login · method · L29-L65 — static async login(identifier, password, ip, device)
- loginWithVskCode · method · L68-L74 — static async loginWithVskCode(code, ip, device)
- issueSession · method · L77-L105 — static async issueSession(user, { method = 'password', device = 'desktop' } = {})
- refresh · method · L110-L144 — static async refresh(plainToken)
- logout · method · L149-L153 — static async logout(plainToken)
- registrationStatus · method · L159-L176 — static async registrationStatus(rawPhone)
- register · method · L182-L207 — static async register({ full_name, phone: rawPhone, password })
- adminCreateUser · method · L212-L215 — static async adminCreateUser(fields, createdBy)
