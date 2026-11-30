import type { Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
// This scope permits only AI requests about supplied text/audio. It is never a database identity.
export function demoAiIdentity(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (req.get("X-Zubaan-Demo") === "1") {
    res.locals.demoAi = true;
    next();
    return true;
  }
  return false;
}
export const demoAiLimit = rateLimit({
  windowMs: 60000,
  limit: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error:
      "The shared demo voice is busy. Wait a minute, use text, or sign in to your private account.",
  },
});
let day = "",
  used = 0;
export function demoAiBudget(_req: Request, res: Response, next: NextFunction) {
  const today = new Date().toISOString().slice(0, 10);
  if (day !== today) {
    day = today;
    used = 0;
  }
  if (used >= 120) {
    res
      .status(429)
      .json({
        error:
          "The shared demo AI allowance is used for today. Standard commands still work; private accounts have a separate allowance.",
      });
    return;
  }
  used++;
  next();
}
