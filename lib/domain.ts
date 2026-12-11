export type Role = "student" | "admin";
export type User = { id: string; name: string; role: Role };
export type ClassItem = {
  id: string;
  title: string;
  period: "morning" | "evening";
  level: "beginner" | "advanced";
  pace: "calm" | "intensive";
  starts_at: string;
  capacity: number;
  free_seats: number;
};
export type Booking = {
  id: string;
  user_id: string;
  class_id: string;
  note: string;
  created_at: string;
};
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function noteValue(value: unknown) {
  if (typeof value !== "string" || value.trim().length > 200)
    throw new AppError(
      400,
      "Комментарий должен содержать не больше 200 символов",
    );
  return value.trim();
}
export type Recommendation = { id: string; reason: string };
export function checkAnswer(
  value: unknown,
  allowed: Set<string>,
): { recommendations: Recommendation[]; message: string } {
  if (!value || typeof value !== "object")
    throw new AppError(502, "Ответ модели не прошёл проверку");
  const v = value as Record<string, unknown>;
  if (
    typeof v.message !== "string" ||
    v.message.length > 500 ||
    !Array.isArray(v.recommendations) ||
    v.recommendations.length > 2
  )
    throw new AppError(502, "Ответ модели не прошёл проверку");
  const ids = new Set<string>();
  const recommendations = v.recommendations.map((r: unknown) => {
    const a = r as Recommendation;
    if (
      !a ||
      typeof a.id !== "string" ||
      !allowed.has(a.id) ||
      ids.has(a.id) ||
      typeof a.reason !== "string" ||
      !a.reason.trim() ||
      a.reason.length > 300
    )
      throw new AppError(502, "Ответ модели содержит недопустимое занятие");
    ids.add(a.id);
    return { id: a.id, reason: a.reason };
  });
  return { recommendations, message: v.message };
}
