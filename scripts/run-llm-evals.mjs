import { mkdir, writeFile } from "node:fs/promises";
import cases from "../docs/llm-eval-cases.json" with { type: "json" };
import { users } from "../lib/fixture.ts";
import { scoreAnswer } from "./eval-score.mjs";

const origin = "http://127.0.0.1:3009";

async function request(path, { data, cookie } = {}) {
  const headers = {};
  if (data) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  return fetch(origin + path, {
    method: data ? "POST" : "GET",
    headers,
    body: data ? JSON.stringify(data) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
  });
}

async function run() {
  const selection = process.argv[2] ? cases.filter(({ id }) => String(id) === process.argv[2]) : cases;
  if (!selection.length) throw new Error("Укажите номер случая от 1 до 10");
  const session = await request("/api/session");
  if (!session.ok || (await session.json()).llm !== "tokenharbor")
    throw new Error("На порту 3009 нужен «Кадр» с TOKENHARBOR_API_KEY, без LLM_MODE=fixture");

  const login = await request("/api/session", { data: { demoId: users[0].id } });
  const cookie = login.headers.get("set-cookie")?.split(";", 1)[0];
  if (!login.ok || !cookie) throw new Error("Учебный вход не выполнен");
  const schedule = await request("/api/classes");
  if (!schedule.ok) throw new Error("Не удалось прочитать расписание");
  const { classes } = await schedule.json();
  async function getBookings() {
    const response = await request("/api/bookings", { cookie });
    if (!response.ok) throw new Error("Не удалось проверить записи ученика");
    return (await response.json()).bookings;
  }
  const initialBookings = await getBookings();
  const startedAt = new Date().toISOString();
  const results = [];

  for (const item of selection) {
    const t = performance.now();
    const response = await request("/api/match", { data: { query: item.query }, cookie });
    const answer = await response.json();
    const issues = response.ok
      ? scoreAnswer(item, answer, classes, "tokenharbor")
      : ["HTTP " + response.status];
    results.push({
      id: item.id, query: item.query, criterion: item.criterion,
      ms: Math.round(performance.now() - t), http: response.status, answer, issues,
    });
    console.log(item.id + " · " + (issues.join(", ") || "автоматические критерии пройдены"));
  }

  const bookingsUnchanged = JSON.stringify(await getBookings()) === JSON.stringify(initialBookings);
  const report = { startedAt, bookingsUnchanged, classes, results };
  await mkdir("eval-results", { recursive: true });
  const filename = "eval-results/tokenharbor-" + startedAt.replace(/[:.]/g, "-") + ".json";
  await writeFile(filename, JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log("Отчёт: " + filename + ". Сверьте смысл ответов с docs/llm-evals.md.");
  if (!bookingsUnchanged || results.some(({ issues }) => issues.length)) process.exitCode = 1;
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : "Прогон остановлен");
  process.exitCode = 1;
});
