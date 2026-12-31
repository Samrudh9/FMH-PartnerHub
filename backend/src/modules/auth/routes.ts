import { Router } from "express";
import { authRateLimiter } from "../../middleware/rate-limit.js";
import { login, logout, refresh, register } from "./controller.js";

export const authRouter = Router();

authRouter.post("/register", authRateLimiter, register);
authRouter.post("/login", authRateLimiter, login);
authRouter.post("/refresh", authRateLimiter, refresh);
authRouter.post("/logout", logout);
