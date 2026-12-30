// One question to a model through OpenRouter. What it cost is always written down, also when it fails.
import { go, now } from './db.mjs';
export const PRICE = { 'anthropic/claude-opus-5.6': [4, 20], 'anthropic/claude-sonnet-5.6': [2, 10], 'openai/gpt-6.3-astra': [8, 40], 'x-ai/grok-4.7': [2, 6], 'anthropic/claude-haiku-5.5': [0.1, 0.5] };
export const WRITERS = Object.keys(PRICE), HELPER = 'anthropic/claude-haiku-5.5'; export const hasWriter = () => !!process.env.OPENROUTER_API_KEY;
const JSONONLY = '\nAnswer with one JSON object that follows the format and nothing else.';
export async function ask({ model, system, prompt, schema, max = 9000, user, wait = 200000, effort, image }) {
  const t0 = now(); let ok = 0, use = {}; const send = (form) => fetch((process.env.OPENROUTER_URL || 'https://openrouter.ai/api/v1') + '/chat/completions', { method: 'POST', signal: AbortSignal.timeout(wait), headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, max_tokens: max, usage: { include: true }, ...(effort ? { reasoning: { effort } } : {}), messages: [{ role: 'system', content: [{ type: 'text', text: system + (schema && !form ? `${JSONONLY} The format as a JSON schema, every key is required unless it says otherwise: ${JSON.stringify(schema)}` : ''), cache_control: { type: 'ephemeral' } }] }, { role: 'user', content: image ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: `data:image/${image.type};base64,${image.data.toString('base64')}` } }] : prompt }], ...(form ? { response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: !model.startsWith('openai/'), schema } } } : {}) }) });
  try {
    let res = await send(!!schema), j = await res.json(); if (schema && res.status === 400) { console.error('form refused', model, JSON.stringify(j.error).slice(0, 400)); res = await send(false); j = await res.json(); }
    use = j.usage || {}; if (!res.ok || j.error) { const e = new Error(j.error?.message || 'No answer'); e.status = res.status; throw e; } const c = j.choices?.[0], out = c?.message?.content; if (!out || c.finish_reason === 'length') throw new Error('Not finished: ' + c?.finish_reason); const back = schema ? JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)) : out.trim(); ok = 1; return back;
  } catch (e) { console.error('ai', model, e.status || '', e.message); if (e.status === 402) throw Object.assign(new Error('The AI has run out of credit for now. Your words are safe, so please try again later.'), { broke: true, wait: /in-flight/.test(e.message) }); throw new Error('The AI had a problem. Nothing was charged, so please try again.'); }
  finally { const p = PRICE[model] || [0, 0]; go('INSERT INTO ai_calls(user,model,input,output,cost,ok,created) VALUES(?,?,?,?,?,?,?)', user, model, use.prompt_tokens || 0, use.completion_tokens || 0, use.cost ?? ((use.prompt_tokens || 0) * p[0] + (use.completion_tokens || 0) * p[1]) / 1e6, ok, t0); }
}
/* One picture in, one picture out. Used once per character, never while a video is made. */
export const PAINTER = 'google/gemini-nano-banana-3';
/* OpenRouter only makes pictures for accounts that hold at least one dollar, whatever the picture costs. */
export async function paint({ prompt, image, user, wait = 120000 }) {
  const t0 = now(); let ok = 0, use = {};
  try {
    const url = `data:image/${image.type};base64,${image.data.toString('base64')}`, post = async (at, body) => { const res = await fetch((process.env.OPENROUTER_URL || 'https://openrouter.ai/api/v1') + at, { method: 'POST', signal: AbortSignal.timeout(wait), headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: PAINTER, ...body }) }), j = await res.json().catch(() => ({})); return { res, j, bad: !res.ok || j.error }; };
    const r = await post('/images', { prompt, n: 1, aspect_ratio: '1:1', resolution: '1K', response_format: 'b64_json', input_references: [{ type: 'image_url', image_url: { url } }] });
    const { res, j, bad } = r; use = j.usage || {}; if (bad) throw Object.assign(new Error(j.error?.message || 'No picture'), { status: res.status }); const b = j.data?.[0]?.b64_json; if (!b) throw new Error('No picture came back'); ok = 1; return Buffer.from(b.replace(/^data:[^,]+,/, ''), 'base64');
  } catch (e) { console.error('paint', e.status || '', e.message); if (e.status === 402) throw Object.assign(new Error('The AI has run out of credit for now. Please try again later.'), { broke: true }); throw new Error('The AI had a problem. Nothing was charged, so please try again.'); }
  finally { go('INSERT INTO ai_calls(user,model,input,output,cost,ok,created) VALUES(?,?,?,?,?,?,?)', user, PAINTER, use.prompt_tokens || 0, use.completion_tokens || 0, use.cost ?? (ok ? 0.04 : 0), ok, t0); }
}
