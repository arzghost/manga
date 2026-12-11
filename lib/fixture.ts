import type { ClassItem, User } from "./domain";
export const users: User[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Ученик А",
    role: "student",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Ученик Б",
    role: "student",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Администратор",
    role: "admin",
  },
];
export const classes: ClassItem[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    title: "Первый персонаж",
    period: "morning",
    level: "beginner",
    pace: "calm",
    starts_at: "2026-12-19T08:00:00Z",
    capacity: 8,
    free_seats: 8,
  },
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
    title: "Манга после работы",
    period: "evening",
    level: "beginner",
    pace: "calm",
    starts_at: "2026-12-19T16:00:00Z",
    capacity: 8,
    free_seats: 8,
  },
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
    title: "Динамика экшен-сцены",
    period: "evening",
    level: "advanced",
    pace: "intensive",
    starts_at: "2026-12-20T16:00:00Z",
    capacity: 8,
    free_seats: 8,
  },
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
    title: "Комикс выходного дня",
    period: "morning",
    level: "beginner",
    pace: "calm",
    starts_at: "2026-12-20T08:00:00Z",
    capacity: 0,
    free_seats: 0,
  },
];
