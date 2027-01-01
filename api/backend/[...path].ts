import type { Request, Response } from "express";
import type { INestApplication } from "@nestjs/common";
import { createServerlessApp } from "../../apps/api/src/serverless-app";

let appPromise: Promise<INestApplication> | undefined;

export default async function handler(req: Request, res: Response) {
  appPromise ??= createServerlessApp();
  const app = await appPromise;
  const expressApp = app.getHttpAdapter().getInstance();
  const originalUrl = req.url ?? "/";
  req.url = originalUrl.replace(/^\/api\/backend(?=\/|\?|$)/, "") || "/";
  return expressApp(req, res);
}
