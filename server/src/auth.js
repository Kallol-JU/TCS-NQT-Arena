import jwt from 'jsonwebtoken';
export function auth(req, res, next) {
  try {
    req.userId = jwt.verify((req.headers.authorization ?? '').replace('Bearer ', ''), process.env.JWT_SECRET).id;
    next();
  } catch { res.status(401).json({ error: 'Unauthorized' }); }
}
export const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
