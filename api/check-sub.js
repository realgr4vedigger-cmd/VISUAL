export default async function handler(req, res) {
  // Разрешаем запросы с фронтенда
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { userId } = req.query;
  const BOT_TOKEN = process.env.BOT_TOKEN;
  const CHANNEL_ID = process.env.CHANNEL_ID; // Например: -1002145678901

  if (!userId || !BOT_TOKEN || !CHANNEL_ID) {
    return res.status(400).json({ isPro: false, error: 'Missing params' });
  }

  try {
    // Спрашиваем у Telegram, состоит ли пользователь в закрытом VIP-канале
    const tgUrl = `https://telegram.org{BOT_TOKEN}/getChatMember?chat_id=${CHANNEL_ID}&user_id=${userId}`;
    const response = await fetch(tgUrl);
    const data = await response.json();

    if (!data.ok) {
      return res.status(200).json({ isPro: false });
    }

    const status = data.result.status;
    // Если пользователь участник, админ или создатель канала — доступ открыт
    const isPro = ['member', 'administrator', 'creator'].includes(status);

    return res.status(200).json({ isPro });
  } catch (err) {
    return res.status(500).json({ isPro: false, error: err.message });
  }
}
