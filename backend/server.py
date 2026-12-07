import asyncio
import time
import uuid
import os
import re
import ipaddress
import logging
from contextlib import suppress
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from html import escape
from html.parser import HTMLParser
from urllib.parse import urlparse, urlencode

import base64
import io
from zoneinfo import ZoneInfo
import httpx
from bson import Binary
from fastapi import FastAPI, APIRouter, Query, Request, HTTPException, Form, UploadFile, File, Depends, Response
from auth import build_auth, client_ip
from ai import build_ai
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel
from pydantic import BaseModel, Field, ConfigDict, EmailStr


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)
LISBON = ZoneInfo("Europe/Lisbon")

# ---------------------------------------------------------------------------
# Email (Resend)
# ---------------------------------------------------------------------------
RESEND_API_URL = "https://api.resend.com/emails"
RESEND_API_KEY = os.environ["RESEND_API_KEY"]
RESEND_FROM_EMAIL = os.environ["RESEND_FROM_EMAIL"]
EMAIL_FROM_NAME = os.environ["EMAIL_FROM_NAME"]
OWNER_EMAIL = os.environ["OWNER_EMAIL"]  # server-side recipient, never from caller

_SHORTENERS = ("bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "goo.gl", "rebrand.ly")
_CRED_ASK = ("reply with your password", "reply with the code", "send your password", "cvv",
             "send us your password", "enter your password below", "confirm your card number",
             "your full card number", "seed phrase", "recovery phrase", "verify your card",
             "social security number", "confirm your bank details")
_HOSTISH = re.compile(r"\b(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})", re.I)


def _host_ok(host: str) -> bool:
    if not host or "xn--" in host:
        return False
    try:
        ipaddress.ip_address(host)
        return False
    except ValueError:
        pass
    return not any(host == s or host.endswith("." + s) for s in _SHORTENERS)


def _same_site(shown: str, real: str) -> bool:
    return shown == real or real.endswith("." + shown) or shown.endswith("." + real)


class _EmailScan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags, self.urls, self.anchors = set(), [], []
        self._href, self._text = None, []

    def handle_starttag(self, tag, attrs):
        self.tags.add(tag.lower())
        self.urls += [v for k, v in attrs if k.lower() in ("href", "src") and v]
        if tag.lower() == "a":
            self._href = dict((k.lower(), v) for k, v in attrs).get("href")
            self._text = []

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._href is not None:
            self.anchors.append((self._href, "".join(self._text)))
            self._href, self._text = None, []


def _assert_safe_email(subject: str, html: str) -> None:
    scan = _EmailScan(); scan.feed(html)
    if scan.tags & {"form", "input", "textarea", "select"}:
        raise ValueError("No forms or input fields in email (G2)")
    body = f"{subject}\n{html}".lower()
    for p in _CRED_ASK:
        if p in body:
            raise ValueError(f"Email asks the recipient for credentials: {p!r} (G2)")
    for url in scan.urls:
        low = url.strip().lower()
        if low.startswith(("mailto:", "tel:", "cid:", "#")):
            continue
        if not low.startswith("https://"):
            raise ValueError(f"Email links/assets must be absolute https: {url!r} (G3)")
        host = urlparse(low).hostname or ""
        if not _host_ok(host) or urlparse(low).username is not None:
            raise ValueError(f"Shortened, numeric-host or credential-bearing URL: {url!r} (G3)")
    for href, text in scan.anchors:
        real = urlparse(href.strip().lower()).hostname or ""
        if not real:
            continue
        for m in _HOSTISH.finditer(text):
            if not _same_site(m.group(1).lower(), real):
                raise ValueError(f"Anchor text {m.group(1)!r} != real link host {real!r} (G3)")


async def send_email(*, to: str, subject: str, html: str, reply_to: Optional[str] = None,
                     attachments: Optional[list] = None) -> Optional[str]:
    _assert_safe_email(subject, html)
    payload = {
        "from": f"{EMAIL_FROM_NAME} <{RESEND_FROM_EMAIL}>",
        "to": [to],
        "subject": subject,
        "html": html,
    }
    if attachments:
        payload["attachments"] = attachments
    if reply_to:
        payload["reply_to"] = [reply_to]
    try:
        async with httpx.AsyncClient(timeout=30) as http_client:
            resp = await http_client.post(
                RESEND_API_URL,
                headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
                json=payload,
            )
        resp.raise_for_status()
        return resp.json().get("id")
    except httpx.HTTPStatusError as e:
        logger.error("Resend email failed: %s %s", e.response.status_code, e.response.text)
        if e.response.status_code == 429:
            raise HTTPException(status_code=503, detail="Email temporariamente indisponível")
        raise HTTPException(status_code=502, detail="Falha ao enviar email")
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Resend email error: %s", str(e))
        raise HTTPException(status_code=500, detail="Falha ao enviar email")


CONFIRM_TEXT = {
    "quote": {
        "pt": {
            "subject": "Recebemos o teu pedido de orçamento — TEKORVA",
            "body": "Obrigado pelo teu contacto. Recebemos o teu pedido de orçamento e vamos analisá-lo com atenção. Entraremos em contacto brevemente.",
            "reason": "porque submeteste um pedido de orçamento no nosso website",
        },
        "en": {
            "subject": "We've received your quote request — TEKORVA",
            "body": "Thank you for getting in touch. We've received your quote request and will review it carefully. We'll be in touch shortly.",
            "reason": "because you submitted a quote request on our website",
        },
    },
    "contact": {
        "pt": {
            "subject": "Recebemos a tua mensagem — TEKORVA",
            "body": "Obrigado pela tua mensagem. Já a recebemos e vamos responder-te o mais rapidamente possível.",
            "reason": "porque nos enviaste uma mensagem através do formulário de contacto do nosso website",
        },
        "en": {
            "subject": "We've received your message — TEKORVA",
            "body": "Thank you for your message. We've received it and will get back to you as soon as possible.",
            "reason": "because you sent us a message through the contact form on our website",
        },
    },
}
COMMON_TEXT = {
    "pt": {"hello": "Olá {name},", "ref": "Referência", "service": "Serviço",
           "footer": "Este email foi enviado automaticamente por {brand} {reason}. Nunca pedimos palavras-passe ou dados de pagamento por email."},
    "en": {"hello": "Hi {name},", "ref": "Reference", "service": "Service",
           "footer": "This email was sent automatically by {brand} {reason}. We never ask for passwords or payment details by email."},
}


def _brand_header() -> str:
    # Text wordmark mirroring the TEKORVA logo (white letters, red "O"); no external images.
    return ('<p style="font-family:Arial Black,Arial,sans-serif;font-size:26px;font-weight:900;letter-spacing:4px;margin:0 0 4px;color:#FFFFFF">'
            'TEK<span style="color:#FF1744">O</span>RVA</p>'
            '<p style="font-size:10px;letter-spacing:4px;color:#9299A6;margin:0 0 28px">TECHNOLOGY SOLUTIONS</p>')


# Public site address used for buttons in emails: the https origin the request came
# from (the live site / preview), or PUBLIC_SITE_URL when set. None -> no button.
def site_url(request: Request) -> Optional[str]:
    configured = os.environ.get("PUBLIC_SITE_URL", "").strip().rstrip("/")
    if configured.startswith("https://"):
        return configured
    origin = (request.headers.get("origin") or "").strip().rstrip("/")
    parsed = urlparse(origin)
    if parsed.scheme == "https" and parsed.hostname and _host_ok(parsed.hostname) and not parsed.path:
        return origin
    return None


TRACK_TEXT = {"pt": {"track": "Acompanhar a reparação", "rate": "Avaliar o serviço"},
              "en": {"track": "Follow your repair", "rate": "Rate our service"}}


def _track_link(site: str, lang: str, ref_id: str, email: str, anchor: str = "") -> str:
    query = urlencode({"ref": ref_id[:8].upper(), "email": email})
    return f"{site}/{lang}/estado-reparacao?{query}{anchor}"


def _button(href: str, label: str) -> str:
    return (f'<table role="presentation" style="margin:24px 0 0"><tr><td style="background:#FF1744;border-radius:2px">'
            f'<a href="{escape(href)}" style="display:inline-block;padding:13px 26px;color:#FFFFFF;font-weight:bold;'
            f'font-size:14px;text-decoration:none;font-family:Arial,sans-serif">{escape(label)}</a></td></tr></table>')


STAGE_NAMES = {
    "pt": {"received": "Recebido", "diagnosis": "Em diagnóstico", "waiting_parts": "A aguardar peças",
           "repairing": "Em reparação", "ready": "Pronto para levantamento", "delivered": "Entregue"},
    "en": {"received": "Received", "diagnosis": "In diagnosis", "waiting_parts": "Waiting for parts",
           "repairing": "Being repaired", "ready": "Ready for pickup", "delivered": "Delivered"},
}
STAGE_BODY = {
    "pt": {
        "received": "O teu equipamento deu entrada na nossa oficina. Vamos começar a analisá-lo em breve.",
        "diagnosis": "Estamos a fazer o diagnóstico do teu equipamento para identificar a causa do problema.",
        "waiting_parts": "Estamos a aguardar a chegada das peças necessárias para a reparação. Avisamos-te assim que avançarmos.",
        "repairing": "A reparação do teu equipamento está em curso.",
        "ready": "Boas notícias! A intervenção no teu equipamento está concluída e já o podes levantar.",
        "delivered": "O teu equipamento foi entregue. Obrigado por confiares na TEKORVA! Se puderes, deixa-nos a tua avaliação — ajuda-nos a melhorar.",
    },
    "en": {
        "received": "Your device has been checked in at our workshop. We'll start reviewing it shortly.",
        "diagnosis": "We're diagnosing your device to find the cause of the problem.",
        "waiting_parts": "We're waiting for the parts needed for the repair. We'll let you know as soon as we move forward.",
        "repairing": "The repair of your device is under way.",
        "ready": "Good news! The work on your device is complete and it is ready to be collected.",
        "delivered": "Your device has been delivered. Thank you for trusting TEKORVA! If you can, leave us a rating — it helps us improve.",
    },
}
STAGE_TEXT = {
    "pt": {"subject": "Atualização da tua reparação: {stage} — TEKORVA",
           "ready_subject": "O teu equipamento está pronto para levantamento — TEKORVA",
           "status": "Estado atual", "contact": "Contacta-nos para combinar o levantamento:",
           "equipment": "Equipamento", "price": "Valor orçamentado",
           "reason": "porque o estado do teu pedido de reparação foi atualizado para \"{stage}\""},
    "en": {"subject": "Repair update: {stage} — TEKORVA",
           "ready_subject": "Your device is ready for pickup — TEKORVA",
           "status": "Current status", "contact": "Get in touch to arrange the pickup:",
           "equipment": "Device", "price": "Quoted amount",
           "reason": "because your repair request status was updated to \"{stage}\""},
}


async def send_stage_notice(doc: dict, site: Optional[str]) -> bool:
    stage = doc.get("stage")
    lang = doc.get("lang") if doc.get("lang") in ("pt", "en") else "pt"
    c, k = STAGE_TEXT[lang], COMMON_TEXT[lang]
    stage_name = STAGE_NAMES[lang][stage]
    equipment = " ".join(x for x in (doc.get("equipment"), doc.get("brand_model")) if x) or doc.get("service_type", "")
    rows = (f'<strong style="color:#FFFFFF">{escape(c["status"])}:</strong> {escape(stage_name)}<br>'
            f'<strong style="color:#FFFFFF">{escape(c["equipment"])}:</strong> {escape(equipment)}<br>')
    if stage == "ready" and doc.get("quoted_price") is not None:
        price = f'{doc["quoted_price"]:,.2f}'.replace(",", " ").replace(".", ",") + " €"
        rows += f'<strong style="color:#FFFFFF">{escape(c["price"])}:</strong> {escape(price)}<br>'
    rows += f'<strong style="color:#FFFFFF">{escape(k["ref"])}:</strong> {escape(doc["id"][:8].upper())}'
    hours = os.environ.get("CONTACT_HOURS_EN" if lang == "en" else "CONTACT_HOURS_PT", "")
    contact_lines = "<br>".join(escape(x) for x in (os.environ.get("CONTACT_PHONE", ""), os.environ.get("CONTACT_EMAIL", ""),
                                                     os.environ.get("CONTACT_LOCATION", ""), hours) if x)
    contact_block = (f'<p style="color:#C9CDD4;line-height:1.6;margin:20px 0 6px">{escape(c["contact"])}</p>'
                     f'<p style="color:#FFFFFF;line-height:1.6;margin:0">{contact_lines}</p>') if stage == "ready" else ""
    button = ""
    if site:
        button = (_button(_track_link(site, lang, doc["id"], doc["email"], "#avaliar"), TRACK_TEXT[lang]["rate"])
                  if stage == "delivered" else _button(_track_link(site, lang, doc["id"], doc["email"]), TRACK_TEXT[lang]["track"]))
    html = (
        f'<table role="presentation" width="100%" style="background:#080A0F"><tr><td style="padding:32px;font-family:Arial,sans-serif;color:#FFFFFF">'
        f'{_brand_header()}'
        f'<p style="margin:0 0 12px">{escape(k["hello"].format(name=doc.get("name", "")))}</p>'
        f'<p style="color:#C9CDD4;line-height:1.6;margin:0 0 20px">{escape(STAGE_BODY[lang][stage])}</p>'
        f'<table role="presentation" style="border:1px solid #2A2F3A;border-left:3px solid #FF1744;background:#11151D;width:100%"><tr><td style="padding:16px;font-size:14px;color:#C9CDD4">{rows}</td></tr></table>'
        f'{contact_block}{button}'
        f'<p style="font-size:12px;color:#9299A6;margin-top:28px;line-height:1.5">{escape(k["footer"].format(brand=EMAIL_FROM_NAME, reason=c["reason"].format(stage=stage_name)))}</p>'
        f'</td></tr></table>'
    )
    subject = c["ready_subject"] if stage == "ready" else c["subject"].format(stage=stage_name)
    try:
        await send_email(to=doc["email"], subject=subject, html=html, reply_to=os.environ.get("CONTACT_EMAIL") or None)
        return True
    except Exception as exc:
        logger.warning("Stage notice (%s) failed for %s: %s", stage, doc.get("id"), exc)
        return False


async def send_confirmation(*, kind: str, to: str, name: str, ref_id: str, lang: str, service: str = "",
                            site: Optional[str] = None) -> None:
    lang = lang if lang in ("pt", "en") else "pt"
    c, k = CONFIRM_TEXT[kind][lang], COMMON_TEXT[lang]
    service_line = (f'<strong style="color:#FFFFFF">{escape(k["service"])}:</strong> {escape(service)}<br>'
                    if service else "")
    html = (
        f'<table role="presentation" width="100%" style="background:#080A0F"><tr><td style="padding:32px;font-family:Arial,sans-serif;color:#FFFFFF">'
        f'{_brand_header()}'
        f'<p style="margin:0 0 12px">{escape(k["hello"].format(name=name))}</p>'
        f'<p style="color:#C9CDD4;line-height:1.6;margin:0 0 20px">{escape(c["body"])}</p>'
        f'<table role="presentation" style="border:1px solid #2A2F3A;border-left:3px solid #FF1744;background:#11151D;width:100%"><tr><td style="padding:16px;font-size:14px;color:#C9CDD4">'
        f'{service_line}'
        f'<strong style="color:#FFFFFF">{escape(k["ref"])}:</strong> {escape(ref_id[:8].upper())}'
        f'</td></tr></table>'
        f'{_button(_track_link(site, lang, ref_id, to), TRACK_TEXT[lang]["track"]) if kind == "quote" and site else ""}'
        f'<p style="font-size:12px;color:#9299A6;margin-top:28px;line-height:1.5">{escape(k["footer"].format(brand=EMAIL_FROM_NAME, reason=c["reason"]))}</p>'
        f'</td></tr></table>'
    )
    try:
        await send_email(to=to, subject=c["subject"], html=html)
    except Exception as exc:  # owner already notified; never fail the request for the receipt
        logger.warning("%s confirmation email failed for %s: %s", kind, ref_id, exc)


# ---------------------------------------------------------------------------
# Indexes
# ---------------------------------------------------------------------------
INDEXES: dict[str, list[IndexModel]] = {
    "quotes": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("created_at", DESCENDING)], name="created_desc"),
        IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created"),
    ],
    "quote_photos": [IndexModel([("quote_id", ASCENDING), ("index", ASCENDING)], name="quote_idx", unique=True)],
    "users": [IndexModel([("email", ASCENDING)], name="email", unique=True)],
    "login_attempts": [IndexModel([("identifier", ASCENDING)], name="identifier")],
    "chat_messages": [IndexModel([("session_id", ASCENDING), ("created_at", ASCENDING)], name="session_created")],
    "contacts": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("created_at", DESCENDING)], name="created_desc"),
        IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api_router = APIRouter(prefix="/api")

