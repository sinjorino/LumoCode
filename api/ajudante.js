module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  try {
    const r = await fetch('https://SUA-URL-DO-SINJORINO.vercel.app/api/ext-chat', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.SINJORINO_API_KEY
      },
      body: JSON.stringify(req.body || {})
    });
    const data = await r.json().catch(() => ({}));
    return res.status(r.status).json(data);
  } catch (e) {
    return res.status(502).json({ error: 'Erro ao conectar ao Sinjorino.' });
  }
};
