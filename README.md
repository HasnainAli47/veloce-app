# Veloce — AI-Powered Project Intake & Estimation Engine

Built for the CodeAcme Full-Stack AI Engineer assessment.

**Live demo:** [veloce-app.vercel.app](https://veloce-app.vercel.app)

---

## Setup

```bash
git clone https://github.com/hasnainali3/veloce-app
cd veloce-app
npm install
cp .env.example .env   # Fill in your credentials (see below)
npx prisma migrate dev
npm run dev
```

Seed demo users:
```bash
curl -X POST http://localhost:3000/api/seed
# Admin: admin@veloce.dev / admin123
# Reviewer: reviewer@veloce.dev / reviewer123
```

---

## Architecture

### Data Model

```
Brief ─┬─ AiAnalysis (1:1)   — structured AI output, overrideable
       ├─ Note[]             — threaded comments
       ├─ Event[]            — immutable audit log (never overwrite, append only)
       └─ Assignment[]       — reviewer assignments
```

**Key decisions:**
- `Brief.status` is a Prisma enum, not a string — enforces valid transitions at DB level
- Every status change creates an `Event` row — full audit trail without touching the brief row
- `AiAnalysis` is a separate table linked 1:1 — keeps the brief row lean and lets us store the raw AI response separately from the structured output
- Composite indexes on `(status, createdAt)` and `(briefId, createdAt)` support the most common query patterns

### Caching Strategy (Upstash Redis)

| Cache key | TTL | Invalidated on |
|---|---|---|
| `veloce:analytics:summary` | 60s | Any status change |
| `veloce:briefs:all` | 30s | Status change, new brief |
| `veloce:briefs:{status}` | 30s | Brief moved into/out of that status |

Cursor-based pagination is used for `/api/briefs` — `nextCursor` is the last item's `id`. This is O(1) vs offset pagination's O(n) for large datasets.

### AI Pipeline Design

1. **Submission arrives** (form or webhook) → brief saved to DB immediately → HTTP 201 returned
2. **AI analysis runs async** (background) → does not block the response
3. On completion → `AiAnalysis` row created + `Event` logged + SSE broadcast to dashboard
4. **Retry logic**: 3 attempts with exponential backoff (`1s, 2s, 3s`)
5. **Graceful fallback**: if all retries fail, a placeholder analysis is stored with error metadata in `rawResponse`
6. **Structured output**: `response_format: { type: "json_object" }` + field validation — never ship raw AI text to the DB

### Real-Time (Server-Sent Events)

- In-memory `Set<ReadableStreamDefaultController>` on the server
- SSE preferred over WebSockets: simpler, works on Vercel Edge, sufficient for one-way dashboard updates
- Keep-alive ping every 30s prevents proxy timeouts
- Events: `brief:new`, `brief:updated`, `brief:note`
- Dashboard auto-dispatches `veloce:refresh` custom event on `brief:updated` → kanban refetches

### Performance

- **Prisma indexes**: `status`, `createdAt`, composite `(status, createdAt)` on Brief; `(briefId, createdAt)` on Note/Event
- **No N+1**: all list queries use `include` with explicit field selection (not `*`)
- **RSC vs Client**: kanban and brief detail are Client Components (need drag-and-drop, real-time); analytics page is also Client for chart interactivity; layout uses session hook
- **Loading skeletons**: animate-pulse placeholder on all async pages

### AI Tools Used in Development

- **Cursor** (Claude): architecture planning, schema design, component scaffolding
- **GPT-4o-mini**: runtime AI analysis of project briefs (via OpenAI API)
- All code reviewed and understood before commit — no blind copy-paste

### What I'd improve given more time

1. **Optimistic UI on Kanban**: drag-and-drop currently does optimistic revert on failure — could improve with SWR mutation
2. **Email notifications**: send email to contact when proposal is sent (status → PROPOSAL_SENT)
3. **AI confidence scoring**: add a `confidence` field to `AiAnalysis` — when low, flag for human review
4. **Multi-tenant**: currently single-team — add `Organization` model with invite system
5. **Webhook retry queue**: use Upstash QStash for guaranteed webhook delivery with retries
6. **Better SSE**: move to Redis pub/sub for multi-instance deployments (current in-memory doesn't work with Vercel's serverless scaling)

---

## Services (all free tier)

| Service | Purpose | Free tier |
|---|---|---|
| [Neon](https://neon.tech) | PostgreSQL | 512MB, 1 project |
| [Upstash Redis](https://upstash.com) | Rate limiting + caching | 10K commands/day |
| [OpenAI](https://platform.openai.com) | gpt-4o-mini for analysis | Pay-per-use |
| [Vercel](https://vercel.com) | Deployment | Hobby plan |
| [NextAuth](https://next-auth.js.org) | Authentication | Free/open source |
