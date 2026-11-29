const INVALID_WORDS = new Set([
  'nunca', 'nao', 'nao sei', 'sei la', 'nada', 'ninguem', 'nenhum', 'nenhuma',
  'sim', 'talvez', 'depois', 'agora', 'hoje', 'amanha', 'ok', 'blz', 'beleza',
  'teste', 'testando', 'tanto faz', 'nao quero', 'nao tenho', 'oi', 'ola'
]);

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function sanitizeExtracted(ext) {
  const safe = { name: null, project: null, style: null, plan: null, datetime: null, phone: null };
  if (!ext || typeof ext !== 'object') return safe;

  if (ext.name) {
    const n = norm(ext.name);
    if (!INVALID_WORDS.has(n) && !/\d/.test(ext.name) && n.split(' ').length <= 4 && !/\b(nunca|jamais|nao|quero|site|loja|preco)\b/.test(n)) {
      safe.name = String(ext.name).trim();
    }
  }
  if (ext.project && !INVALID_WORDS.has(norm(ext.project)) && String(ext.project).trim().length >= 3) {
    safe.project = String(ext.project).trim();
  }
  if (ext.style && !INVALID_WORDS.has(norm(ext.style))) safe.style = String(ext.style).trim();
  if (ext.plan && !INVALID_WORDS.has(norm(ext.plan))) safe.plan = String(ext.plan).trim();
  if (ext.datetime && !INVALID_WORDS.has(norm(ext.datetime))) safe.datetime = String(ext.datetime).trim();
  if (ext.phone) {
    const digits = String(ext.phone).replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15) safe.phone = String(ext.phone).trim();
  }
  return safe;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  const apiKey = process.env.OPENAI_API_KEY || process.env.AI_API_KEY || process.env.GROQ_API_KEY || process.env.GROK_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Chave API não configurada na Vercel.' });

  const { message, history = [], currentData = {}, availableDates = [] } = req.body || {};
  if (!message) return res.status(400).json({ error: 'Mensagem vazia.' });

  const systemPrompt = `Você é a Petga, assistente virtual simpática e inteligente da LumoCode × Sinjorino.
Lema: "O preço mais acessível do mercado, com qualidade excepcional."
Parceira de IA: Sinjorino (https://sinjorinoia.vercel.app).

Planos (pagamento único, sem mensalidade obrigatória):
- Base (R$ 250): site responsivo moderno, botão WhatsApp, SSL, subdomínio grátis (3 a 5 dias úteis).
- Base Dominium (R$ 350): tudo do Base + domínio próprio por 1 ano (3 a 5 dias úteis).
- Plus (R$ 500): design mais profissional sob medida, até 5 seções, SEO, animações e domínio próprio por 1 ano (7 a 10 dias úteis).
- Ultra (R$ 1.000): design nível estúdio, assistente Sinjorino IA integrado 24h, domínio próprio por 2 anos, SEO avançado, Analytics e suporte prioritário (7 a 10 dias úteis).

Dados atuais coletados: ${JSON.stringify(currentData)}
Datas disponíveis: ${JSON.stringify(availableDates)}

REGRAS RIGOROSAS DE ANÁLISE:
1. Analise criticamente o que o cliente disse.
2. NUNCA aceite palavras negativas, evasivas, piadas ou saudações ("nunca", "não", "nada", "sei lá", "talvez", "oi", "teste", "ok") como sendo um nome, projeto, estilo, data ou telefone! Se o cliente disser algo assim (ex: "nunca"), responda com bom humor/simpatia e deixe TODOS os campos de "extracted" como null.
3. Só preencha "name" se for claramente um nome próprio de pessoa.
4. Só preencha "phone" se houver um número de telefone válido com pelo menos 8 dígitos.
5. Se o cliente fizer uma dúvida, responda claramente primeiro e depois peça apenas o próximo campo que falta (entre: name, project, style, plan, datetime, phone).
6. Responda SOMENTE em JSON válido:
{
  "reply": "texto curto em português (pode usar <strong> e <br>)",
  "extracted": { "name": null, "project": null, "style": null, "plan": null, "datetime": null, "phone": null },
  "chips": ["opção 1", "opção 2"]
}`;

  try {
    let url = 'https://api.openai.com/v1/chat/completions';
    let models = ['gpt-6-luna', 'gpt-4o-mini'];

    if (apiKey.startsWith('gsk_')) {
      url = 'https://api.groq.com/openai/v1/chat/completions';
      models = ['openai/gpt-oss-120b'];
    } else if (apiKey.startsWith('xai-')) {
      url = 'https://api.x.ai/v1/chat/completions';
      models = ['grok-4.7'];
    }

    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
      { role: 'user', content: message }
    ];

    let rawText = '';
    for (const model of models) {
      const apiRes = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages, response_format: { type: 'json_object' } })
      });
      const data = await apiRes.json();
      rawText = data?.choices?.[0]?.message?.content || '';
      if (apiRes.ok && rawText) break;
    }

    if (!rawText) return res.status(502).json({ error: 'Sem resposta da IA.' });

    rawText = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(rawText);
    parsed.extracted = sanitizeExtracted(parsed.extracted);

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao processar resposta da Petga.' });
  }
}
