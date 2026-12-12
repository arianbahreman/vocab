# Users Database Plan — Proposal

**Status: proposal awaiting human approval. Not approved.** No code or schema has been created.

Evidence labels: **EVIDENCED** = cited from inspected repo files; **ASSUMED** = planner proposal/inference with no supporting source in the repo.

Current state **EVIDENCED**: public read-only vocabulary library (`app/page.tsx` — "Read-only library"), Supabase Postgres with `vocabulary_concept`, `lexical_form(id text PK, concept_id FK)`, `form_localization`, and noun/verb/adjective/phrase detail tables (`supabase/migrations/20260101000000_vocabulary.sql:14-77`), RLS deny-all with server-only service-role access (`client.ts:25-27`, `persistSession:false`). Supabase Auth email/password is enabled locally with signup on, confirmations **OFF**, minimum password 6, no OAuth (`supabase/config.jsonc:192-268`); no auth library is installed (`package.json`). There is **no** users, exams, likes, or scores code/schema today **EVIDENCED** (grep across repo).

Human-locked constraints: Supabase Auth email+password; account required for everything; v1 = likes/scores only, exam entity deferred; small beta <1k users/6 months.

---

## 1. OBJECTIVE
Give every beta learner a private, account-bound place to save vocabulary forms and record per-form progress in the existing Supabase project, without breaking the current vocabulary schema.

## 2. USER & MARKET
- **Who (ASSUMED, Marketing/PM):** small invited cohort of self-directed en/fr/zh-Hans learners who value a curated personal collection over a public dictionary — inferred from brand copy "lexicon / A quiet place for words / YOUR PERSONAL COLLECTION" **EVIDENCED** (`app/page.tsx:18-31`). No competitor, channel, analytics, interview, waitlist, or retention evidence exists in the repo **EVIDENCED** (absence noted by Marketing, CEO, Designer independently). <1k/6mo is a locked cap, not a forecast **ASSUMED**.
- **Implication (all five roles agree):** demand for mandatory registration is the least-evidenced load-bearing assumption. Do not claim market size, conversion, or competitive superiority (**ASSUMED** differentiator = curation/grammar depth only).

## 3. SCOPE
**In (v1):**
- Identity via Supabase Auth `auth.users` only — no custom password/email table **EVIDENCED** feasible (Auth enabled, `config.jsonc:260-268`); no passwords/emails duplicated into app tables (Engineer, CEO).
- Minimal `profiles` row 1:1 with auth user (see Open Decision 1 for fields) **ASSUMED proposal**.
- `user_favorites(user_id, lexical_form_id, created_at)`, PK `(user_id, lexical_form_id)`, FKs cascade on user/form delete — "like" = saving the exact visible `lexical_form` (CEO, PM, Designer, Marketing, Engineer all converge; UX rationale: users browse locale/POS-specific forms **EVIDENCED** `app/page.tsx:44-56`).
- `user_form_progress(user_id, lexical_form_id, attempts, correct_count, last_score, best_score, last_attempt_at, …)` aggregate only — **fields frozen only after Open Decision 2** (PM/Engineer).
- Account gate on the library; signup/login/logout/forgot-password; owner-only favorites/progress; verified account deletion cascading all user rows; forward-only new migration, existing vocab tables/seed/service-role reads untouched **EVIDENCED** required by `docs/INFRASTRUCTURE.md:44-57`.
- Cross-user isolation tests, backup/restore rehearsal before external invites **EVIDENCED** required (`docs/INFRASTRUCTURE.md:76-82`).

**Out (v1), with reason:** exam entity/sessions/question banks/grading (locked out; revisit trigger in §5) · OAuth/social/passkeys (not configured **EVIDENCED**; defer) · custom passwords, admin console, roles, payments, notifications · public profiles, leaderboards, sharing, comments, streaks, recommendations (no evidence of demand; privacy surface) · stored concept-level favorites (derive grouping via `lexical_form.concept_id` **EVIDENCED** FK exists) · append-only attempt history (defer unless audit/trend need proven — PM, Designer).

**Deferred:** exams, attempt history, concept favorites, public/preview library — each gated on the evidence triggers in §5, and public preview additionally requires reversing your locked gate (Open Decision 5).

## 4. APPROACH
Phases reconciled from PM sequencing + Engineer spikes (Engineer critique: spikes must precede schema commitment):

