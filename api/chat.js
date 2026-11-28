export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  const apiKey = process.env.AI_API_KEY; // Sua chave salva na Vercel
  const apiUrl = process.env.AI_API_URL; // Ex: https://sinjorinoia.vercel.app/api/sua-rota

  if (!apiKey || !apiUrl) {
    return res.status(500).json({ error: 'Configure AI_API_KEY e AI_API_URL na Vercel.' });
  }

  const { message, history = [], mode = 'official', company = '' } = req.body || {};
  if (!message) return res.status(400).json({ error: 'Mensagem vazia.' });

  const contexto = mode === 'custom' && company
    ? `Você é a Sinjorino IA atendendo no site da empresa "${company}". Simule atendimento 24h simpático e direto em português.`
    : `Você é a assistente LumoCode × Sinjorino (https://sinjorinoia.vercel.app). Lema: "O preço mais acessível do mercado, com qualidade excepcional." Planos: Base R$ 250, Base Dominium R$ 350 (domínio 1 ano), Plus R$ 500 (design pro + domínio 1 ano), Ultra R$ 1.000 (design estúdio + Sinjorino IA + domínio 2 anos + pacote completo). Para agendar, indique a assistente Petga abaixo na página.`;

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Ajuste abaixo conforme sua API valida a chave (pode manter ambos ou deixar só o que você usa):
        'Authorization': `Bearer ${apiKey}`,
        'x-api-key': apiKey
      },
      body: JSON.stringify({
        // Mude ou remova os campos abaixo se sua API esperar outro nome específico:
        message: message,
        prompt: `${contexto}\n\nPergunta do usuário: ${message}`,
        system: contexto,
        history: history
      })
    });

    const data = await response.json();

    // Tenta ler os nomes de campo mais comuns que APIs retornam:
    const reply =
      data.reply ||
      data.response ||
      data.answer ||
      data.text ||
      data.output ||
      data.message ||
      data?.choices?.[0]?.message?.content ||
      '';

    if (!reply) {
      return res.status(502).json({ error: 'Formato de resposta inesperado', raw: data });
    }

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: 'Falha ao conectar na sua API.' });
  }
}
