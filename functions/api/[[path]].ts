/** Cloudflare Pages Function: every /api/* request. */
import type { PagesFunction } from "@cloudflare/workers-types";
import type { Env } from "../../server/core";
import { handleRequest } from "../../server/app";

export const onRequest: PagesFunction<Env> = async (context) =>
  (await handleRequest(context.request as unknown as Request, context.env, (p) => context.waitUntil(p))) as never;
