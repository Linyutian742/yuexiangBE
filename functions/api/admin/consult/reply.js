// POST /api/admin/consult/reply —— 管理员回复某个用户的咨询，写入 consult_messages（sender=admin）。
import { json, readJson, nowText } from '../../../_lib/http.js';
import { currentAdmin } from '../../../_lib/auth.js';
import { adminLog } from '../../../_lib/adminlog.js';

const MAX_CONTENT = 1000;

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);
  const admin = await currentAdmin(request, body, env);
  if (!admin) return json({ success: false, msg: '无权限' }, 403);

  const uid = String(body.uid || '').trim();
  const content = String(body.content || '').trim();
  if (!uid) return json({ success: false, msg: '缺少用户 uid' });
  if (!content) return json({ success: false, msg: '请填写回复内容' });
  if (content.length > MAX_CONTENT) return json({ success: false, msg: '回复太长了，请精简到 1000 字以内' });

  let target = null;
  try {
    target = await env.DB.prepare('SELECT uid, username FROM users WHERE uid = ?').bind(uid).first();
  } catch (e) {}
  if (!target) return json({ success: false, msg: '用户不存在' });

  try {
    await env.DB.prepare(
      'INSERT INTO consult_messages (uid, username, sender, content, created_at, read_by_user, read_by_admin) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(uid, target.username || '', 'admin', content, nowText(), 0, 1)
      .run();
  } catch (e) {
    return json({ success: false, msg: '回复失败：' + ((e && e.message) || e) }, 500);
  }

  await adminLog(env, admin, '回复了用户咨询 ' + (target.username || uid));
  return json({ success: true, msg: '已回复', created_at: nowText() });
}