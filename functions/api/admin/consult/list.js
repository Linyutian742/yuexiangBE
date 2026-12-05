// GET /api/admin/consult/list —— 咨询会话列表：按用户分组，给出最后一条消息与管理员未读数。
import { json } from '../../../_lib/http.js';
import { currentAdmin } from '../../../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  const admin = await currentAdmin(request, null, env);
  if (!admin) return json({ success: false, msg: '无权限' }, 403);

  let res;
  try {
    res = await env.DB.prepare(
      'SELECT uid, ' +
        'MAX(username) AS username, ' +
        'MAX(id) AS last_id, ' +
        'COUNT(*) AS total, ' +
        "SUM(CASE WHEN sender = 'user' AND read_by_admin = 0 THEN 1 ELSE 0 END) AS unread, " +
        '(SELECT content FROM consult_messages m2 WHERE m2.uid = m.uid ORDER BY m2.id DESC LIMIT 1) AS last_content, ' +
        '(SELECT sender FROM consult_messages m3 WHERE m3.uid = m.uid ORDER BY m3.id DESC LIMIT 1) AS last_sender, ' +
        '(SELECT created_at FROM consult_messages m4 WHERE m4.uid = m.uid ORDER BY m4.id DESC LIMIT 1) AS last_time ' +
        'FROM consult_messages m GROUP BY uid ORDER BY last_id DESC'
    ).all();
  } catch (e) {
    return json({ success: false, msg: '咨询读取失败：' + ((e && e.message) || e) }, 500);
  }

  const threads = ((res && res.results) || []).map((t) => ({
    uid: t.uid || '',
    username: t.username || '',
    total: Number(t.total || 0),
    unread: Number(t.unread || 0),
    last_content: t.last_content || '',
    last_sender: t.last_sender === 'admin' ? 'admin' : 'user',
    last_time: t.last_time || '',
  }));

  return json({ success: true, threads });
}