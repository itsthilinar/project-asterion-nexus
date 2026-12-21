import { z } from "zod";
import { issueSession, sessionCookie } from "@/server/auth/session.ts";
import { endpoint } from "@/server/http/handler.ts";
import { NotFound } from "@/server/lib/errors.ts";

export const dynamic = "force-dynamic";

// Demo only: signs you in as any seeded person, no password.
export const POST = endpoint(
  async ({ app, json }) => {
    const { nexusId } = z.object({ nexusId: z.string().min(1) }).strict().parse(await json());
    const person = await app.personMgt.getPerson(nexusId);
    if (!person) throw new NotFound("Person", nexusId);
    return { status: 200, body: { nexusId, name: person.name }, cookies: [sessionCookie(issueSession(nexusId))] };
  },
  { demoOnly: true },
);
