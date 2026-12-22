import { provideApp, type App } from "../src/server/app.ts";

type Handler = (req: Request, route: { params: Promise<Record<string, string | string[]>> }) => Promise<Response>;

// Tiny router from URL path to route file. Tests call the real handlers with no server running.
const modules = import.meta.glob<Record<string, Handler>>("../src/app/api/**/route.ts");

interface Route {
  segments: string[];
  load: () => Promise<Record<string, Handler>>;
}

const routes: Route[] = Object.entries(modules).map(([file, load]) => ({
  segments: file.replace("../src/app/api/", "").replace(/\/?route\.ts$/, "").split("/").filter(Boolean),
  load,
}));

function match(path: string[]) {
  let best: { route: Route; params: Record<string, string | string[]>; score: number } | undefined;
  for (const route of routes) {
    const params: Record<string, string | string[]> = {};
    let score = 0;
    let ok = true;
    for (let i = 0; i < route.segments.length; i++) {
      const seg = route.segments[i]!;
      if (seg.startsWith("[...")) {
        params[seg.slice(4, -1)] = path.slice(i);
        score += 1;
        if (path.length <= i) ok = false;
        break;
      }
      if (path[i] === undefined) {
        ok = false;
        break;
      }
      if (seg.startsWith("[")) {
        params[seg.slice(1, -1)] = decodeURIComponent(path[i]!);
        score += 10;
      } else if (seg === path[i]) score += 100;
      else {
        ok = false;
        break;
      }
      if (i === route.segments.length - 1 && path.length > route.segments.length) ok = false;
    }
    if (ok && (!best || score > best.score)) best = { route, params, score };
  }
  return best;
}

export interface TestResponse {
  status: number;
  cookies: string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

class Call implements PromiseLike<TestResponse> {
  readonly #app: App;
  readonly #method: string;
  readonly #url: string;
  readonly #headers: Record<string, string> = {};
  #payload: unknown;

  constructor(app: App, method: string, url: string) {
    this.#app = app;
    this.#method = method;
    this.#url = url;
  }

  set(name: string, value: string) {
    this.#headers[name] = value;
    return this;
  }

  send(payload?: unknown) {
    this.#payload = payload;
    return this;
  }

  async #run(): Promise<TestResponse> {
    provideApp(this.#app);
    const url = new URL(this.#url, "http://localhost");
    const found = match(url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean));
    if (!found) throw new Error(`No route file for ${this.#method} ${this.#url}`);
    const handler = (await found.route.load())[this.#method];
    const init: RequestInit = { method: this.#method, headers: { ...this.#headers } };
    if (this.#payload !== undefined) {
      init.body = typeof this.#payload === "string" ? this.#payload : JSON.stringify(this.#payload);
      (init.headers as Record<string, string>)["content-type"] = "application/json";
    }
    if (!handler) return { status: 405, cookies: [], body: { error: `No ${this.#method} handler for ${url.pathname}` } };
    const res = await handler(new Request(url, init), { params: Promise.resolve(found.params) });
    return { status: res.status, cookies: res.headers.getSetCookie(), body: await res.json() };
  }

  then<A = TestResponse, B = never>(
    onfulfilled?: ((value: TestResponse) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ) {
    return this.#run().then(onfulfilled, onrejected);
  }
}

export const request = (app: App) => ({
  get: (url: string) => new Call(app, "GET", url),
  post: (url: string) => new Call(app, "POST", url),
  put: (url: string) => new Call(app, "PUT", url),
});