# simple in-memory rate limiter {ip: [timestamps]}
_RATE: dict[str, list[float]] = {}
_RATE_WINDOW = 60.0
_RATE_MAX = 5


def _rate_limit(ip: str) -> None:
    now = time.time()
    hits = [t for t in _RATE.get(ip, []) if now - t < _RATE_WINDOW]
    if len(hits) >= _RATE_MAX:
        raise HTTPException(status_code=429, detail="Demasiados pedidos. Tente novamente mais tarde.")
    hits.append(now)
    _RATE[ip] = hits


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
class ContactMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: EmailStr
    phone: Optional[str] = ""
    message: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ContactCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = Field(default="", max_length=40)
    message: str = Field(min_length=5, max_length=4000)
    website: Optional[str] = ""  # honeypot
    lang: Optional[str] = "pt"


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@api_router.get("/")
async def root():
    return {"message": "TEKORVA API"}


@api_router.get("/config")
async def get_config():
    return {
        "email": os.environ.get("CONTACT_EMAIL", ""),
        "phone": os.environ.get("CONTACT_PHONE", ""),
        "whatsapp": os.environ.get("CONTACT_WHATSAPP", ""),
        "location": os.environ.get("CONTACT_LOCATION", ""),
        "hours": {
            "pt": os.environ.get("CONTACT_HOURS_PT", ""),
            "en": os.environ.get("CONTACT_HOURS_EN", ""),
        },
        "socials": {
            "facebook": os.environ.get("SOCIAL_FACEBOOK", ""),
            "instagram": os.environ.get("SOCIAL_INSTAGRAM", ""),
            "linkedin": os.environ.get("SOCIAL_LINKEDIN", ""),
        },
    }


