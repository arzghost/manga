import "server-only";
import { cookies } from "next/headers";
import {
  randomBytes,
  createHmac,
  timingSafeEqual,
  randomUUID,
} from "node:crypto";
import { classes as initial, users } from "./fixture";
import {
  AppError,
  noteValue,
  type User,
  type Booking,
  type ClassItem,
} from "./domain";
type Store = {
  classes: ClassItem[];
  bookings: Booking[];
  secret: string;
  limits: Map<string, { at: number; count: number }>;
};
const g = globalThis as typeof globalThis & { courseStore?: Store };
function store(): Store {
  return (g.courseStore ??= {
    classes: structuredClone(initial),
    bookings: [],
    secret: randomBytes(32).toString("hex"),
    limits: new Map(),
  });
}
function sign(text: string) {
  return createHmac("sha256", store().secret).update(text).digest("hex");
}
export async function session(): Promise<{ user: User } | null> {
  const raw = (await cookies()).get("course_session")?.value;
  if (!raw) return null;
  const [payload, signature] = raw.split(".");
  if (
    !payload ||
    !signature ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(sign(payload)))
  )
    return null;
  const data = JSON.parse(Buffer.from(payload, "base64url").toString());
  if (data.exp < Date.now()) return null;
  const user = users.find((item) => item.id === data.id);
  return user ? { user } : null;
}
export async function requireUser() {
  const s = await session();
  if (!s) throw new AppError(401, "Войдите, чтобы продолжить");
  return s;
}
export async function login(input: Record<string, unknown>) {
  const user = users.find((item) => item.id === input.demoId);
  if (!user) throw new AppError(400, "Выберите учебную роль");
  const payload = Buffer.from(
    JSON.stringify({ id: user.id, exp: Date.now() + 3600000 }),
  ).toString("base64url");
  const token = payload + "." + sign(payload);
  (await cookies()).set("course_session", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 3600,
  });
}
export async function logout() {
  (await cookies()).delete("course_session");
}
export async function getClasses() {
  const { classes, bookings } = store();
  return classes.map((item) => ({
    ...item,
    free_seats:
      item.capacity - bookings.filter((booking) => booking.class_id === item.id).length,
  }));
}
export async function getBookings() {
  const { user } = await requireUser();
  return store().bookings.filter(
    (booking) => user.role === "admin" || booking.user_id === user.id,
  );
}
export async function saveBooking(input: Record<string, unknown>, id?: string) {
  const s = await requireUser();
  if (typeof input.class_id !== "string")
    throw new AppError(400, "Выберите занятие");
  const note = noteValue(input.note ?? "");
  const state = store();
  const old = id
    ? state.bookings.find((b) => b.id === id && b.user_id === s.user.id)
    : null;
  if (id && !old) throw new AppError(404, "Запись недоступна");
  const c = state.classes.find((c) => c.id === input.class_id);
  if (!c) throw new AppError(400, "Занятие недоступно");
  if (
    state.bookings.some(
      (b) => b.id !== id && b.user_id === s.user.id && b.class_id === c.id,
    )
  )
    throw new AppError(409, "Вы уже записаны на это занятие");
  if (
    state.bookings.filter((b) => b.id !== id && b.class_id === c.id).length >=
    c.capacity
  )
    throw new AppError(409, "Свободных мест нет");
  if (old) {
    old.class_id = c.id;
    old.note = note;
    return old;
  }
  const value = {
    id: randomUUID(),
    user_id: s.user.id,
    class_id: c.id,
    note,
    created_at: new Date().toISOString(),
  };
  state.bookings.push(value);
  return value;
}
export async function deleteBooking(id: string) {
  const s = await requireUser();
  const list = store().bookings;
  const i = list.findIndex((b) => b.id === id && b.user_id === s.user.id);
  if (i < 0) throw new AppError(404, "Запись недоступна");
  list.splice(i, 1);
}
export async function changeClass(input: Record<string, unknown>) {
  const s = await requireUser();
  if (s.user.role !== "admin")
    throw new AppError(403, "Доступно только администратору");
  if (
    typeof input.id !== "string" ||
    typeof input.title !== "string" ||
    input.title.trim().length < 3 ||
    input.title.length > 100
  )
    throw new AppError(400, "Название: от 3 до 100 символов");
  const c = store().classes.find((c) => c.id === input.id);
  if (!c) throw new AppError(404, "Занятие не найдено");
  c.title = input.title.trim();
}
export function takeQuota(userId: string) {
  const limits = store().limits;
  const now = Date.now();
  const previous = limits.get(userId);
  const window = previous && now - previous.at < 60_000
    ? previous
    : { at: now, count: 0 };
  if (window.count >= 20)
    throw new AppError(429, "Лимит запросов исчерпан, попробуйте через минуту");
  window.count++;
  limits.set(userId, window);
}
export async function readInput(req: Request) {
  const text = await req.text();
  if (text.length > 12000) throw new AppError(413, "Слишком большой запрос");
  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw 0;
    return body as Record<string, unknown>;
  } catch {
    throw new AppError(400, "Некорректный запрос");
  }
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return; // CLI/API clients do not necessarily send Origin.
  const url = new URL(req.url);
  // Next can normalise req.url to localhost during local development.
  // The actual Host header preserves the origin used by the browser.
  const host = req.headers.get("host") ?? url.host;
  let valid = false;
  try {
    const source = new URL(origin);
    valid =
      ["http:", "https:"].includes(source.protocol) && source.host === host;
  } catch {
    /* A malformed or opaque origin is denied. */
  }
  if (!valid) throw new AppError(403, "Недопустимый источник запроса");
}
export async function api(work: () => Promise<unknown>, status = 200) {
  try {
    return Response.json(await work(), {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    const known = e instanceof AppError;
    if (!known)
      console.error(
        "course_api_failure",
        e instanceof Error ? e.name : "unknown",
      );
    return Response.json(
      {
        error: known
          ? e.message
          : "Сервис временно недоступен, попробуйте позже",
      },
      { status: known ? e.status : 500 },
    );
  }
}
