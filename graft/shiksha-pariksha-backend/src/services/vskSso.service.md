# shiksha-pariksha-backend/src/services/vskSso.service.js

- SsoError · class · L28-L34 — class SsoError extends Error
- constructor · method · L29-L33 — constructor(statusCode, message, code)
- configured · function · L36-L36 — configured = ()
- post · function · L40-L57 — async function post(path, body, ip)
- upstreamError · function · L59-L73 — function upstreamError(status, data)
- claimsOf · function · L77-L83 — function claimsOf(token)
- identityFrom · function · L92-L128 — function identityFrom(data)
- provision · function · L131-L151 — async function provision(who)
- loginWithPassword · function · L154-L159 — async function loginWithPassword(loginId, password, ip)
- loginWithCode · function · L162-L167 — async function loginWithCode(code, ip)
