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

## Backlog
- P0: set real OWNER_EMAIL and contact data; upload real logo
- P1: admin page to view requests; prerendering for SEO crawlers (SPA); sitemap.xml
- P2: Google Maps embed, FAQ section, project gallery

- Rebrand (2026-11-14): company renamed TEKNOVA -> TEKORVA across site, SEO/OG, emails (sender name, templates), placeholder email geral@tekorva.pt
