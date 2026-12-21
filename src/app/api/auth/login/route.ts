import { z } from "zod";
import { issueSession, sessionCookie } from "@/server/auth/session.ts";
import { endpoint } from "@/server/http/handler.ts";
import { nowOf } from "@/server/lib/clock.ts";
import { NotFound } from "@/server/lib/errors.ts";

export const dynamic = "force-dynamic";

const credentials = z.object({ email: z.string().min(1), password: z.string().min(1) }).strict();

export const POST = endpoint(
  async ({ app, json }) => {
    const { email, password } = credentials.parse(await json());
    const nexusId = await app.personMgt.verifyCredentials(email, password, nowOf(app.clock));
    const person = await app.personMgt.getPerson(nexusId);
    if (!person) throw new NotFound("Person", nexusId);
    return { status: 200, body: { nexusId, name: person.name }, cookies: [sessionCookie(issueSession(nexusId))] };
  },
  { authenticate: false },
);
