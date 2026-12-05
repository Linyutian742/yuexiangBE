// GET /api/consult/messages —— 读自己的咨询会话（最近 100 条，按时间正序返回）。
// 返回前把客服的回复标记为已读，用户端轮询时未读数自然归零。
import { json } from '../../_lib/http.js';
import { currentUser } from '../../_lib/auth.js';

const LIMIT = 100;

export async function onRequestGet({ request, env }) {
  const user = await currentUser(request, null, env);
  if (!user) return json({ success: false, msg: '未登录' }, 401);
  if (user.status !== 'yes') return json({ success: false, msg: '账号已封禁' }, 403);

  let res;
  try {
    res = await env.DB.prepare(
      'SELECT id, sender, content, created_at FROM consult_messages WHERE uid = ? ORDER BY id DESC LIMIT ' + LIMIT
    )
      .bind(user.uid)
      .all();
  } catch (e) {
    return json({ success: false, msg: '咨询读取失败：' + ((e && e.message) || e) }, 500);
  }

  const messages = ((res && res.results) || [])
    .map((m) => ({
      id: m.id || 0,
      sender: m.sender === 'admin' ? 'admin' : 'user',
      content: m.content || '',
      created_at: m.created_at || '',
    }))
    .reverse();

  // 已读回写：只更新「客服发出且用户没看过」的行，1 次写
  if (messages.length) {
    try {
      await env.DB.prepare(
        "UPDATE consult_messages SET read_by_user = 1 WHERE uid = ? AND sender = 'admin' AND read_by_user = 0"
      )
        .bind(user.uid)
        .run();
    } catch (e) {}
  }

  return json({ success: true, messages });
}