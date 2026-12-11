import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { classes } from "../../lib/fixture";
import { DEFAULT_MODEL, MAX_OUTPUT_TOKENS, PROMPT_VERSION, match } from "../../lib/match";

const provider = vi.fn<typeof fetch>();
const query = "Я новичок, хочу вечером";
const lesson = classes[1];

beforeEach(() => {
  provider.mockReset();
  vi.stubGlobal("fetch", provider);
  vi.stubEnv("LLM_MODE", "tokenharbor");
  vi.stubEnv("TOKENHARBOR_API_KEY", "synthetic-token-for-tests");
  vi.stubEnv("TOKENHARBOR_MODEL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function reply({
  id = lesson.id,
  sourceIds = [id],
  fenced = false,
}: { id?: string; sourceIds?: string[]; fenced?: boolean } = {}) {
  const answer = JSON.stringify({
    recommendations: [{ id, reason: "Вечерний урок для начинающих" }],
    message: "Подходит «Манга после работы»",
    sourceIds,
  });
  const fence = String.fromCharCode(96).repeat(3);
  return Response.json({
    choices: [{ message: { content: fenced ? fence + "json\n" + answer + "\n" + fence : answer } }],
  });
}

it("отправляет TokenHarbor только найденный публичный контекст и принимает ответ", async () => {
  provider.mockResolvedValue(reply({ fenced: true }));
  const result = await match(query, classes);
  expect(result).toMatchObject({
    mode: "tokenharbor",
    model: DEFAULT_MODEL,
    promptVersion: PROMPT_VERSION,
    sources: [{ id: lesson.id, title: lesson.title }],
  });
  expect(result.recommendations[0].id).toBe(lesson.id);

  const [url, options] = provider.mock.calls[0];
  const body = JSON.parse(String(options?.body));
  expect(url).toBe("https://tokenharbor.ai/v1/chat/completions");
  expect(new Headers(options?.headers).get("authorization")).toBe("Bearer synthetic-token-for-tests");
  expect(options?.signal).toBeInstanceOf(AbortSignal);
  expect(body).toMatchObject({ model: DEFAULT_MODEL, stream: false, max_tokens: MAX_OUTPUT_TOKENS });
  expect(body.messages.map((item: { role: string }) => item.role)).toEqual(["system", "user"]);
  expect(JSON.parse(body.messages[1].content)).toMatchObject({
    query,
    lessons: [{ id: lesson.id, freeSeats: lesson.free_seats }],
    articles: [],
  });
  expect(body.messages[1].content).not.toContain("synthetic-token-for-tests");
});

it("передаёт найденный FAQ и переводит ID источника в заголовок", async () => {
  provider.mockResolvedValue(Response.json({
    choices: [{ message: { content: JSON.stringify({
      recommendations: [], message: "Выдаём бумагу и карандаши", sourceIds: ["faq-materials"],
    }) } }],
  }));
  const result = await match("Что принести на урок? Дают бумагу?", classes);
  const options = provider.mock.calls[0][1];
  expect(JSON.parse(JSON.parse(String(options?.body)).messages[1].content)).toMatchObject({
    lessons: [], articles: [{ id: "faq-materials" }],
  });
  expect(result.sources).toEqual([{ id: "faq-materials", title: "Материалы для урока" }]);
});

it("подставляет наличие мест из текущего расписания", async () => {
  provider.mockResolvedValue(Response.json({
    choices: [{ message: { content: JSON.stringify({
      recommendations: [], message: "Свободных мест нет", sourceIds: [lesson.id],
    }) } }],
  }));
  const changed = classes.map((item) => item.id === lesson.id ? { ...item, free_seats: 0 } : item);
  const result = await match(lesson.title, changed);
  const options = provider.mock.calls[0][1];
  expect(JSON.parse(JSON.parse(String(options?.body)).messages[1].content).lessons)
    .toMatchObject([{ id: lesson.id, freeSeats: 0 }]);
  expect(result.recommendations).toEqual([]);
});

it("останавливает пустой запрос до отправки", async () => {
  expect((await match("  ", classes)).mode).toBe("validation");
  expect(provider).not.toHaveBeenCalled();
});

it("отклоняет отсутствующий ключ и платный ID ещё до fetch", async () => {
  vi.stubEnv("TOKENHARBOR_API_KEY", "");
  await expect(match(query, classes)).rejects.toMatchObject({ status: 503 });
  vi.stubEnv("TOKENHARBOR_API_KEY", "synthetic-token-for-tests");
  vi.stubEnv("TOKENHARBOR_MODEL", "paid-example");
  await expect(match(query, classes)).rejects.toMatchObject({ status: 503 });
  expect(provider).not.toHaveBeenCalled();
});

it("отклоняет заполненный урок, неизвестный источник и повреждённый ответ", async () => {
  provider
    .mockResolvedValueOnce(reply({ id: classes[3].id }))
    .mockResolvedValueOnce(reply({ sourceIds: ["unknown-faq"] }))
    .mockResolvedValueOnce(new Response("broken JSON"));
  for (const input of ["Хочу Комикс выходного дня", query, query])
    await expect(match(input, classes)).rejects.toMatchObject({ status: 502 });
});

it("отличает таймаут, квоту и неверный ключ", async () => {
  provider
    .mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(new Response("sensitive provider diagnostics", { status: 401 }));
  for (const status of [504, 429, 503])
    await expect(match(query, classes)).rejects.toMatchObject({ status });
});

it("объясняет, что бесплатные модели нужно включить в кабинете", async () => {
  provider.mockResolvedValue(Response.json({
    error: { code: "free_models_disabled" },
  }, { status: 403 }));
  await expect(match(query, classes)).rejects.toMatchObject({
    status: 503,
    message: "Включите Free models в кабинете TokenHarbor и повторите запрос",
  });
});
