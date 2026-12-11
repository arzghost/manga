import { test, expect } from "vitest";
import { noteValue, checkAnswer } from "@/lib/domain";
import { retrieve } from "@/lib/retrieval";
import { classes } from "@/lib/fixture";
test("серверная валидация комментария не зависит от формы", () => {
  expect(() => noteValue("x".repeat(201))).toThrow();
  expect(noteValue("  Ок ")).toBe("Ок");
});
test("модель не может вернуть чужой или повторный id", () => {
  expect(() =>
    checkAnswer(
      { recommendations: [{ id: "unknown", reason: "x" }], message: "" },
      new Set(["allowed"]),
    ),
  ).toThrow();
  expect(() =>
    checkAnswer(
      {
        recommendations: [
          { id: "allowed", reason: "x" },
          { id: "allowed", reason: "x" },
        ],
        message: "",
      },
      new Set(["allowed"]),
    ),
  ).toThrow();
});
test("поиск отбирает уроки по времени и уровню и справку по теме", () => {
  const context = retrieve("Подбери вечерний урок для новичка. Нужна ли бумага?", classes);
  expect(context.lessons.map(({ id }) => id)).toEqual([classes[1].id]);
  expect(context.articles.map(({ id }) => id)).toEqual(["faq-materials"]);
  expect(retrieve("Посоветуй ресторан", classes)).toEqual({ lessons: [], articles: [] });
});
