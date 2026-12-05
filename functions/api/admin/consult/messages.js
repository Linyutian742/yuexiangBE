// GET /api/admin/consult/messages?uid=xxx —— 某个用户的完整咨询记录（最多 200 条），读完即标记已读。
import { json } from '../../../_lib/http.js';
import { currentAdmin } from '../../../_lib/auth.js';

const LIMIT = 200;

export async function onRequestGet({ request, env }) {
  const admin = await currentAdmin(request, null, env);
  if (!admin) return json({ success: false, msg: '无权限' }, 403);

  let uid = '';
  try {
    uid = new URL(request.url).searchParams.get('uid') || '';
  } catch (e) {}
  if (!uid) return json({ success: false, msg: '缺少用户 uid' });

  let res;
  try {
    res = await env.DB.prepare(
      'SELECT id, uid, sender, content, created_at, read_by_user FROM consult_messages WHERE uid = ? ORDER BY id DESC LIMIT ' + LIMIT
    )
      .bind(uid)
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
      read_by_user: Number(m.read_by_user || 0) === 1,
    }))
    .reverse();

  try {
    await env.DB.prepare(
      "UPDATE consult_messages SET read_by_admin = 1 WHERE uid = ? AND sender = 'user' AND read_by_admin = 0"
    )
      .bind(uid)
      .run();
  } catch (e) {}

  return json({ success: true, uid, messages });
}