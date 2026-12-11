import {
  api,
  session,
  login,
  logout,
  readInput,
  sameOrigin,
} from "@/lib/server";
import { getLlmMode } from "@/lib/match";
export const runtime = "nodejs";
export async function GET() {
  return api(async () => ({
    user: (await session())?.user ?? null,
    llm: getLlmMode(),
  }));
}
export async function POST(req: Request) {
  return api(async () => {
    sameOrigin(req);
    await login(await readInput(req));
    return { ok: true };
  });
}
export async function DELETE(req: Request) {
  return api(async () => {
    sameOrigin(req);
    await logout();
    return { ok: true };
  });
}
