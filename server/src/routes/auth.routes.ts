import { Router } from 'express';
import { cookieOptions, hashPassword, setAuth, verifyPassword } from '../middleware/auth.js';
import { User } from '../models/index.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

export const authRouter = Router();

authRouter.post('/register', async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    if (await User.exists({ email: input.email })) {
      res.status(409).json({ error: 'Account already exists' });
      return;
    }
    const user = await User.create({ email: input.email, passwordHash: await hashPassword(input.password) });
    setAuth(res, user.id);
    res.status(201).json({ user: { id: user.id, email: user.email } });
  } catch (e) {
    next(e);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const user = await User.findOne({ email: input.email });
    if (!user || !(await verifyPassword(input.password, String(user.passwordHash)))) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    setAuth(res, user.id);
    res.json({ user: { id: user.id, email: user.email } });
  } catch (e) {
    next(e);
  }
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie('vl_session', cookieOptions);
  res.status(204).end();
});
