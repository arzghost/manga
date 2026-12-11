import {
  api,
  saveBooking,
  deleteBooking,
  readInput,
  sameOrigin,
} from "@/lib/server";
type Context = { params: Promise<{ id: string }> };
export async function PATCH(req: Request, ctx: Context) {
  return api(async () => {
    sameOrigin(req);
    return {
      booking: await saveBooking(await readInput(req), (await ctx.params).id),
    };
  });
}
export async function DELETE(req: Request, ctx: Context) {
  return api(async () => {
    sameOrigin(req);
    await deleteBooking((await ctx.params).id);
    return { ok: true };
  });
}
