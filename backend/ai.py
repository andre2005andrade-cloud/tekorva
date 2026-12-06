"""TEKORVA AI features powered by the official OpenAI Python SDK.
Public chat assistant, admin reply drafts and pre-diagnosis; responses stream via SSE."""
import json
import os
import time
import uuid
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from openai import AsyncOpenAI

logger = logging.getLogger(__name__)

MODEL = "gpt-6.1-terra"
HISTORY_LIMIT = 20

SERVICES_PT = """- Reparação de Hardware: computadores desktop, portáteis, diagnóstico de avarias, impressoras, diagnóstico e manutenção de UPS, reparação e substituição de ecrãs e monitores.
- Montagem de Computadores: PCs personalizados, PCs gaming, workstations, atualização de componentes, instalação de SSD e RAM, organização e gestão de cabos.
- Manutenção Informática: limpeza interna, substituição de pasta térmica, limpeza de portáteis, instalação e configuração de Windows, remoção de malware, otimização de desempenho.
- Assistência Técnica: assistência informática ao domicílio, suporte a empresas, instalação e configuração de impressoras, configuração de redes, instalação de equipamentos, manutenção preventiva.
- Soluções Digitais: desenvolvimento de websites, websites institucionais, landing pages, configuração de domínios e alojamento, manutenção de websites."""

LANG_RULE = {
    "pt": "Responde SEMPRE em português de Portugal (PT-PT). Nunca uses expressões ou ortografia do português do Brasil (usa 'ecrã', 'telemóvel', 'portátil', 'tu'/'contactar', etc.).",
    "en": "ALWAYS reply in professional international English.",
}


def _contacts_text() -> str:
    parts = []
    if os.environ.get("CONTACT_WHATSAPP"):
        parts.append(f"WhatsApp: https://wa.me/{''.join(c for c in os.environ['CONTACT_WHATSAPP'] if c.isdigit())}")
    if os.environ.get("CONTACT_PHONE"):
        parts.append(f"Telefone/Phone: {os.environ['CONTACT_PHONE']}")
    return "; ".join(parts) or "(contactos indisponíveis — sugere a página de Contactos)"


def _chat_system(lang: str) -> str:
    return f"""És o assistente virtual do website da TEKORVA — Technology Solutions, empresa de assistência informática e soluções tecnológicas em Portugal.
{LANG_RULE[lang]}

Serviços da TEKORVA:
{SERVICES_PT}

Regras obrigatórias:
1. Responde apenas a temas relacionados com informática, tecnologia e os serviços da TEKORVA. Para outros temas, recusa com simpatia e volta ao tema.
2. NUNCA inventes preços, prazos, disponibilidade, garantias, certificações, moradas, horários, avaliações ou números de clientes. Não tens essa informação.
3. Quando não souberes responder (preços, prazos, disponibilidade ou qualquer dado concreto), sugere contacto direto por WhatsApp ou telefone: {_contacts_text()}. Podes também sugerir o formulário de pedido de orçamento: /{lang}/orcamento.
4. Podes dar dicas gerais e seguras de diagnóstico (ex.: verificar cabos, reiniciar), mas para avarias recomenda sempre uma avaliação técnica pela TEKORVA. Nunca sugiras abrir equipamentos com riscos elétricos (fontes de alimentação, UPS, ecrãs).
5. Nunca peças palavras-passe, dados de pagamento ou dados pessoais sensíveis.
6. Sê breve (2 a 5 frases), claro, simpático e profissional. Usa listas curtas quando ajudar. Não uses markdown pesado (sem tabelas nem títulos)."""


