// POST /api/admin/product/update —— 按 id 修改商品，成功后失效商品缓存（后台改完前台立刻生效）。
import { json, readJson } from '../../../_lib/http.js';
import { currentAdmin } from '../../../_lib/auth.js';
import { adminLog } from '../../../_lib/adminlog.js';
import { purge } from '../../../_lib/cache.js';

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);
  const admin = await currentAdmin(request, body, env);
  if (!admin) return json({ success: false, msg: '无权限' }, 403);

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return json({ success: false, msg: '操作失败' });

  const title = String(body.title || '').trim();
  const price = String(body.price || '').trim();
  const description = String(body.description || '').trim();
  if (!title || !price) return json({ success: false, msg: '标题和价格不能为空' });

  const res = await env.DB.prepare(
    'UPDATE products SET title = ?, price = ?, description = ? WHERE id = ?'
  )
    .bind(title, price, description, id)
    .run();
  const changes = res.meta ? res.meta.changes : 0;
  if (!changes) return json({ success: false, msg: '商品不存在' });

  await adminLog(env, admin, '更新了商品 #' + id);
  await purge(request, ['/api/products']);
  return json({ success: true });
}