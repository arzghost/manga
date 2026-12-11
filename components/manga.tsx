"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "./ui/button";
import type { User, ClassItem, Booking, Recommendation } from "@/lib/domain";
import { users } from "@/lib/fixture";
type View = "schedule" | "detail" | "bookings" | "admin" | "login";
class RequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
async function call(path: string, method = "GET", body?: unknown) {
  const r = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok) throw new RequestError(r.status, data.error ?? "Не удалось выполнить действие");
  return data;
}
export function Manga({ view, id }: { view: View; id?: string }) {
  const [user, setUser] = useState<User | null>(null),
    [llmMode, setLlmMode] = useState("fixture");
  const [classes, setClasses] = useState<ClassItem[]>([]),
    [bookings, setBookings] = useState<Booking[]>([]),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [screen, setScreen] = useState("success"),
    [llmState, setLlmState] = useState("idle"),
    [llmError, setLlmError] = useState(""),
    [query, setQuery] = useState(""),
    [result, setResult] = useState<{
      recommendations: Recommendation[];
      message: string;
      sources: { id: string; title: string }[];
    } | null>(null);
  async function load() {
    const [s, c] = await Promise.all([
      call("/api/session"),
      call("/api/classes"),
    ]);
    setUser(s.user);
    setLlmMode(s.llm);
    setClasses(c.classes);
    if (s.user) {
      const b = await call("/api/bookings");
      setBookings(b.bookings);
    } else setBookings([]);
  }
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setScreen(p.get("state") ?? "success");
    setLlmState(p.get("llm") ?? "idle");
    load()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  async function action(fn: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
      await load();
      setNotice(message);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Не удалось выполнить действие",
      );
    } finally {
      setBusy(false);
    }
  }
  async function ask(e: FormEvent) {
    e.preventDefault();
    setLlmState("loading");
    setLlmError("");
    try {
      const r = await call("/api/match", "POST", { query });
      setResult(r);
      setLlmState("success");
    } catch (e) {
      if (e instanceof RequestError) setLlmError(e.message);
      setLlmState(e instanceof RequestError && e.status === 504 ? "timeout" : "error");
    }
  }
  const current = classes.find((c) => c.id === id);
  const card = (c: ClassItem) => (
    <article
      key={c.id}
      className="rounded-card border border-line bg-surface p-6 shadow-card"
    >
      <div className="flex flex-wrap justify-between gap-2 text-caption text-secondary">
        <span>{c.level === "beginner" ? "Для начинающих" : "Для опытных"}</span>
        <span>{c.free_seats > 0 ? `${c.free_seats} мест` : "Мест нет"}</span>
      </div>
      <h2 className="mt-5 text-title font-semibold">
        <Link href={`/classes/${c.id}`}>{c.title}</Link>
      </h2>
      <p className="mt-3 text-body text-secondary">
        {new Date(c.starts_at).toLocaleString("ru-RU", {
          timeZone: "Europe/Moscow",
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        })}{" "}
        · {c.pace === "calm" ? "Спокойный темп" : "Интенсивная практика"}
      </p>
      <Button asChild variant="outline" className="mt-6">
        <Link href={`/classes/${c.id}`}>Подробнее</Link>
      </Button>
    </article>
  );
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <Link
            href="/schedule"
            className="text-title font-bold tracking-tight"
          >
            кадр
            <span className="ml-2 text-caption font-normal text-secondary">
              студия рисования манги
            </span>
          </Link>
          <nav
            aria-label="Основная навигация"
            className="flex flex-wrap gap-4 text-caption"
          >
            <Link href="/schedule">Расписание</Link>
            <Link href="/bookings">Мои записи</Link>
            {user?.role === "admin" && <Link href="/admin">Студия</Link>}
            <Link href="/login">{user ? user.name : "Войти"}</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">
        <div className="mb-7 rounded-control border border-line bg-muted p-3 text-caption">
          Локальная демонстрация · данные в памяти процесса.{" "}
          {llmMode === "fixture"
            ? "Подбор: детерминированная заглушка, внешний LLM не вызывается."
            : "Консультант: TokenHarbor."}
        </div>
        {notice && (
          <p
            role="status"
            className="mb-5 rounded-control bg-surface p-4 text-success"
          >
            {notice}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mb-5 rounded-control bg-surface p-4 text-danger"
          >
            {error}
          </p>
        )}
        {screen === "loading" || loading ? (
          <section role="status" className="rounded-card bg-surface p-8">
            Загружаем данные…
          </section>
        ) : screen === "error" ? (
          <section role="alert" className="rounded-card bg-surface p-8">
            <h1 className="text-title">Не удалось загрузить данные</h1>
            <p className="my-4">Попробуйте ещё раз или откройте расписание.</p>
            <Button asChild>
              <Link href="/schedule">Повторить</Link>
            </Button>
          </section>
        ) : screen === "empty" ? (
          <section className="rounded-card bg-surface p-8">
            <h1 className="text-title">Пока ничего нет</h1>
            <p className="my-4">Выберите занятие в расписании.</p>
            <Button asChild>
              <Link href="/schedule">Открыть расписание</Link>
            </Button>
          </section>
        ) : (
          <>
            {view === "schedule" && (
              <>
                <h1 className="mt-3 text-display font-semibold">
                  Найдите своё занятие
                </h1>
                <p className="mt-4 max-w-2xl text-body text-secondary">
                  От первого персонажа до экшен-сцены. Выберите удобное время, а мы
                  подготовим бумагу, карандаши и задания.
                </p>
                <section
                  aria-label="Расписание занятий"
                  className="mt-8 grid gap-5 md:grid-cols-2"
                >
                  {classes.map(card)}
                </section>
                <section className="mt-10 rounded-card border border-line bg-surface p-6">
                  <h2 className="text-title font-semibold">
                    Консультант студии
                  </h2>
                  <p className="my-3 text-body text-secondary">
                    Спросите об уроках, материалах или правилах записи. Подтвердить запись можно на странице урока.
                  </p>
                  {!user ? (
                    <Button asChild variant="outline">
                      <Link href="/login">Войти для подбора</Link>
                    </Button>
                  ) : (
                    <form onSubmit={ask} className="grid gap-3">
                      <label>
                        Ваш запрос
                        <input
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          maxLength={1000}
                          placeholder="Я новичок, хочу порисовать вечером"
                        />
                      </label>
                      <div>
                        <Button disabled={llmState === "loading"}>
                          Спросить консультанта
                        </Button>
                      </div>
                    </form>
                  )}
                  {llmState === "loading" && (
                    <p role="status" className="mt-4">
                      Готовим ответ…
                    </p>
                  )}
                  {llmState === "error" && (
                    <p role="alert" className="mt-4">
                      {llmError || "Консультант недоступен."}{" "}
                      Выберите урок в расписании или повторите запрос.
                    </p>
                  )}
                  {llmState === "timeout" && (
                    <p role="alert" className="mt-4">
                      Ответ не пришёл вовремя. Попробуйте ещё раз или выберите
                      занятие сами.
                    </p>
                  )}
                  {llmState === "success" && result && (
                    <div role="status" className="mt-4">
                      <p>{result.message}</p>
                      <ul>
                        {result.recommendations.map((r) => (
                          <li key={r.id} className="mt-3">
                            <Link
                              className="font-semibold text-primary underline"
                              href={`/classes/${r.id}`}
                            >
                              {classes.find((c) => c.id === r.id)?.title}
                            </Link>
                            <p>{r.reason}</p>
                          </li>
                        ))}
                      </ul>
                      {result.sources.length > 0 && (
                        <p className="mt-3 text-caption text-secondary">
                          Источники: {result.sources.map((source) => source.title).join(", ")}
                        </p>
                      )}
                    </div>
                  )}
                </section>
              </>
            )}
            {view === "detail" &&
              (current ? (
                <>
                  <Link href="/schedule" className="text-caption text-primary">
                    ← Расписание
                  </Link>
                  <h1 className="mt-5 text-display font-semibold">
                    {current.title}
                  </h1>
                  <p className="my-5 text-body text-secondary">
                    {current.level === "beginner"
                      ? "Подойдёт для первого знакомства с рисованием манги."
                      : "Для тех, кто уже знаком с материалом."}{" "}
                    Свободных мест: {current.free_seats}.
                  </p>
                  {!user ? (
                    <Button asChild>
                      <Link href="/login">Войти, чтобы записаться</Link>
                    </Button>
                  ) : (
                    <form
                      className="grid max-w-xl gap-4 rounded-card bg-surface p-6"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        action(
                          () =>
                            call("/api/bookings", "POST", {
                              class_id: current.id,
                              note: f.get("note"),
                            }),
                          "Вы записаны. Запись появилась в разделе «Мои записи»",
                        );
                      }}
                    >
                      <label>
                        Комментарий
                        <input
                          name="note"
                          maxLength={200}
                          placeholder="Что мастеру стоит знать?"
                        />
                      </label>
                      <Button disabled={busy || current.free_seats === 0}>
                        Записаться
                      </Button>
                    </form>
                  )}
                </>
              ) : (
                <h1 className="text-title">
                  Занятие не найдено. Откройте расписание.
                </h1>
              ))}
            {view === "login" && (
              <>
                <h1 className="text-display font-semibold">
                  {user ? "Ваш профиль" : "Добро пожаловать"}
                </h1>
                {user ? (
                  <section className="mt-6 rounded-card bg-surface p-6">
                    <p className="mb-4">
                      {user.name} ·{" "}
                      {user.role === "admin" ? "администратор" : "ученик"}
                    </p>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        action(() => call("/api/session", "DELETE"), "Вы вышли")
                      }
                    >
                      Выйти
                    </Button>
                  </section>
                ) : (
                  <section className="mt-6 rounded-card bg-surface p-6">
                    <p className="mb-4">
                      Локальные учебные аккаунты — переключение для
                      демонстрации.
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {users.map((u) => (
                        <Button
                          key={u.id}
                          disabled={busy}
                          variant="outline"
                          onClick={() =>
                            action(
                              () =>
                                call("/api/session", "POST", { demoId: u.id }),
                              `Вход выполнен: ${u.name}`,
                            )
                          }
                        >
                          {u.name}
                        </Button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
            {(view === "bookings" || view === "admin") && (
              <>
                <h1 className="text-display font-semibold">
                  {view === "admin" ? "Студия" : "Мои записи"}
                </h1>
                {!user ? (
                  <p className="mt-5">
                    <Link href="/login" className="text-primary underline">
                      Войдите, чтобы увидеть записи
                    </Link>
                  </p>
                ) : view === "admin" && user.role !== "admin" ? (
                  <p role="alert" className="mt-5">
                    Раздел доступен администратору.
                  </p>
                ) : (
                  <>
                    {view === "admin" && (
                      <section className="mt-6 grid gap-4 rounded-card bg-surface p-6">
                        <h2 className="text-title">Названия занятий</h2>
                        {classes.map((c) => (
                          <form
                            key={c.id}
                            className="flex flex-wrap gap-3"
                            onSubmit={(e) => {
                              e.preventDefault();
                              const f = new FormData(e.currentTarget);
                              action(
                                () =>
                                  call("/api/classes", "PATCH", {
                                    id: c.id,
                                    title: f.get("title"),
                                  }),
                                "Название сохранено",
                              );
                            }}
                          >
                            <label className="grow">
                              Название
                              <input
                                name="title"
                                defaultValue={c.title}
                                minLength={3}
                                maxLength={100}
                              />
                            </label>
                            <Button variant="outline" disabled={busy}>
                              Сохранить название
                            </Button>
                          </form>
                        ))}
                      </section>
                    )}
                    {bookings.length === 0 ? (
                      <section className="mt-6 rounded-card bg-surface p-6">
                        <p className="mb-4">Записей пока нет.</p>
                        <Button asChild variant="outline">
                          <Link href="/schedule">Выбрать занятие</Link>
                        </Button>
                      </section>
                    ) : (
                      <section className="mt-6 grid gap-5">
                        {bookings.map((b) => (
                          <article
                            key={b.id}
                            className="rounded-card border border-line bg-surface p-6"
                          >
                            <h2 className="text-title font-semibold">
                              {classes.find((c) => c.id === b.class_id)?.title}
                            </h2>
                            {view === "admin" ? (
                              <p className="mt-3 text-body text-secondary">
                                Владелец:{" "}
                                {users.find((u) => u.id === b.user_id)?.name}
                                . Комментарий: {b.note || "нет"}
                              </p>
                            ) : (
                              <form
                                className="mt-4 grid gap-3"
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const f = new FormData(e.currentTarget);
                                  action(
                                    () =>
                                      call(`/api/bookings/${b.id}`, "PATCH", {
                                        class_id: f.get("class_id"),
                                        note: f.get("note"),
                                      }),
                                    "Запись обновлена",
                                  );
                                }}
                              >
                                <label>
                                  Перенести на занятие
                                  <select
                                    name="class_id"
                                    defaultValue={b.class_id}
                                  >
                                    {classes.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.title}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label>
                                  Комментарий
                                  <input
                                    name="note"
                                    maxLength={200}
                                    defaultValue={b.note}
                                  />
                                </label>
                                <div className="flex flex-wrap gap-3">
                                  <Button disabled={busy}>Сохранить</Button>
                                  <Button
                                    type="button"
                                    disabled={busy}
                                    variant="outline"
                                    onClick={() =>
                                      action(
                                        () =>
                                          call(
                                            `/api/bookings/${b.id}`,
                                            "DELETE",
                                          ),
                                        "Запись отменена",
                                      )
                                    }
                                  >
                                    Отменить запись
                                  </Button>
                                </div>
                              </form>
                            )}
                          </article>
                        ))}
                      </section>
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>
      <footer className="mx-auto max-w-6xl px-5 py-8 text-caption text-secondary">
        Кадр · учебный пример курса «Техническая грамотность» · синтетические
        данные
      </footer>
    </div>
  );
}
