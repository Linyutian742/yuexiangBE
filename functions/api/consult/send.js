// POST /api/consult/send —— 用户向客服发一条咨询消息，写入 D1 consult_messages。
// 鉴权一次读一行 users；被封禁账号不允许发咨询（与其它写接口一致）。
import { json, readJson, nowText } from '../../_lib/http.js';
import { currentUser } from '../../_lib/auth.js';

const MAX_CONTENT = 500;

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);
  const user = await currentUser(request, body, env);
  if (!user) return json({ success: false, msg: '未登录' }, 401);
  if (user.status !== 'yes') return json({ success: false, msg: '账号已封禁' }, 403);

  const content = String(body.content || '').trim();
  if (!content) return json({ success: false, msg: '请填写咨询内容' });
  if (content.length > MAX_CONTENT) {
    return json({ success: false, msg: '内容太长了，请精简到 500 字以内' });
  }

  try {
    await env.DB.prepare(
      'INSERT INTO consult_messages (uid, username, sender, content, created_at, read_by_user, read_by_admin) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(user.uid, user.username || '', 'user', content, nowText(), 1, 0)
      .run();
  } catch (e) {
    // 表未建时给出可照做的提示，避免前端只显示「发送失败」
    return json({ success: false, msg: '发送失败：' + ((e && e.message) || e) }, 500);
  }

  return json({ success: true, msg: '已发送', created_at: nowText() });
}