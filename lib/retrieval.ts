import type { ClassItem } from "./domain";

const faq = [
  {
    id: "faq-materials",
    title: "Материалы для урока",
    text: "Студия выдаёт бумагу, карандаши, ластик и задания. Приносить свои материалы необязательно.",
    matches: /материал|принест|брать.*с собой|карандаш|бумаг|ластик|планшет/,
  },
  {
    id: "faq-booking",
    title: "Правила записи",
    text: "Запись подтверждает ученик на странице урока. Перенос и отмена доступны в разделе «Мои записи». Консультант ничего не бронирует.",
    matches: /отмен|перенес|перенос|запис|брони/,
  },
  {
    id: "faq-levels",
    title: "Уровни подготовки",
    text: "Начальный уровень подходит без опыта. Интенсивный урок рассчитан на тех, кто уже рисует персонажей.",
    matches: /без опыта|какой уровень|уровн|подготовк/,
  },
];

export function retrieve(query: string, classes: ClassItem[]) {
  const q = query.toLowerCase().replaceAll("ё", "е");
  const named = classes.filter((item) =>
    q.includes(item.title.toLowerCase().replaceAll("ё", "е")),
  );
  const morning = /утр/.test(q);
  const evening = /вечер|после работы/.test(q);
  const beginner = /нович|начина|без опыта|опыта нет|впервые/.test(q);
  const advanced = !beginner && /есть опыт|для опыт|продвинут|экшен|сложн/.test(q);
  const pace = /спокой/.test(q) ? "calm" : /интенсив/.test(q) ? "intensive" : null;
  const relevant = morning || evening || beginner || advanced || pace ||
    /манг|урок|занят|рисов|обучен|расписан/.test(q);
  const articles = faq.filter((article) => article.matches.test(q))
    .slice(0, 2)
    .map(({ id, title, text }) => ({ id, title, text }));
  const asksForLesson = morning || evening || /подбер|подбор|посоветуй|какой урок|покажи/.test(q);

  const selected = named.length
    ? named
    : relevant && (!articles.length || asksForLesson) && !/ночн|ночью/.test(q)
      ? classes.filter((item) =>
          item.free_seats > 0 &&
          (morning === evening || item.period === (morning ? "morning" : "evening")) &&
          (!beginner || item.level === "beginner") &&
          (!advanced || item.level === "advanced") &&
          (!pace || item.pace === pace),
        )
      : [];
  const lessons = selected.slice(0, 3).map((item) => ({
    id: item.id,
    title: item.title,
    period: item.period,
    level: item.level,
    pace: item.pace,
    startsAt: new Intl.DateTimeFormat("ru-RU", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Europe/Moscow",
    }).format(new Date(item.starts_at)),
    timezone: "Europe/Moscow",
    freeSeats: item.free_seats,
  }));
  return { lessons, articles };
}