0. **Freeze definitions (PM, 0.5–1d ASSUMED)** — favorite target, score source/scale/headline, confirmation posture, metric thresholds (Open Decisions 2–4).
1. **Spike A (Engineer, part of 2–5d ASSUMED):** `@supabase/ssr` + Next 16 `proxy.ts` cookie refresh/redirect — Next 16 Proxy is optimistic-only and `cookies()` writes belong in Server Functions **EVIDENCED** (`node_modules/next/dist/docs/.../proxy.md`, `cookies.md`); verify no refresh loop/prerender breakage on gated `app/page.tsx`.
2. **Spike B (Engineer/Ops):** hosted parity — real SMTP confirmation/reset delivery, site URL/redirects, staging `db push`, restore rehearsal. Local `config.jsonc` is localhost-only with SMTP commented out **EVIDENCED** (`config.jsonc:194-200,281-290`); hosted parity is unverified **ASSUMED**.
3. **Migration (1–3d ASSUMED, Engineer):** new timestamped migration — `profiles(id uuid PK FK→auth.users CASCADE, …)`, `user_favorites`, `user_form_progress` FK→profiles/form CASCADE, PKs as above, checks (`attempts>=0`, `correct_count<=attempts`, scores 0–100 if retained), indexes `(user_id, created_at DESC)` / `(user_id, last_attempt_at DESC)`, `handle_new_user` trigger + backfill, `touch_updated_at`. Verify `db reset` + seed still work **EVIDENCED** path in `README.md:11-21`.
4. **Auth + gate (3–6d ASSUMED, Engineer; flows per Designer):** three distinct clients (existing service-role unchanged; SSR server client using `auth.getUser()`; Proxy optimistic redirect only), DAL `verifySession()` before any library/user query, login/signup/reset Server Actions, return-to-intended-page after login, generic errors (no account enumeration), session-expiry preservation.
5. **Favorites, then progress (3–6d ASSUMED):** favorites first (unambiguous semantics, PM); progress only after score freeze. Server-mediated writes scoped by session `user_id` (see Decisions Made).
6. **Hardening/ops (2–4d + unknown waiting time ASSUMED):** confirmation/SMTP prod config, deletion flow + runbook, abuse monitoring, backup/restore rehearsal, rollout schema-first.

**Effort (ASSUMED ranges, not commitments):** Engineer 11–24 person-days single-developer basis, excluding hosted SMTP lead time; PM 1–3 weeks — numerically overlapping but differently scoped. CEO/Marketing: effort **UNKNOWN** without velocity/spike evidence. Reconciled read: **11–24 person-days plus unknown SMTP/backup waiting time, to be re-ranged after Spikes A+B.** No calendar date should be committed before those spikes.

## 5. SUCCESS METRICS
All thresholds below are **ASSUMED proposals requiring your pre-launch adoption** (critiqued by every role as currently unsupported — no baseline, cohort, or denominator is evidenced):
- **Primary activation:** % of signups creating ≥1 favorite OR recording ≥1 progress action within 7 days (PM/Engineer definition).
- **Retention:** % of activated accounts returning after day 7 / in week 2 (CEO: ≥25% day-7 return proposed).
- **Engagement:** % of weekly actives with favorite; % recording progress on ≥2 forms (CEO proposed ≥30% each).
- **Safety/ops (non-negotiable):** zero cross-user exposures; one successful restore rehearsal **EVIDENCED** required before durability claims.
- **CEO kill/pause criteria (ASSUMED, for your approval):** <15% of first 100 signups return within 30 days with <10% ever using favorites/progress; any confirmed cross-user leak; inability to restore user data; support/abuse burden exceeding capacity. Consequence = stop investing in scores/exams and revisit scope — **not** automatic gate reversal (Open Decision 5).
- **Exam revisit trigger (ASSUMED, PM):** scores used by ≥20% of activated users over 30 days, plus evidenced exam intent (Marketing critique: clicks alone insufficient).