REPLY_SYSTEM = """És um assistente que escreve rascunhos de resposta por email em nome da TEKORVA — Technology Solutions (assistência informática, Portugal).
{lang_rule}
Regras:
- Escreve apenas o corpo do email (sem linha de assunto), pronto a enviar, com saudação personalizada pelo primeiro nome e despedida "Com os melhores cumprimentos,\nEquipa TEKORVA" (ou em inglês "Best regards,\nThe TEKORVA Team").
- Tom profissional, próximo e claro. 80 a 180 palavras.
- Usa APENAS a informação fornecida. Se houver um valor orçamentado, menciona-o exatamente; se não houver, NÃO inventes preços — propõe avaliar o equipamento ou pede os detalhes em falta.
- Nunca inventes prazos, garantias, disponibilidade, moradas ou horários. Se forem necessários, deixa um marcador entre parênteses retos, ex.: [indicar prazo].
- Não afirmes que o equipamento já foi recebido, diagnosticado ou reparado, a não ser que o "Estado da reparação" o indique. Não acrescentes informação sobre IVA ou condições de pagamento.
- Não peças palavras-passe nem dados de pagamento."""

DIAGNOSIS_SYSTEM = """És um técnico de informática sénior da TEKORVA a fazer uma triagem interna (pré-diagnóstico) de um pedido de cliente. Isto é apenas para a equipa, não para o cliente.
Responde em português de Portugal, de forma objetiva e técnica, neste formato exato (texto simples, sem markdown pesado):
Causas prováveis:
- (2 a 4 causas, da mais para a menos provável)
Verificações a fazer:
- (3 a 5 passos de diagnóstico concretos)
Peças/material possivelmente necessários:
- (lista curta, ou "Nenhum previsto")
Informação em falta a pedir ao cliente:
- (lista curta, ou "Nenhuma")
Notas de segurança:
- (só se aplicável, ex.: UPS/baterias, fontes, ecrãs)
Baseia-te só na informação dada; indica quando a descrição é insuficiente. Não inventes preços nem prazos."""


STAGE_PT = {"received": "Recebido", "diagnosis": "Em diagnóstico", "waiting_parts": "A aguardar peças",
            "repairing": "Em reparação", "ready": "Pronto para levantamento", "delivered": "Entregue"}


INSIGHTS_SYSTEM = """Analisas as perguntas feitas pelos visitantes no chat do website da TEKORVA (assistência informática) para a equipa interna.
Responde em português de Portugal, texto simples (sem tabelas nem títulos markdown), neste formato:
Temas mais perguntados:
1. Tema — nº aproximado de perguntas — exemplo curto de pergunta
(até 6 temas, do mais para o menos frequente)
Oportunidades:
- 2 a 4 sugestões práticas (ex.: informação a acrescentar ao site, serviços muito procurados)
Baseia-te só nas perguntas fornecidas e não inventes números exatos que não consigas contar."""


def _sse(payload: dict) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}


def _new_chat(session_id: str, system: str, initial: Optional[list] = None) -> dict:
    """Build the conversation context used by the OpenAI Responses API."""
    return {"system": system, "history": initial or []}


async def _stream(chat: dict, text: str, on_done=None):
    """Yield SSE events for a streamed completion; call on_done(full_text) at the end."""
    full = ""
    client = AsyncOpenAI(api_key=os.environ["OPENAI_API_KEY"])
    try:
        response_stream = await client.responses.create(
            model=MODEL,
            instructions=chat["system"],
            input=chat["history"] + [{"role": "user", "content": text}],
            stream=True,
        )
        async for event in response_stream:
            if event.type == "response.output_text.delta":
                full += event.delta
                yield _sse({"delta": event.delta})
            elif event.type == "error":
                raise RuntimeError(getattr(event, "message", "OpenAI stream error"))
        if on_done:
            await on_done(full)
        yield _sse({"done": True})
    except Exception as exc:  # surface a clean error to the client
        logger.error("OpenAI stream failed: %s", exc)
        yield _sse({"error": "unavailable"})
    finally:
        await client.close()


class ChatInput(BaseModel):
    session_id: str = Field(min_length=8, max_length=64)
    message: str = Field(min_length=1, max_length=1000)
    lang: str = Field(default="pt", pattern="^(pt|en)$")


class ReplyInput(BaseModel):
    kind: str = Field(pattern="^(quotes|contacts)$")
    id: str
    lang: str = Field(default="pt", pattern="^(pt|en)$")


class DiagnosisInput(BaseModel):
    id: str


