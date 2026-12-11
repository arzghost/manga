import { test, expect } from "@playwright/test";
import { users, classes } from "../../lib/fixture";
test("CRUD, изоляция владельцев, администратор и серверная проверка", async ({
  page,
  request,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Ученик А", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Вход выполнен");
  await page.goto(`/classes/${classes[0].id}`);
  await page.getByLabel("Комментарий").fill("Мой первый персонаж");
  await page.getByRole("button", { name: "Записаться", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Вы записаны");
  await page.goto("/bookings");
  await expect(
    page.getByRole("heading", { name: "Первый персонаж", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Комментарий").fill("Новое примечание");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("обновлена");
  const a = await page.request.get("/api/bookings");
  const booking = (await a.json()).bookings[0];
  const b = await request.post("/api/session", {
    data: { demoId: users[1].id },
  });
  expect(b.ok()).toBeTruthy();
  expect(
    (await (await request.get("/api/bookings")).json()).bookings,
  ).toHaveLength(0);
  expect(
    (
      await request.patch(`/api/bookings/${booking.id}`, {
        data: { class_id: classes[0].id, note: "чужое" },
      })
    ).status(),
  ).toBe(404);
  await request.post("/api/session", { data: { demoId: users[2].id } });
  expect(
    (await (await request.get("/api/bookings")).json()).bookings[0].note,
  ).toBe("Новое примечание");
  expect(
    (
      await page.request.post("/api/bookings", {
        data: { class_id: classes[3].id, note: "" },
      })
    ).status(),
  ).toBe(409);
  await page.getByRole("button", { name: "Отменить запись" }).click();
  await expect(page.getByText("Записей пока нет.")).toBeVisible();
});
test("показ состояний и fixture-подбор с сервера", async ({ page }) => {
  await page.goto("/schedule?llm=timeout");
  await expect(
    page.getByRole("alert").filter({ hasText: "не пришёл вовремя" }),
  ).toBeVisible();
  await page.goto("/schedule?state=empty");
  await expect(
    page.getByRole("heading", { name: "Пока ничего нет" }),
  ).toBeVisible();
  await page.goto("/login");
  await page.getByRole("button", { name: "Ученик А", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Вход выполнен");
  const r = await page.request.post("/api/match", {
    data: { query: "Я новичок, хочу вечером" },
  });
  expect(r.status()).toBe(200);
  const data = await r.json();
  expect(data.mode).toBe("fixture");
  expect(data.recommendations[0].id).toBe(classes[1].id);
  await page.goto("/schedule");
  await page.getByLabel("Ваш запрос").fill("Я новичок, хочу вечером");
  await page.getByRole("button", { name: "Спросить консультанта" }).click();
  await expect(page.getByRole("status").getByRole("link", { name: classes[1].title })).toBeVisible();
  await page.getByLabel("Ваш запрос").fill("Какие материалы дают на уроке?");
  await page.getByRole("button", { name: "Спросить консультанта" }).click();
  await expect(page.getByRole("status")).toContainText("Студия выдаёт бумагу");
  await expect(page.getByRole("status")).toContainText("Источники: Материалы для урока");
  expect((await (await page.request.get("/api/bookings")).json()).bookings).toEqual([]);
  expect(
    (
      await page.request.post("/api/match", {
        data: { query: "x".repeat(1001) },
      })
    ).status(),
  ).toBe(400);
});

test("расписание не имеет горизонтальной прокрутки на трёх ширинах", async ({
  page,
}) => {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/schedule");
    await expect(
      page.getByRole("heading", { name: "Найдите своё занятие" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
    await page.screenshot({
      path: `test-results/schedule-${width}.png`,
      fullPage: true,
    });
  }
});

test("чужой Origin и анонимный доступ отклоняются", async ({ request }) => {
  expect(
    (
      await request.post("/api/session", {
        headers: { Origin: "https://other.example" },
        data: { demoId: users[0].id },
      })
    ).status(),
  ).toBe(403);
  expect((await request.get("/api/bookings")).status()).toBe(401);
});
