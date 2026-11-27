# TEKORVA – Technology Solutions — PRD

## Original problem statement
Bilingual (PT-PT default / EN) professional website for TEKORVA, IT repair & technology solutions company. Pages: Home, Serviços, Sobre Nós, Contactos, Pedir Orçamento (+ Privacy/Terms). Dark minimal tech identity (#080A0F, #11151D, #FF1744, #FFFFFF, #9299A6), circuit-inspired graphics, real form sending to company email, spam protection, server validation, SEO/OG/hreflang, /pt and /en URLs, localStorage language persistence. No invented business data.

## Defaults chosen (user skipped questions)
- Forms: saved in MongoDB AND emailed (Emergent-managed Resend)
- Contacts: editable placeholders in backend/.env
- Logo: SVG "T" mark placeholder (components/Logo.jsx)
- Legal: RGPD base texts flagged as non-definitive

## Architecture
- Backend FastAPI: GET /api/config (contacts from .env), POST /api/contact (JSON), POST /api/quote (multipart, up to 5 images ≤5MB attached to email). Honeypot + in-memory rate limit (5/min/IP) + pydantic validation. Collections: contacts, quotes.
- Frontend React: routes /:lang/{,servicos,sobre,contactos,orcamento,legal/:doc}; i18n in src/i18n/translations.js + src/data/services.js; useSEO sets title/description/OG/hreflang/canonical.

## Config (backend/.env)
OWNER_EMAIL (recipient — currently delivered@resend.dev TEST address), CONTACT_EMAIL, CONTACT_PHONE, CONTACT_WHATSAPP, CONTACT_LOCATION, CONTACT_HOURS_PT/EN, SOCIAL_FACEBOOK/INSTAGRAM/LINKEDIN, EMAIL_FROM_NAME.

## Implemented (2026-11-14)
- All 5 pages + legal pages, fixed header, mobile animated menu, PT|EN switcher, footer
- Quote & contact forms working end-to-end (DB + email), tested desktop/tablet/mobile, both languages

- Customer confirmation email (2026-11-14): after a quote request, customer gets automatic email in the site language they used (PT/EN) with service + request reference; failure is logged and never blocks the request

- Requests panel (2026-11-14): private /admin (login /admin/login, JWT httpOnly cookie, bcrypt, 5-fail 15-min lockout). Lists quote requests with tabs Por responder/Respondidos/Todos, photos (stored in quote_photos, viewable in dialog), mark answered/reopen, reply by email. Admin seeded from ADMIN_EMAIL/ADMIN_PASSWORD (see test_credentials.md). Panel is PT-only (internal).
- Contact confirmation email (2026-11-14): bilingual auto-reply for contact form (PT/EN by site language)
- Official TEKORVA logo (2026-11-14): TK mark + wordmark extracted from user file to /public/brand/*.png (transparent), used in header/footer/admin with animated red squares; emails use a text wordmark with red "O" (no external images)
- Client IP now read from X-Forwarded-For for login lockout and form rate limit

- Admin panel v2 (2026-11-14): sections "Pedidos de orçamento" / "Mensagens de contacto" (with unanswered badges); both support answered marking; private notes on both + quoted price (EUR) on quotes. API: GET/PATCH /api/admin/contacts, PATCH accepts {status?, notes?, quoted_price?, clear_price?}

- Admin panel v3 (2026-11-14): change password dialog (POST /api/auth/change-password: current pw check, min 10 chars, letters+digits); debounced search (?q=) across name/email/phone/service/equipment (quotes) and name/email/phone/message (contacts), regex-escaped, case-insensitive
- Favicon/app icons (2026-11-14): favicon.ico, favicon-32, apple-touch-icon, icon-192/512 + manifest.json generated from TK mark

- Hidden shortcut (2026-11-14): Shift+F10 on any public page opens /admin (components/Layout.jsx AdminShortcut)

- New request alerts (2026-11-14): panel polls GET /api/admin/summary every 30s (+ on tab focus); tab title "(N) ..." and red count badge on favicon; toast + list refresh when new quotes/messages arrive (lib/useRequestAlerts.js)
- Excel export (2026-11-14): GET /api/admin/quotes/export.xlsx (openpyxl) — all quotes with dates (Europe/Lisbon), status, client data, photos count, quoted price (€ format), notes; "Exportar Excel" button in quotes section

- Monthly summary + sync (2026-11-14): /api/admin/summary now returns `month` (Europe/Lisbon calendar month: quotes, contacts, answered, answered_rate %, quoted_total €, quoted_count); MonthSummary card in panel; "Sincronizar" button reloads list + summary + alerts with "Sincronizado às HH:MM:SS"

- Month comparison (2026-11-14): summary.month.previous (previous Lisbon calendar month); each stat shows delta (count, p.p., €) with green/red/neutral badge and "vs. <mês>: valor"

- Individual print (2026-11-14): "Imprimir" button on every quote/contact card opens /admin/imprimir/{quotes|contacts}/{id} — A4 printable document (dark brand header with logo, ref, status, client, request, photos, quoted price, optional internal notes, signature lines for quotes, footer with config contacts); "Imprimir / Guardar PDF". API: GET /api/admin/quotes/{id}, GET /api/admin/contacts/{id}

- Repair stages (2026-11-14): quotes have `stage` (received/diagnosis/waiting_parts/repairing/ready/delivered) + `stage_history`; 6-step clickable tracker on each quote card, stage badge, "Limpar"; filter ?stage= (incl. none); stage on printout and Excel ("Estado da reparação")
- Footer logo: 5 taps within 3s opens /admin (works on phones)
- Back-office exit + auto logout (2026-11-14): per-tab sessionStorage marker (lib/adminSession.js). Shift+F10 inside panel = logout + back to site. Going back to the public site, opening /admin in a new tab, or closing the tab forces a new login (server cookie is cleared). Reload keeps session. Print tab opened via window.open inherits the session.

- Fix (2026-11-14): Shift+F10 exit now works on every back-office screen (login, panel, print) via shared useAdminExitShortcut hook in lib/adminSession.js

- ChatGPT integration (2026-11-27) — OpenAI gpt-5.6-terra via emergentintegrations + EMERGENT_LLM_KEY (backend/ai.py), all responses streamed (SSE):
  - Public chat assistant (components/ChatWidget.jsx): floating button on all public pages, PT/EN by site language, history in db.chat_messages (session id in localStorage, last 20 msgs as context), never invents prices/deadlines -> suggests WhatsApp/phone (from CONTACT_* env) + quote form; 15 msg/min/IP limit. POST /api/chat, GET /api/chat/{session_id}
  - Admin "Assistente IA" on each card (pages/admin/AiAssist.jsx): Pré-diagnóstico (quotes, internal; saved as ai_diagnosis) and Rascunho de resposta PT/EN (quotes+contacts; saved as ai_reply_draft) with Copiar / Abrir no email. POST /api/admin/ai/diagnosis, POST /api/admin/ai/reply (admin auth)

- Fix (2026-11-27): chat widget content cut off — panel now uses dynamic viewport height (min(560px, 100dvh-8rem) desktop / 85dvh mobile), overflow-hidden, message list min-h-0 scroll, safe-area padding. Verified 1366x657, 1920x800, 768x1024, 390x664
- Pickup notice (2026-11-27): when a quote's stage changes to "ready" (only on transition), bilingual email (quote `lang`, now stored on new quotes) sent to customer with equipment, price, ref, contacts/hours; pickup_notified_at stored + shown in tracker; toast in panel
- Chat inbox (2026-11-27): admin section "Conversas do chat": stats (conversations, questions 30d), conversation list + transcript, delete conversation (RGPD), "O que perguntam mais? (IA)" streamed topic summary of last 30 days. API: GET /api/admin/ai/chats, GET/DELETE /api/admin/ai/chats/{sid}, POST /api/admin/ai/chats/insights
- Dark/Light mode (2026-11-27): public site toggle (sun/moon in header, desktop + mobile), saved in localStorage `tekorva_theme`, pre-paint script in index.html. Dark = original. Light = blue #1D4ED8 accents, white/soft-blue surfaces, near-black text, black footer (`.tk-dark-island`), dark logo variants `/brand/*-dark.png` (logo keeps brand red). Implemented as CSS remaps in index.css under `html.theme-light` (lib/theme.js, components/ThemeToggle.jsx). Back-office always dark
- Repair status lookup (2026-11-27): public page /:lang/estado-reparacao (pages/RepairStatus.jsx) — reference (first 8 chars of id, from email) + email → current stage, 6-step timeline, history. POST /api/repair-status (public fields only, 404 on mismatch, 10/min/IP). Footer link + quote success shows reference and link with ?ref=. Tests: backend/tests/test_repair_status.py


## Backlog
- P0: set real OWNER_EMAIL and contact data
- P1: prerendering for SEO crawlers (SPA); sitemap.xml
- P2: Google Maps embed, FAQ section, project gallery

- Rebrand (2026-11-14): company renamed TEKNOVA -> TEKORVA across site, SEO/OG, emails (sender name, templates), placeholder email geral@tekorva.pt
