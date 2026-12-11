import {
  api,
  getClasses,
  changeClass,
  readInput,
  sameOrigin,
} from "@/lib/server";
export async function GET() {
  return api(async () => ({ classes: await getClasses() }));
}
export async function PATCH(req: Request) {
  return api(async () => {
    sameOrigin(req);
    await changeClass(await readInput(req));
    return { ok: true };
  });
}
