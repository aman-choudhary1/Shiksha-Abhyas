---
title: "Shiksha Abhyas dashboard: compare dates with the query parameters directly, never through a shared filter table"
author: Anubhav-codes
date: 2026-12-23
branch: anubhav
cost: { minutes: 28, tokens: 269801 }
id: l-7168fc77
scope: repo
status: active
src: agent
touches:
  - shiksha-pariksha-backend/src/config/db.js
  - shiksha-pariksha-backend/src/services/analytics.service.js
  - shiksha-pariksha-backend/src/services/report.service.js
  - shiksha-pariksha-backend/src/routes/admin.routes.js
---

## Decided
The admin and TV dashboards timed out because every query read its filters from a small shared WITH table. Postgres cannot see the dates through it, so it guessed row counts and picked nested scans. Filters are now compared with the parameters directly; the WITH table stays only to give all nine parameters a type.
Schools and roles are totalled once and joined, not recounted per school. Subject, topic and hardest-question panels share one pass over the answers.
Results are kept 1 minute per filter (answer panels 10 minutes) and simultaneous requests share one run. Dashboard queries have their own 4 connections, so a heavy report cannot take the ones learners need during a test.

In the code: Shiksha-Abhyas/shiksha-pariksha-backend/src/services/analytics.service.js, src/config/db.js (reportQuery), migrations/021_answers_by_question.sql, scripts/verify_analytics.js.

## Tried and ruled out
More sort memory (32MB) and turning JIT off changed total time by about 5%: not worth a server setting.
A covering index on answers: it would make every changed answer during a test slower to save.
A stored daily summary per question: needs role and district in every row, so it is hardly smaller than the answers. Reconsider when the answer panels pass about 20 seconds.

## Watch out
The old queries failed at only 2,500 attempts, so check new report queries on a few thousand attempts, not on demo data.
To compare with the old code, run it with enable_nestloop=off: same numbers, and it finishes.
Migration 021 blocks saving answers while it builds (13 s for 6.9M rows): run it outside test hours.
