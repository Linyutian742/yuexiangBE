// GET /api/boosters_info —— 打手展示页数据：直接取自打手账户，只返回 OP 等级 = 2 且未封禁的账号。
// 段位/擅长/简介来自 booster_info 档案表（按用户名关联，没有档案时留空），后台改账户或档案都即时生效。
import { cached } from '../_lib/cache.js';

const TTL = 60;

const SQL =
  'SELECT u.uid AS uid, u.username AS name, ' +
  '(SELECT rank FROM booster_info b WHERE b.name = u.username ORDER BY b.id DESC LIMIT 1) AS rank, ' +
  '(SELECT specialty FROM booster_info b2 WHERE b2.name = u.username ORDER BY b2.id DESC LIMIT 1) AS specialty, ' +
  '(SELECT intro FROM booster_info b3 WHERE b3.name = u.username ORDER BY b3.id DESC LIMIT 1) AS intro ' +
  "FROM users u WHERE u.op_level = 2 AND u.status = 'yes' ORDER BY u.created_at";

async function list(env) {
  if (!env.DB) return { success: true, boosters: [] };
  try {
    const { results } = await env.DB.prepare(SQL).all();
    const boosters = (results || []).map((b) => ({
      uid: b.uid || '',
      name: b.name || '',
      rank: b.rank || '',
      specialty: b.specialty || '',
      intro: b.intro || '',
    }));
    return { success: true, boosters };
  } catch (e) {
    return { success: false, msg: '打手读取失败：' + ((e && e.message) || e) };
  }
}

export async function onRequestGet({ request, env }) {
  return cached(request, '/api/boosters_info', TTL, () => list(env));
}