@api_router.post("/contact")
async def create_contact(payload: ContactCreate, request: Request):
    _rate_limit(client_ip(request))
    if payload.website:  # honeypot filled => bot
        return {"status": "success"}

    doc = ContactMessage(**payload.model_dump(exclude={"website", "lang"}))
    stored = doc.model_dump()
    stored["created_at"] = stored["created_at"].isoformat()
    await db.contacts.insert_one(stored)

    html = (
        f'<table role="presentation" width="100%"><tr><td style="padding:24px;font-family:Arial,sans-serif;color:#111">'
        f'<h2 style="color:#FF1744;margin:0 0 12px">Nova mensagem de contacto — TEKORVA</h2>'
        f'<p><strong>Nome:</strong> {escape(doc.name)}</p>'
        f'<p><strong>Email:</strong> {escape(doc.email)}</p>'
        f'<p><strong>Telefone:</strong> {escape(doc.phone or "-")}</p>'
        f'<p><strong>Mensagem:</strong></p><p style="white-space:pre-wrap">{escape(doc.message)}</p>'
        f'<p style="font-size:12px;color:#888;margin-top:24px">Enviado através do site {escape(EMAIL_FROM_NAME)}.</p>'
        f'</td></tr></table>'
    )
    await send_email(to=OWNER_EMAIL, subject=f"[TEKORVA] Novo contacto de {doc.name}",
                     html=html, reply_to=doc.email)
    await send_confirmation(kind="contact", to=doc.email, name=doc.name, ref_id=doc.id, lang=payload.lang)
    return {"status": "success", "id": doc.id}