## 6. KEY RISKS
1. **Gate kills adoption; zero demand evidence** — Owner: PM/Marketing. Mitigate: pre-committed metrics (§5), concierge/interview signal (5–15 learners **ASSUMED** proposal, Marketing/Designer — note CEO critique: socially compliant invitees may mislead), one-line gate value copy (Designer).
2. **Cross-user leak via service-role bypass** — Owner: Engineer. Service role bypasses RLS **EVIDENCED** (`docs/INFRASTRUCTURE.md:40,49`); one missing `user_id` filter exposes data. Mitigate: central DAL session check, negative tests (A cannot read/modify/delete B's rows), RLS-switch trigger defined before wider launch (Engineer critique of CEO deferral).
3. **Fake/unrecoverable accounts** — Owner: Engineer/Ops + you. Confirmations OFF + pw min 6 **EVIDENCED** (`config.jsonc:218-222,268`). Mitigate: Spike B proves confirmation/reset or you explicitly accept typo/disposable-account risk (Open Decision 3).
4. **Incomparable/misleading scores** — Owner: PM/Designer. Mixing self-mark vs item-check into one number misleads (PM, Designer, CEO critiques). Mitigate: freeze `score_source` separation before migration; no `mastered` claims without comprehension testing.
5. **User data less durable than assumed** — Owner: Operator. Backup/PITR depends on plan **EVIDENCED** (`docs/INFRASTRUCTURE.md:76-82`). Mitigate: confirm plan, record RPO/RTO + restore owner, rehearse before invites; never market saved progress as durable until then.

## 7. DECISIONS MADE
- **Form-level, not concept-level, favorites/progress** — resolved provisionally for form-level (CEO, PM, Marketing, Engineer; Designer dissent preserved: mental model unproven, needs comprehension check). Grouping by concept may be derived in UI via `concept_id`, never silently merged across locales.
- **No custom users/password table; `auth.users` is sole identity** — unanimous.
- **Server-mediated access for v1** — resolved in favor of Engineer/CEO over PM's ambiguous "authenticated reads published only" and Designer's "RLS-or-mediation equivalent": vocab tables stay deny-all **EVIDENCED** (`migration:83-90`); DAL/service-role scoped by verified session is the only path; direct authenticated PostgREST + RLS policies deferred to a Phase-2 spike. Engineer critique was decisive: the options are not interchangeable.
- **Favorites before progress; aggregate-only scores; forward-only migration; deletion-before-invites** — PM/Engineer/CEO sequencing, uncontested.
- **Spikes before build commitment; effort re-ranged after spikes** — Engineer/PM over CEO's UNKNOWN and Designer's design-only estimate.

## 8. OPEN DECISIONS FOR HUMAN
1. **Profiles now or later, and which fields?** B/E mandate `profiles` (E adds trigger+backfill+`preferred_locale`); A defers; C conditional. *Recommendation (Engineer+PM):* minimal `profiles(id, preferred_locale nullable, created_at, updated_at)` as FK parent; defer `display_name` (no evidenced need; CEO/Designer critique). Default locale currently `en` **EVIDENCED** (`app/page.tsx:46`).
2. **What is a "score"? (biggest schema blocker)** A: `last_score` only. B: last+best+`score_source`. C: self-check Known/Learning + derived mastery. D: attempts/correct aggregate. E: last+best+`mastered_at`. No score-writing activity exists today **EVIDENCED**. *Recommendation (PM):* freeze one writer (self-mark *or* item-check, never merged), scale, and headline signal before migration; store `score_source` if both ever exist. Drop `mastered_at`/mastery language unless comprehension-tested (Designer critique).
3. **Confirmation/password posture at beta entry?** A defers hardening to wider launch; C designs around OFF; E spikes ON + min ≥8. PM/Engineer critiques: this is a beta-entry decision, not a scale decision. *Recommendation:* hardened posture proven in Spike B before invites, with Designer's verification-holding/resend/typo-recovery flows designed — or your explicit written acceptance of OFF/min-6 risk.
4. **One metric set to pre-register:** A (25/30/15/10%, first 100), B (<15% activate 7d, <10% wk-2), C (<10% ever act), D (owner sets later), E (<20% of ≥30, >5% reset failures) — mutually incompatible, all **ASSUMED**. *Recommendation:* adopt §5 definitions now; interim learning review at ~30 signups (not a kill), decision review at 100 signups or 90 days. You must set the actual numbers.
5. **Is the gate absolute?** Locked "account for everything" vs A/B/C/D/E fallback proposals (revert to public, teaser preview, invite-only). *Recommendation:* confirm gate is non-negotiable for v1; kill criteria trigger a new human scope decision, not an automatic ungating. Also decide here: **open signup vs invite-only** (D assumes invites; config currently open **EVIDENCED** `enable_signup:true`) — invites contaminate activation metrics if manually onboarded (Designer critique).
6. **Validation-first or build-first?** D: concierge-test demand before building. CEO/Designer: small reachable samples may be unrepresentative, but 5–8 interviews can still settle form-vs-concept comprehension. *Recommendation:* run a narrow comprehension test (form vs concept, score label meaning) in Phase 0; do not treat it as demand proof.
7. **Deletion strength + data promises:** typed DELETE only (E) vs DELETE+password re-entry + logout-everywhere (C) vs verified cascade (A); export/retention/jurisdiction unowned (D/E/PM critique). *Recommendation:* minimum launch promise = verified deletion cascading profile/favorites/progress + session invalidation, with re-auth strength and export explicitly decided by you before invites.

## 9. CONFIDENCE
**Overall: low-to-medium.** Confidence is medium that the form-level two-table design on existing Supabase/Next 16 is buildable (schema/config facts **EVIDENCED**, Engineer), and low that invited users will register and use favorites/scores (no demand, comprehension, or hosted-parity evidence — Marketing low, all roles flag). **Single biggest unknown:** whether anyone will tolerate the account gate for likes/scores — and what score-generating activity would make a score meaningful — since neither is evidenced anywhere in the repo today.

---

**Escalation:** Open Decisions 2, 3, and 5 are load-bearing and mutually dependent (score semantics × account trust × gate absoluteness); the plan should not proceed to migration until you rule on them.
