import {
  api,
  getBookings,
  saveBooking,
  readInput,
  sameOrigin,
} from "@/lib/server";
export async function GET() {
  return api(async () => ({ bookings: await getBookings() }));
}
export async function POST(req: Request) {
  return api(async () => {
    sameOrigin(req);
    return { booking: await saveBooking(await readInput(req)) };
  }, 201);
}