@api_router.post("/quote")
async def create_quote(
    request: Request,
    name: str = Form(...),
    email: EmailStr = Form(...),
    phone: str = Form(""),
    service_type: str = Form(...),
    service_label: str = Form(""),
    equipment: str = Form(""),
    brand_model: str = Form(""),
    description: str = Form(...),
    accept_privacy: bool = Form(...),
    website: str = Form(""),  # honeypot
    lang: str = Form("pt"),
    photos: List[UploadFile] = File(default=[]),
):
    _rate_limit(client_ip(request))
    if website:
        return {"status": "success"}
    if not accept_privacy:
        raise HTTPException(status_code=400, detail="É necessário aceitar a Política de Privacidade.")
    if len(name.strip()) < 2 or len(description.strip()) < 5:
        raise HTTPException(status_code=400, detail="Dados inválidos.")

    # read photos (limit: 5 files, 5MB each)
    saved_photos, attachments, photo_blobs = [], [], []
    for f in (photos or [])[:5]:
        if not f or not f.filename:
            continue
        data = await f.read()
        if len(data) > 5 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Cada ficheiro deve ter no máximo 5MB.")
        if not (f.content_type or "").startswith("image/"):
            raise HTTPException(status_code=400, detail="Apenas são aceites imagens.")
        saved_photos.append({"filename": f.filename, "content_type": f.content_type, "size": len(data)})
        photo_blobs.append({"content_type": f.content_type, "data": data})
        attachments.append({"filename": os.path.basename(f.filename), "content": base64.b64encode(data).decode()})

    quote_id = str(uuid.uuid4())
    doc = {
        "id": quote_id,
        "name": name.strip(),
        "email": email,
        "phone": phone.strip(),
        "service_type": service_type,
        "equipment": equipment.strip(),
        "brand_model": brand_model.strip(),
        "description": description.strip(),
        "photos": saved_photos,
        "lang": lang if lang in ("pt", "en") else "pt",
        "status": "new",
        "answered_at": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.quotes.insert_one(doc)
    if photo_blobs:
        await db.quote_photos.insert_many([
            {"quote_id": quote_id, "index": i, "content_type": b["content_type"], "data": Binary(b["data"])}
            for i, b in enumerate(photo_blobs)
        ])

    photos_line = (f'<p><strong>Anexos:</strong> {len(saved_photos)} fotografia(s)</p>'
                   if saved_photos else "")
    html = (
        f'<table role="presentation" width="100%"><tr><td style="padding:24px;font-family:Arial,sans-serif;color:#111">'
        f'<h2 style="color:#FF1744;margin:0 0 12px">Novo pedido de orçamento — TEKORVA</h2>'
        f'<p><strong>Nome:</strong> {escape(name)}</p>'
        f'<p><strong>Email:</strong> {escape(email)}</p>'
        f'<p><strong>Telefone:</strong> {escape(phone or "-")}</p>'
        f'<p><strong>Tipo de serviço:</strong> {escape(service_type)}</p>'
        f'<p><strong>Equipamento:</strong> {escape(equipment or "-")}</p>'
        f'<p><strong>Marca e modelo:</strong> {escape(brand_model or "-")}</p>'
        f'<p><strong>Descrição:</strong></p><p style="white-space:pre-wrap">{escape(description)}</p>'
        f'{photos_line}'
        f'<p style="font-size:12px;color:#888;margin-top:24px">Enviado através do site {escape(EMAIL_FROM_NAME)}.</p>'
        f'</td></tr></table>'
    )
    await send_email(to=OWNER_EMAIL, subject=f"[TEKORVA] Pedido de orçamento — {name}",
                     html=html, reply_to=email, attachments=attachments)
    await send_confirmation(kind="quote", to=email, name=name.strip(), ref_id=quote_id, lang=lang,
                            service=service_label or service_type, site=site_url(request))
    return {"status": "success", "id": quote_id}


# Public repair lookup: customer gives the reference from their email + their email.
_LOOKUP: dict[str, list[float]] = {}


class RepairLookup(BaseModel):
    reference: str = Field(min_length=6, max_length=40)
    email: EmailStr


@api_router.post("/repair-status")
async def repair_status(payload: RepairLookup, request: Request):
    return _public_repair(await _find_customer_quote(payload, request))


async def _find_customer_quote(payload: RepairLookup, request: Request) -> dict:
    ip = client_ip(request)
    now = time.time()
    hits = [t for t in _LOOKUP.get(ip, []) if now - t < _RATE_WINDOW]
    if len(hits) >= 10:
        raise HTTPException(status_code=429, detail="too_many")
    _LOOKUP[ip] = [*hits, now]

    ref = re.sub(r"[^0-9a-f-]", "", payload.reference.strip().lower().lstrip("#"))
    if len(ref) < 6:
        raise HTTPException(status_code=404, detail="not_found")
    doc = await db.quotes.find_one(
        {"id": {"$regex": f"^{re.escape(ref)}"},
         "email": {"$regex": f"^{re.escape(str(payload.email).strip())}$", "$options": "i"}},
        {"_id": 0, "id": 1, "equipment": 1, "brand_model": 1, "service_type": 1,
         "stage": 1, "stage_history": 1, "created_at": 1, "rating": 1},
    )
    if not doc:
        raise HTTPException(status_code=404, detail="not_found")
    return doc


def _public_repair(doc: dict) -> dict:
    created = doc.get("created_at")
    rating = doc.get("rating") or None
    return {
        "reference": doc["id"][:8].upper(),
        "equipment": doc.get("equipment") or "",
        "brand_model": doc.get("brand_model") or "",
        "service_type": doc.get("service_type") or "",
        "stage": doc.get("stage") or None,
        "stage_history": [h for h in (doc.get("stage_history") or []) if h.get("stage")],
        "created_at": created.isoformat() if isinstance(created, datetime) else created,
        "rating": {"stars": rating["stars"], "comment": rating.get("comment", ""), "at": rating.get("at")} if rating else None,
    }


class RepairRating(RepairLookup):
    stars: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=1000)