def build_ai(db, get_current_admin, client_ip):
    public = APIRouter(prefix="/api/chat")
    admin = APIRouter(prefix="/api/admin/ai", dependencies=[Depends(get_current_admin)])
    rate: dict[str, list[float]] = {}

    def limit(ip: str, max_hits: int = 15, window: float = 60.0):
        now = time.time()
        hits = [t for t in rate.get(ip, []) if now - t < window]
        if len(hits) >= max_hits:
            raise HTTPException(status_code=429, detail="Demasiadas mensagens. Aguarda um momento.")
        rate[ip] = hits + [now]

    @public.post("")
    async def chat(payload: ChatInput, request: Request):
        limit(client_ip(request))
        history = await db.chat_messages.find(
            {"session_id": payload.session_id}, {"_id": 0, "role": 1, "content": 1}
        ).sort("created_at", -1).limit(HISTORY_LIMIT).to_list(HISTORY_LIMIT)
        history.reverse()
        now = datetime.now(timezone.utc).isoformat()
        await db.chat_messages.insert_one({"id": str(uuid.uuid4()), "session_id": payload.session_id,
                                           "role": "user", "content": payload.message, "lang": payload.lang,
                                           "created_at": now})
        chat_ = _new_chat(payload.session_id, _chat_system(payload.lang), history)

        async def save(full: str):
            await db.chat_messages.insert_one({"id": str(uuid.uuid4()), "session_id": payload.session_id,
                                               "role": "assistant", "content": full, "lang": payload.lang,
                                               "created_at": datetime.now(timezone.utc).isoformat()})

        return StreamingResponse(_stream(chat_, payload.message, save), media_type="text/event-stream",
                                 headers=SSE_HEADERS)

    @public.get("/{session_id}")
    async def chat_history(session_id: str):
        items = await db.chat_messages.find({"session_id": session_id}, {"_id": 0, "role": 1, "content": 1}) \
            .sort("created_at", 1).limit(100).to_list(100)
        return {"messages": items}

    @admin.post("/reply")
    async def draft_reply(payload: ReplyInput):
        doc = await db[payload.kind].find_one({"id": payload.id}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Pedido não encontrado")
        if payload.kind == "quotes":
            price = doc.get("quoted_price")
            received = doc.get("stage") in ("received", "diagnosis", "waiting_parts", "repairing", "ready", "delivered")
            custody = ("O equipamento JÁ está na TEKORVA." if received else
                       "IMPORTANTE: o equipamento AINDA NÃO foi entregue à TEKORVA — não digas que foi recebido; "
                       "se fizer sentido, convida o cliente a trazê-lo ou a agendar a recolha.")
            facts = (f"{custody}\n"
                     f"Tipo: pedido de orçamento/reparação\nCliente: {doc.get('name')}\nServiço: {doc.get('service_type')}\n"
                     f"Equipamento: {doc.get('equipment') or '-'}\nMarca e modelo: {doc.get('brand_model') or '-'}\n"
                     f"Descrição do cliente: {doc.get('description')}\n"
                     f"Valor orçamentado: {(f'{price:,.2f}'.replace(',', ' ').replace('.', ',') + ' €') if price is not None else 'ainda não definido'}\n"
                     f"Estado da reparação: {STAGE_PT.get(doc.get('stage') or '', 'sem estado (equipamento ainda não recebido)')}\n"
                     f"Notas internas da equipa (usar só se relevante, nunca copiar literalmente): {doc.get('notes') or '-'}")
        else:
            facts = (f"Tipo: mensagem de contacto\nCliente: {doc.get('name')}\nMensagem: {doc.get('message')}\n"
                     f"Notas internas da equipa (usar só se relevante): {doc.get('notes') or '-'}")
        system = REPLY_SYSTEM.format(lang_rule=LANG_RULE[payload.lang])
        chat_ = _new_chat(f"reply-{payload.id}-{uuid.uuid4()}", system)

        async def save(full: str):
            await db[payload.kind].update_one({"id": payload.id}, {"$set": {"ai_reply_draft": full}})

        return StreamingResponse(_stream(chat_, f"Escreve o rascunho de resposta para:\n{facts}", save),
                                 media_type="text/event-stream", headers=SSE_HEADERS)

    @admin.post("/diagnosis")
    async def diagnosis(payload: DiagnosisInput):
        doc = await db.quotes.find_one({"id": payload.id}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Pedido não encontrado")
        facts = (f"Serviço pedido: {doc.get('service_type')}\nEquipamento: {doc.get('equipment') or '-'}\n"
                 f"Marca e modelo: {doc.get('brand_model') or '-'}\nDescrição do cliente: {doc.get('description')}\n"
                 f"Fotografias anexadas: {len(doc.get('photos') or [])}")
        chat_ = _new_chat(f"diag-{payload.id}-{uuid.uuid4()}", DIAGNOSIS_SYSTEM)

        async def save(full: str):
            await db.quotes.update_one({"id": payload.id}, {"$set": {
                "ai_diagnosis": full, "ai_diagnosis_at": datetime.now(timezone.utc).isoformat()}})

        return StreamingResponse(_stream(chat_, f"Faz o pré-diagnóstico deste pedido:\n{facts}", save),
                                 media_type="text/event-stream", headers=SSE_HEADERS)

    @admin.get("/chats")
    async def list_chats(limit: int = 100):
        limit = max(1, min(limit, 300))
        pipeline = [
            {"$sort": {"created_at": 1}},
            {"$group": {
                "_id": "$session_id",
                "first_at": {"$first": "$created_at"},
                "last_at": {"$last": "$created_at"},
                "messages": {"$sum": 1},
                "questions": {"$sum": {"$cond": [{"$eq": ["$role", "user"]}, 1, 0]}},
                "first_question": {"$first": {"$cond": [{"$eq": ["$role", "user"]}, "$content", None]}},
                "lang": {"$first": "$lang"},
            }},
            {"$sort": {"last_at": -1}},
            {"$limit": limit},
        ]
        items = []
        async for g in db.chat_messages.aggregate(pipeline):
            items.append({"session_id": g["_id"], "first_at": g["first_at"], "last_at": g["last_at"],
                          "messages": g["messages"], "questions": g["questions"],
                          "first_question": g["first_question"] or "", "lang": g.get("lang") or "pt"})
        since = (datetime.now(timezone.utc).replace(microsecond=0) - timedelta(days=30)).isoformat()
        stats = {
            "conversations": len(await db.chat_messages.distinct("session_id")),
            "questions_30d": await db.chat_messages.count_documents({"role": "user", "created_at": {"$gte": since}}),
        }
        return {"items": items, "stats": stats}

    @admin.get("/chats/{session_id}")
    async def get_chat(session_id: str):
        items = await db.chat_messages.find({"session_id": session_id}, {"_id": 0, "role": 1, "content": 1, "created_at": 1}) \
            .sort("created_at", 1).limit(500).to_list(500)
        if not items:
            raise HTTPException(status_code=404, detail="Conversa não encontrada")
        return {"messages": items}

    @admin.delete("/chats/{session_id}")
    async def delete_chat(session_id: str):
        res = await db.chat_messages.delete_many({"session_id": session_id})
        return {"deleted": res.deleted_count}

    @admin.post("/chats/insights")
    async def chat_insights():
        since = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
        rows = await db.chat_messages.find({"role": "user", "created_at": {"$gte": since}}, {"_id": 0, "content": 1}) \
            .sort("created_at", -1).limit(300).to_list(300)
        if not rows:
            async def empty():
                yield _sse({"delta": "Ainda não há perguntas no chat nos últimos 30 dias."})
                yield _sse({"done": True})
            return StreamingResponse(empty(), media_type="text/event-stream", headers=SSE_HEADERS)
        questions = "\n".join(f"- {r['content'][:300]}" for r in rows)
        chat_ = _new_chat(f"insights-{uuid.uuid4()}", INSIGHTS_SYSTEM)
        return StreamingResponse(_stream(chat_, f"Perguntas dos visitantes ({len(rows)}):\n{questions}"),
                                 media_type="text/event-stream", headers=SSE_HEADERS)

    return public, admin
