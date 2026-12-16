# shiksha-pariksha-backend/src/services/vskSso.service.js

- SsoError · class · L24-L30 — class SsoError extends Error
- constructor · method · L25-L29 — constructor(statusCode, message, code)
- configured · function · L32-L32 — configured = ()
- post · function · L36-L53 — async function post(path, body, ip)
- upstreamError · function · L55-L69 — function upstreamError(status, data)
- claimsOf · function · L73-L79 — function claimsOf(token)
- teacherFrom · function · L82-L94 — function teacherFrom(data)
- provision · function · L97-L112 — async function provision(teacher)
- loginWithPassword · function · L115-L120 — async function loginWithPassword(loginId, password, ip)
- loginWithCode · function · L123-L128 — async function loginWithCode(code, ip)
