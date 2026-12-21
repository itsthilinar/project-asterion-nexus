import type { ApiError } from "@/shared";
import { getApp, type App } from "../app.ts";
import { cookieFrom, readSession } from "../auth/session.ts";
import { BadRequest, Forbidden, NotFound, Unauthenticated } from "../lib/errors.ts";
import { describeError } from "./errors.ts";

export interface Reply {
  status: number;
  body: unknown;
  cookies?: string[];
}

export const ok = (body: unknown): Reply => ({ status: 200, body });
export const created = (body: unknown): Reply => ({ status: 201, body });

export interface Context<P> {
  app: App;
  actor: string;
  params: P;
  query: URLSearchParams;
  url: string;
  json(): Promise<unknown>;
}

interface Options {
  authenticate?: boolean;
  demoOnly?: boolean;
}

// The acting person always comes from the signed session cookie, never from the request body.
async function actingPerson(app: App, req: Request) {
  const id = readSession(cookieFrom(req));
  if (!id) throw new Unauthenticated("Sign in to continue");
  if (!(await app.personMgt.getPerson(id))) throw new Unauthenticated("Sign in to continue");
  return id;
}

// Cheap CSRF guard: a write sent from another site gets a 403.
function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || req.method === "GET" || req.method === "HEAD") return;
  if (new URL(origin).host !== new URL(req.url).host) throw new Forbidden("Cross-site requests are refused");
}

async function readJson(req: Request) {
  const text = await req.text();
  if (!text.trim()) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new BadRequest("Request body is not valid JSON");
  }
}

// Every route goes through this: auth, JSON parsing and error mapping live here, so route files stay thin.
export function endpoint<P extends Record<string, string> = Record<string, never>>(
  run: (ctx: Context<P>) => Promise<Reply>,
  options: Options = {},
) {
  return async (req: Request, route?: { params: Promise<P> }): Promise<Response> => {
    try {
      sameOrigin(req);
      const app = await getApp();
      if (options.demoOnly && !app.demo) throw new NotFound("Endpoint", new URL(req.url).pathname);
      // Demo routes skip auth on purpose, since one of them is how you sign in as a persona.
      const open = options.authenticate === false || options.demoOnly === true;
      const actor = open ? "" : await actingPerson(app, req);
      const reply = await run({
        app,
        actor,
        params: (await route?.params) ?? ({} as P),
        query: new URL(req.url).searchParams,
        url: req.url,
        json: () => readJson(req),
      });
      const headers = new Headers();
      for (const cookie of reply.cookies ?? []) headers.append("Set-Cookie", cookie);
      return Response.json(reply.body, { status: reply.status, headers });
    } catch (error) {
      const { status, body } = describeError(error);
      if (status === 500) console.error(error);
      return Response.json(body satisfies ApiError, { status });
    }
  };
}
