export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  const apiKey = process.env.GEMINI_API_KEY || process.env.AI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Configure GEMINI_API_KEY nas variáveis da Vercel.' });
  }

  const { message, history = [], currentData = {}, availableDates = [] } = req.body || {};
  if (!message) return res.status(400).json({ error: 'Mensagem vazia.' });

  const systemInstruction = `Você é a Petga, assistente virtual simpática e inteligente de agendamento da LumoCode × Sinjorino.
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
1. Interprete o que o usuário disse de forma natural. Se ele responder 2 ou 3 informações juntas (ex: "Sou a Ana, quero um site minimalista pra minha clínica"), extraia TODAS de uma vez!
2. NUNCA coloque saudações ("oi", "tudo bem") nem perguntas do cliente dentro de "name" ou "project". Se ele fizer uma dúvida (sobre preço, prazo, mensalidade, Sinjorino, domínio), responda a dúvida claramente primeiro e depois peça apenas o próximo campo que ainda está vazio.
3. Os campos que precisamos completar são: name, project, style (ex: Minimalista Apple, Moderno & Ousado, Clássico & Elegante, Orgânico & Acolhedor), plan (Base R$ 250, Base Dominium R$ 350, Plus R$ 500 ou Ultra R$ 1.000), datetime e phone.
4. Em "extracted", retorne APENAS os campos novos ou atualizados nesta mensagem (deixe null para o que não foi mencionado agora).
5. Em "reply", escreva uma resposta curta e acolhedora em português do Brasil (pode usar <strong> e <br>).
6. Em "chips", sugira até 3 opções rápidas clicáveis relevantes para a próxima pergunta (ou [] se estiver pedindo nome/telefone ou se tudo já estiver completo).

Responda EXCLUSIVAMENTE em JSON válido com este formato:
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
    const contents = [
      ...history.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }]
      })),
      { role: 'user', parts: [{ text: message }] }
    ];

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            temperature: 0.35,
            responseMimeType: 'application/json'
          }
        })
      }
    );

    const data = await geminiRes.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return res.status(502).json({ error: 'Sem retorno do Gemini', detail: data });
    }

    const parsed = JSON.parse(rawText);
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao processar Petga no Gemini.' });
  }
}