@api_router.post("/repair-status/rating")
async def rate_repair(payload: RepairRating, request: Request):
    doc = await _find_customer_quote(payload, request)
    if doc.get("stage") != "delivered":
        raise HTTPException(status_code=409, detail="not_delivered")
    if doc.get("rating"):
        raise HTTPException(status_code=409, detail="already_rated")
    rating = {"stars": payload.stars, "comment": payload.comment.strip(), "at": datetime.now(timezone.utc).isoformat()}
    res = await db.quotes.update_one({"id": doc["id"], "rating": {"$exists": False}}, {"$set": {"rating": rating}})
    if res.modified_count == 0:
        raise HTTPException(status_code=409, detail="already_rated")
    doc["rating"] = rating
    return _public_repair(doc)



# ---------------------------------------------------------------------------
# Admin (private requests panel)
# ---------------------------------------------------------------------------
auth_router, get_current_admin, seed_admin = build_auth(db)
admin_router = APIRouter(prefix="/api/admin", dependencies=[Depends(get_current_admin)])


class RequestUpdate(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(new|answered)$")
    notes: Optional[str] = Field(default=None, max_length=5000)
    quoted_price: Optional[float] = Field(default=None, ge=0, le=1_000_000)
    clear_price: bool = False
    stage: Optional[str] = Field(default=None, pattern="^(received|diagnosis|waiting_parts|repairing|ready|delivered|none)$")

class QuoteLineItem(BaseModel):
    description: str = Field(min_length=1, max_length=200)
    quantity: float = Field(gt=0, le=10000)
    unit_price: float = Field(ge=0, le=1000000)

class QuoteProposalUpdate(BaseModel):
    items: List[QuoteLineItem] = Field(min_length=1, max_length=50)
    vat_rate: float = Field(default=23, ge=0, le=100)
    validity_days: int = Field(default=15, ge=1, le=365)
    notes: str = Field(default="", max_length=3000)
    action: str = Field(default="save", pattern="^(save|send)$")


REPAIR_STAGES = {
    "received": "Recebido", "diagnosis": "Em diagnóstico", "waiting_parts": "A aguardar peças",
    "repairing": "Em reparação", "ready": "Pronto para levantamento", "delivered": "Entregue",
}


ADMIN_COLLECTIONS = {"quotes": "Pedido não encontrado", "contacts": "Mensagem não encontrada"}


SEARCH_FIELDS = {
    "quotes": ["name", "email", "phone", "service_type", "equipment", "brand_model", "id"],
    "contacts": ["name", "email", "phone", "message", "id"],
}


async def _list_requests(collection: str, status: Optional[str], limit: int, q: Optional[str] = None,
                         stage: Optional[str] = None) -> dict:
    coll = db[collection]
    query = {"status": "answered"} if status == "answered" else ({"status": {"$ne": "answered"}} if status == "new" else {})
    if stage == "none":
        query = {**query, "stage": {"$in": [None, ""]}}
    elif stage:
        query = {**query, "stage": stage}
    term = (q or "").strip()
    if term:
        rx = {"$regex": re.escape(term), "$options": "i"}
        query = {**query, "$or": [{f: rx} for f in SEARCH_FIELDS[collection]]}
    items = await coll.find(query, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    for item in items:
        item["status"] = item.get("status") or "new"
        item.setdefault("notes", "")
        item.setdefault("answered_at", None)
        if collection == "quotes":
            item.setdefault("stage", None)
            item.setdefault("stage_history", [])
    total = await coll.count_documents({})
    answered = await coll.count_documents({"status": "answered"})
    return {"items": items, "counts": {"all": total, "answered": answered, "new": total - answered},
            "matches": len(items) if term else None}


async def _update_request(collection: str, item_id: str, payload: RequestUpdate, site: Optional[str] = None) -> dict:
    changes: dict = {}
    if payload.status is not None:
        changes["status"] = payload.status
        changes["answered_at"] = datetime.now(timezone.utc).isoformat() if payload.status == "answered" else None
    if payload.notes is not None:
        changes["notes"] = payload.notes.strip()
    push = None
    if collection == "quotes" and payload.stage is not None:
        stage = None if payload.stage == "none" else payload.stage
        changes["stage"] = stage
        push = {"stage_history": {"stage": stage, "at": datetime.now(timezone.utc).isoformat()}}
    if collection == "quotes":
        if payload.clear_price:
            changes["quoted_price"] = None
        elif payload.quoted_price is not None:
            changes["quoted_price"] = round(payload.quoted_price, 2)
    if not changes:
        raise HTTPException(status_code=400, detail="Nada para atualizar")
    changes["updated_at"] = datetime.now(timezone.utc).isoformat()
    update = {"$set": changes}
    if push:
        update["$push"] = push
    before = await db[collection].find_one({"id": item_id}, {"_id": 0, "stage": 1})
    res = await db[collection].update_one({"id": item_id}, update)
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail=ADMIN_COLLECTIONS[collection])
    doc = await db[collection].find_one({"id": item_id}, {"_id": 0})
    notified = None
    new_stage = changes.get("stage")
    if collection == "quotes" and new_stage and (before or {}).get("stage") != new_stage:
        notified = await send_stage_notice(doc, site)
        if notified:
            now = datetime.now(timezone.utc).isoformat()
            extra = {"last_notice": {"stage": new_stage, "at": now}}
            if new_stage == "ready":
                extra["pickup_notified_at"] = now
            await db.quotes.update_one({"id": item_id}, {"$set": extra})
            doc.update(extra)
    doc["stage_notified"] = notified
    return doc


@admin_router.get("/quotes")
async def list_quotes(status: Optional[str] = Query(None, pattern="^(new|answered)$"),
                      limit: int = Query(200, ge=1, le=500), q: Optional[str] = Query(None, max_length=100),
                      stage: Optional[str] = Query(None, pattern="^(received|diagnosis|waiting_parts|repairing|ready|delivered|none)$")):
    return await _list_requests("quotes", status, limit, q, stage)


@admin_router.patch("/quotes/{quote_id}")
async def update_quote(quote_id: str, payload: RequestUpdate, request: Request):
    return await _update_request("quotes", quote_id, payload, site_url(request))


@admin_router.put("/quotes/{quote_id}/proposal")
async def save_quote_proposal(quote_id: str, payload: QuoteProposalUpdate):
    doc = await db.quotes.find_one({"id": quote_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    items = [item.model_dump() for item in payload.items]
    subtotal = round(sum(x["quantity"] * x["unit_price"] for x in items), 2)
    vat = round(subtotal * payload.vat_rate / 100, 2)
    total = round(subtotal + vat, 2)
    now = datetime.now(timezone.utc)
    proposal = {
        "items": items, "vat_rate": payload.vat_rate, "subtotal": subtotal,
        "vat_amount": vat, "total": total, "validity_days": payload.validity_days,
        "notes": payload.notes.strip(), "updated_at": now.isoformat(),
    }
    # Persist the proposal as a draft first. It is only marked as sent after
    # Resend confirms acceptance, so a failed email never creates a false "sent" state.
    proposal["status"] = doc.get("proposal", {}).get("status", "draft")
    await db.quotes.update_one({"id": quote_id}, {"$set": {"proposal": proposal, "quoted_price": total, "updated_at": now.isoformat()}})
    if payload.action == "send":
        rows = "".join(
            f'<tr><td style="padding:10px;border-bottom:1px solid #2A2F3A">{escape(x["description"])}</td>'
            f'<td style="padding:10px;text-align:right;border-bottom:1px solid #2A2F3A">{x["quantity"]:g}</td>'
            f'<td style="padding:10px;text-align:right;border-bottom:1px solid #2A2F3A">{x["unit_price"]:.2f} €</td>'
            f'<td style="padding:10px;text-align:right;border-bottom:1px solid #2A2F3A">{x["quantity"]*x["unit_price"]:.2f} €</td></tr>'
            for x in items
        )
        html = (
            '<div style="background:#080A0F;color:#fff;padding:28px;font-family:Arial,sans-serif">'
            f'{_brand_header()}<p>Olá {escape(doc.get("name",""))},</p>'
            '<p>Segue a proposta de orçamento preparada pela TEKORVA:</p>'
            '<table width="100%" style="border-collapse:collapse;color:#fff"><thead><tr>'
            '<th align="left">Descrição</th><th align="right">Qtd.</th><th align="right">Preço unit.</th><th align="right">Total</th>'
            '</tr></thead><tbody>'+rows+'</tbody></table>'
            f'<p style="text-align:right">Subtotal: {subtotal:.2f} €<br>IVA ({payload.vat_rate:g}%): {vat:.2f} €'
            f'<br><strong>Total: {total:.2f} €</strong></p>'
            f'<p>Validade: {payload.validity_days} dias.</p>'
            f'<p>{escape(payload.notes.strip())}</p>'
            '<p>Para aceitar ou esclarecer esta proposta, responde a este email.</p>'
            '</div>'
        )
        await send_email(to=doc["email"], subject="Orçamento TEKORVA", html=html,
                         reply_to=os.environ.get("CONTACT_EMAIL") or None)
        sent_at = datetime.now(timezone.utc).isoformat()
        await db.quotes.update_one(
            {"id": quote_id},
            {"$set": {"proposal.status": "sent", "proposal.sent_at": sent_at}}
        )
    return await db.quotes.find_one({"id": quote_id}, {"_id": 0})


@admin_router.get("/contacts")
async def list_contacts(status: Optional[str] = Query(None, pattern="^(new|answered)$"),
                        limit: int = Query(200, ge=1, le=500), q: Optional[str] = Query(None, max_length=100)):
    return await _list_requests("contacts", status, limit, q)


@admin_router.patch("/contacts/{contact_id}")
async def update_contact(contact_id: str, payload: RequestUpdate):
    return await _update_request("contacts", contact_id, payload)


@admin_router.get("/summary")
async def admin_summary():
    """Lightweight poll for new-request alerts."""
    unanswered = {"status": {"$ne": "answered"}}
    latest = await db.quotes.find({}, {"_id": 0, "created_at": 1}).sort("created_at", -1).limit(1).to_list(1)
    return {
        "quotes_new": await db.quotes.count_documents(unanswered),
        "contacts_new": await db.contacts.count_documents(unanswered),
        "latest_quote_at": latest[0]["created_at"] if latest else None,
        "month": await _month_stats(),
    }


async def _range_stats(start: datetime, end: Optional[datetime]) -> dict:
    """Quotes/contacts stats for created_at in [start, end) (end=None means open)."""
    rng = {"$gte": start.astimezone(timezone.utc).isoformat()}
    if end is not None:
        rng["$lt"] = end.astimezone(timezone.utc).isoformat()
    since = {"created_at": rng}
    agg = await db.quotes.aggregate([
        {"$match": since},
        {"$group": {
            "_id": None,
            "total": {"$sum": 1},
            "answered": {"$sum": {"$cond": [{"$eq": ["$status", "answered"]}, 1, 0]}},
            "quoted_total": {"$sum": {"$ifNull": ["$quoted_price", 0]}},
            "quoted_count": {"$sum": {"$cond": [{"$gt": ["$quoted_price", None]}, 1, 0]}},
        }},
    ]).to_list(1)
    q = agg[0] if agg else {"total": 0, "answered": 0, "quoted_total": 0, "quoted_count": 0}
    contacts_total = await db.contacts.count_documents(since)
    contacts_answered = await db.contacts.count_documents({**since, "status": "answered"})
    all_total = q["total"] + contacts_total
    all_answered = q["answered"] + contacts_answered
    repair_counts = {}
    for key, label in REPAIR_STAGES.items():
        repair_counts[key] = await db.quotes.count_documents({**since, "stage": key})
    delivered = repair_counts.get("delivered", 0)
    pending = sum(v for k, v in repair_counts.items() if k != "delivered")
    duration_rows = await db.quotes.aggregate([
        {"$match": {**since, "stage": "delivered", "stage_history": {"$exists": True}}},
        {"$project": {"created_at": 1, "delivered_at": {"$arrayElemAt": [
            {"$filter": {"input": "$stage_history", "as": "h", "cond": {"$eq": ["$h.stage", "delivered"]}}}, -1
        ]}}},
    ]).to_list(1000)
    durations = []
    for row in duration_rows:
        try:
            created = datetime.fromisoformat(row["created_at"])
            finished = datetime.fromisoformat(row["delivered_at"]["at"])
            durations.append(max(0, (finished - created).total_seconds() / 86400))
        except (TypeError, KeyError, ValueError):
            pass
    return {
        "label": start.strftime("%Y-%m"),
        "quotes": q["total"],
        "contacts": contacts_total,
        "answered": all_answered,
        "answered_rate": round(all_answered / all_total * 100) if all_total else None,
        "quoted_total": round(q["quoted_total"], 2),
        "quoted_count": q["quoted_count"],
        "repair_counts": repair_counts,
        "repairs_delivered": delivered,
        "repairs_pending": pending,
        "avg_repair_days": round(sum(durations) / len(durations), 1) if durations else None,
    }


async def _month_stats() -> dict:
    """Current calendar month (Europe/Lisbon) plus the previous month for comparison."""
    now = datetime.now(LISBON)
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    prev_start = (start - timedelta(days=1)).replace(day=1)
    current = await _range_stats(start, None)
    current["previous"] = await _range_stats(prev_start, start)
    return current


def _excel_date(iso: Optional[str]):
    if not iso:
        return None
    try:
        return datetime.fromisoformat(iso).astimezone(LISBON).replace(tzinfo=None)
    except ValueError:
        return None


@admin_router.get("/quotes/export.xlsx")
async def export_quotes():
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.utils import get_column_letter

    quotes = await db.quotes.find({}, {"_id": 0}).sort("created_at", -1).to_list(10000)
    wb = Workbook()
    ws = wb.active
    ws.title = "Pedidos de orçamento"
    headers = [("Referência", 12), ("Recebido em", 17), ("Estado", 13), ("Respondido em", 17), ("Nome", 24),
               ("Email", 28), ("Telefone", 16), ("Serviço", 24), ("Equipamento", 18), ("Marca e modelo", 20),
               ("Descrição", 50), ("Fotografias", 11), ("Valor orçamentado (€)", 18), ("Estado da reparação", 24), ("Notas internas", 45)]
    ws.append([h for h, _ in headers])
    for i, (_, width) in enumerate(headers, start=1):
        ws.column_dimensions[get_column_letter(i)].width = width
        cell = ws.cell(row=1, column=i)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="FF1744")
        cell.alignment = Alignment(vertical="center")
    for q in quotes:
        ws.append([
            q["id"][:8].upper(), _excel_date(q.get("created_at")),
            "Respondido" if q.get("status") == "answered" else "Por responder",
            _excel_date(q.get("answered_at")), q.get("name", ""), q.get("email", ""), q.get("phone", ""),
            q.get("service_type", ""), q.get("equipment", ""), q.get("brand_model", ""), q.get("description", ""),
            len(q.get("photos") or []), q.get("quoted_price"), REPAIR_STAGES.get(q.get("stage") or "", ""),
            q.get("notes", ""),
        ])
    for row in ws.iter_rows(min_row=2):
        row[1].number_format = row[3].number_format = "dd/mm/yyyy hh:mm"
        row[12].number_format = '#,##0.00 "€"'
        for c in (row[10], row[14]):
            c.alignment = Alignment(wrap_text=True, vertical="top")
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions

    buf = io.BytesIO()
    wb.save(buf)
    filename = f"tekorva-pedidos-{datetime.now(LISBON).strftime('%Y-%m-%d')}.xlsx"
    return Response(content=buf.getvalue(),
                    media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"})


@admin_router.get("/quotes/{quote_id}/photos/{index}")
async def get_quote_photo(quote_id: str, index: int):
    photo = await db.quote_photos.find_one({"quote_id": quote_id, "index": index})
    if not photo:
        raise HTTPException(status_code=404, detail="Fotografia não encontrada")
    return Response(content=bytes(photo["data"]), media_type=photo["content_type"],
                    headers={"Cache-Control": "private, max-age=3600"})



@admin_router.get("/quotes/{quote_id}")
async def get_quote(quote_id: str):
    doc = await db.quotes.find_one({"id": quote_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    return doc


@admin_router.get("/contacts/{contact_id}")
async def get_contact(contact_id: str):
    doc = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")
    return doc


app.include_router(api_router)
app.include_router(auth_router)
app.include_router(admin_router)
ai_public_router, ai_admin_router = build_ai(db, get_current_admin, client_ip)
app.include_router(ai_public_router)
app.include_router(ai_admin_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def start_index_build():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await seed_admin()


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
