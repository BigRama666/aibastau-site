// Функция ai: ИИ-ассистент и ИИ-администратор панели AiBastau.
// Принимает переписку и описания инструментов, один раз вызывает Claude и возвращает ответ.
// Инструменты выполняет сама панель (у неё есть данные бизнеса), потом присылает результаты следующим запросом.
// Без ключа ANTHROPIC_API_KEY отвечает not_configured, и панель показывает «ИИ подключается».
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

export const MODEL = 'claude-opus-5-5';
export const DAILY_LIMIT = 300;          // запросов к ИИ на один бизнес в сутки
const MAX_BODY = 400_000;                // байт
const MAX_TOOLS = 12;

const SYSTEM = 'Ты встроенный ИИ-помощник CRM AiBastau для малого бизнеса в Казахстане. ' +
  'Данные бизнеса бери только из инструментов и не выдумывай цифры, цены и свободное время. ' +
  'Отвечай коротко, простым текстом без Markdown-таблиц. Суммы в тенге (₸).';

function cleanTools(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_TOOLS).map((t) => ({
    name: String(t && t.name || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
    description: String(t && t.description || '').slice(0, 1000),
    input_schema: (t && t.input_schema && typeof t.input_schema === 'object') ? t.input_schema : { type: 'object', properties: {} },
  })).filter((t) => t.name);
}

function cleanMessages(list) {
  if (!Array.isArray(list) || !list.length || list.length > 60) return null;
  for (const m of list) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant')) return null;
    if (typeof m.content !== 'string' && !Array.isArray(m.content)) return null;
  }
  if (list[0].role !== 'user') return null;
  return list.map((m) => ({ role: m.role, content: m.content }));
}

export async function handle(req, env, createClient, Anthropic) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return J({ error: 'POST only' }, 405);
  const raw = await req.text();
  if (raw.length > MAX_BODY) return J({ error: 'too_large', message: 'Слишком длинный запрос' }, 413);
  let b; try { b = JSON.parse(raw); } catch { return J({ error: 'bad_request', message: 'Неверный запрос' }, 400); }

  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: ud, error: ue } = await admin.auth.getUser(token);
  if (ue || !ud || !ud.user) return J({ error: 'auth', message: 'Войдите заново' }, 401);
  const me = ud.user.id;
  const tid = String(b.tenant_id || '');
  const { data: adm } = await admin.from('platform_admins').select('user_id').eq('user_id', me).maybeSingle();
  const { data: mem } = tid ? await admin.from('members').select('role').eq('user_id', me).eq('tenant_id', tid).maybeSingle() : { data: null };
  if (!adm && !mem) return J({ error: 'forbidden', message: 'Нет доступа к этому бизнесу' }, 403);

  const configured = !!env.ANTHROPIC_API_KEY;
  if (b.ping) return J({ ok: true, configured });
  if (!configured) return J({ error: 'not_configured', message: 'ИИ ещё не подключён: AiBastau добавит ключ' }, 503);

  const { data: t } = await admin.from('tenants').select('id').eq('id', tid).maybeSingle();
  if (!t) return J({ error: 'not_found', message: 'Бизнес не найден' }, 404);

  const messages = cleanMessages(b.messages);
  if (!messages) return J({ error: 'bad_request', message: 'Неверная переписка' }, 400);
  const tools = cleanTools(b.tools);

  const day = new Date().toISOString().slice(0, 10);
  const { data: used, error: lim } = await admin.rpc('ai_count', { p_tenant: tid, p_day: day });
  if (lim) return J({ error: 'server', message: 'Не удалось проверить лимит' }, 500);
  if ((used || 0) > DAILY_LIMIT) return J({ error: 'rate_limited', message: 'Лимит ИИ на сегодня исчерпан' }, 429);

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  try {
    const params = {
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      messages,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    };
    if (tools.length) params.tools = tools;
    const res = await client.beta.messages.create(params);
    return J({ content: res.content, stop_reason: res.stop_reason, model: res.model });
  } catch (e) {
    const status = e && e.status;
    console.error('anthropic error', status, e && e.message);
    if (status === 429 || status === 529) return J({ error: 'rate_limited', message: 'ИИ сейчас перегружен, попробуйте через минуту' }, 429);
    return J({ error: 'upstream', message: 'ИИ не ответил, попробуйте ещё раз' }, 502);
  }
}
