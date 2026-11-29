export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  // Aceita OPENAI_API_KEY ou AI_API_KEY nas variáveis da Vercel
  const apiKey =
    process.env.OPENAI_API_KEY ||
    process.env.AI_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.GROK_API_KEY ||
    process.env.XAI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'Chave OPENAI_API_KEY não configurada na Vercel.' });
  }

  const { message, history = [], currentData = {}, availableDates = [] } = req.body || {};
  if (!message) return res.status(400).json({ error: 'Mensagem vazia.' });

  const systemPrompt = `Você é a Petga, assistente virtual simpática e inteligente de agendamento da LumoCode × Sinjorino.
Lema da empresa: "O preço mais acessível do mercado, com qualidade excepcional."
Parceria: LumoCode cria os sites (design estilo Apple, rápidos e responsivos) em conjunto com a Sinjorino IA (https://sinjorinoia.vercel.app).

Planos (pagamento único pela criação, sem mensalidade obrigatória):
- Base (R$ 250): site responsivo moderno, botão WhatsApp, SSL, subdomínio grátis (entrega 3 a 5 dias úteis).
- Base Dominium (R$ 350): tudo do Base + domínio próprio por 1 ano (3 a 5 dias úteis).
- Plus (R$ 500): design mais profissional sob medida, até 5 seções, SEO, animações e domínio próprio por 1 ano (7 a 10 dias úteis).
- Ultra (R$ 1.000): design nível estúdio, assistente Sinjorino IA integrado 24h, domínio próprio por 2 anos, SEO avançado, Analytics e suporte prioritário (7 a 10 dias úteis).

Dados atuais já coletados do cliente: ${JSON.stringify(currentData)}
Datas disponíveis sugeridas: ${JSON.stringify(availableDates)}

REGRAS IMPORTANTES:
1. Interprete o que o usuário disse de forma natural. Se ele der várias informações juntas (ex: "Sou a Ana, quero um site minimalista pra minha clínica"), extraia todas de uma vez!
2. NUNCA coloque saudações ("oi", "tudo bem") nem perguntas do cliente dentro de "name" ou "project". Se ele fizer uma dúvida (sobre preço, prazo, mensalidade, Sinjorino, domínio), responda claramente primeiro e depois peça apenas o próximo campo que falta.
3. Campos necessários: name, project, style (Minimalista Apple, Moderno & Ousado, Clássico & Elegante, Orgânico & Acolhedor), plan (Base R$ 250, Base Dominium R$ 350, Plus R$ 500 ou Ultra R$ 1.000), datetime e phone.
4. Em "extracted", preencha APENAS os campos identificados nesta mensagem (deixe null nos demais).
5. Em "reply", escreva uma resposta curta e acolhedora em português do Brasil (pode usar <strong> e <br>).
6. Em "chips", sugira até 3 opções rápidas clicáveis relevantes (ou [] se pedir nome/telefone ou se tudo já estiver completo).

Responda SOMENTE com JSON válido neste formato exato:
{
  "reply": "string",
  "extracted": {
    "name": null,
    "project": null,
    "style": null,
    "plan": null,
    "datetime": null,
    "phone": null
  },
  "chips": ["opção 1", "opção 2"]
}`;

  try {
    let url = 'https://api.openai.com/v1/chat/completions';
    let model = 'gpt-6-luna';

    if (apiKey.startsWith('gsk_')) {
      url = 'https://api.groq.com/openai/v1/chat/completions';
      model = 'openai/gpt-oss-120b';
    } else if (apiKey.startsWith('xai-')) {
      url = 'https://api.x.ai/v1/chat/completions';
      model = 'grok-4.7';
    }

    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.text
      })),
      { role: 'user', content: message }
    ];

    const apiRes = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        response_format: { type: 'json_object' }
      })
    });

    const data = await apiRes.json();
    let rawText = data?.choices?.[0]?.message?.content || '';

    if (!rawText) {
      return res.status(502).json({ error: 'Sem resposta da OpenAI', detail: data });
    }

    rawText = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText, extracted: {}, chips: [] };
    }

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao conectar na OpenAI.' });
  }
}
