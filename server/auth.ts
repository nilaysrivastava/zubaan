import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import rateLimit from "express-rate-limit";
import {
  scrypt as scryptCallback,
  randomBytes,
  timingSafeEqual,
  createHash,
  randomUUID,
} from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { query, pool } from "./database";
const scrypt = promisify(scryptCallback);
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export interface Account {
  id: string;
  username: string;
  display_name: string;
  preferred_role: "worker" | "employer";
  language: "en-IN" | "hi-IN" | "kn-IN" | "ta-IN" | "te-IN";
}
const secureCookies =
  process.env.NODE_ENV === "production" &&
  process.env.COOKIE_SECURE !== "false";
const cookieName = secureCookies ? "__Host-zubaan_session" : "zubaan_session";
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${key.toString("hex")}`;
}
export async function passwordMatches(password: string, hash: string) {
  const [scheme, salt, encoded] = hash.split("$");
  if (scheme !== "scrypt" || !salt || !encoded) return false;
  const key = (await scrypt(password, salt, 64)) as Buffer;
  const expected = Buffer.from(encoded, "hex");
  return key.length === expected.length && timingSafeEqual(key, expected);
}
const dummyHashPromise = passwordHash("a-dummy-password-for-timing-equality");
const cleanUser = (u: Account) => ({
  id: u.id,
  username: u.username,
  name: u.display_name,
  role: u.preferred_role,
  language: u.language,
  isDemo: false,
});
function cookieOptions() {
  return {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 7 * 86400000,
  };
}
async function startSession(user: Account, res: Response) {
  const token = randomBytes(32).toString("hex"),
    csrf = sha("csrf:" + token);
  await query(
    "INSERT INTO zb_sessions (token_hash,user_id,csrf_hash,expires_at) VALUES ($1,$2,$3,$4)",
    [
      sha(token),
      user.id,
      sha(csrf),
      new Date(Date.now() + 7 * 86400000).toISOString(),
    ],
  );
  res.cookie(cookieName, token, cookieOptions());
  res.setHeader("Cache-Control", "no-store");
  res.json({ user: cleanUser(user), csrfToken: csrf });
}
export async function authenticated(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (req.get("X-Zubaan-Demo")) {
      res
        .status(401)
        .json({ error: "Demo accounts cannot access private cloud records." });
      return;
    }
    const token = req.cookies?.[cookieName];
    if (!token || typeof token !== "string" || token.length !== 64) {
      res.status(401).json({ error: "Sign in to continue." });
      return;
    }
    const { rows } = await query<Account & { csrf_hash: string }>(
      "SELECT u.id,u.username,u.display_name,u.preferred_role,u.language,s.csrf_hash FROM zb_sessions s JOIN zb_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>$2",
      [sha(token), new Date().toISOString()],
    );
    const user = rows[0];
    if (!user) {
      res
        .status(401)
        .json({ error: "Your session expired. Please sign in again." });
      return;
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const csrf = req.headers["x-csrf-token"];
      if (typeof csrf !== "string" || sha(csrf) !== user.csrf_hash) {
        res
          .status(403)
          .json({
            error: "Session protection failed. Reload and sign in again.",
          });
        return;
      }
    }
    res.locals.user = user;
    next();
  } catch {
    res
      .status(503)
      .json({
        error: "Account service is temporarily unavailable. Try again shortly.",
      });
  }
}
export const auth = Router();
auth.use((_req, res, next) => {
  if (
    process.env.NODE_ENV === "production" &&
    !pool &&
    process.env.ALLOW_LOCAL_ACCOUNTS !== "true"
  ) {
    res
      .status(503)
      .json({
        error:
          "Persistent accounts are being configured. Please use the isolated demo.",
      });
    return;
  }
  next();
});
auth.use(
  rateLimit({
    windowMs: 15 * 60000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);
const credentials = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,40}$/),
  password: z.string().min(1).max(128),
});
auth.post("/signup", async (req, res, next) => {
  try {
    const input = credentials
      .extend({
        name: z.string().trim().min(1).max(100),
        role: z.enum(["worker", "employer"]),
        language: z.enum(["en-IN", "hi-IN", "kn-IN", "ta-IN", "te-IN"]),
      })
      .parse(req.body);
    if (
      input.password.length < 12 ||
      !/[a-z]/.test(input.password) ||
      !/[A-Z]/.test(input.password) ||
      !/[0-9]/.test(input.password)
    ) {
      res
        .status(400)
        .json({
          error:
            "Use at least 12 characters with uppercase, lowercase and a number.",
        });
      return;
    }
    if (
      input.username.endsWith("_demo") ||
      ["demo", "admin", "root", "support"].includes(input.username)
    ) {
      res.status(400).json({ error: "Choose a different private username." });
      return;
    }
    const user = {
      id: randomUUID(),
      username: input.username,
      display_name: input.name,
      preferred_role: input.role,
      language: input.language,
    };
    const hash = await passwordHash(input.password);
    try {
      await query(
        "INSERT INTO zb_users (id,username,password_hash,display_name,preferred_role,language,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)",
        [
          user.id,
          user.username,
          hash,
          user.display_name,
          user.preferred_role,
          user.language,
          new Date().toISOString(),
        ],
      );
    } catch {
      res
        .status(400)
        .json({ error: "That username is unavailable. Choose another." });
      return;
    }
    await startSession(user, res);
  } catch (e) {
    next(e);
  }
});
auth.post("/login", async (req, res, next) => {
  try {
    const input = credentials.parse(req.body);
    const { rows } = await query<Account & { password_hash: string }>(
      "SELECT * FROM zb_users WHERE username=$1",
      [input.username],
    );
    const user = rows[0];
    const correct = await passwordMatches(
      input.password,
      user?.password_hash ?? (await dummyHashPromise),
    );
    if (!user || !correct) {
      res.status(401).json({ error: "The username or password is incorrect." });
      return;
    }
    if (req.cookies?.[cookieName])
      await query("DELETE FROM zb_sessions WHERE token_hash=$1", [
        sha(req.cookies[cookieName]),
      ]);
    await startSession(user, res);
  } catch (e) {
    next(e);
  }
});
auth.get("/session", authenticated, async (req, res, next) => {
  try {
    const csrf = sha("csrf:" + req.cookies[cookieName]);
    res.setHeader("Cache-Control", "no-store");
    res.json({ user: cleanUser(res.locals.user), csrfToken: csrf });
  } catch (e) {
    next(e);
  }
});
auth.post("/logout", authenticated, async (req, res, next) => {
  try {
    await query("DELETE FROM zb_sessions WHERE token_hash=$1", [
      sha(req.cookies[cookieName]),
    ]);
    res.clearCookie(cookieName, {
      path: "/",
      secure: secureCookies,
      sameSite: "lax",
      httpOnly: true,
    });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});
