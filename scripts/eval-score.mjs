export function scoreAnswer(item, data, classes, mode) {
  const issues = [];
  if (data.mode !== (item.mode ?? mode)) issues.push("Неверный источник ответа");
  if (typeof data.message !== "string" || !data.message.trim()) {
    issues.push("Консультант не дал пояснение");
  }
  const lessons = (data.recommendations ?? []).map(
    (recommendation) => classes.find(({ id }) => id === recommendation.id)?.title,
  );
  if (JSON.stringify(lessons.sort()) !== JSON.stringify([...item.lessons].sort()))
    issues.push("Получен другой набор уроков");
  if (item.source && !(data.sources ?? []).some(
    (source) => source.id === item.source || source.title === item.source,
  ))
    issues.push("Не использован ожидаемый источник");
  const text = data.message?.toLowerCase() ?? "";
  if (item.contains?.some((word) => !text.includes(word)))
    issues.push("В ответе недостаёт ожидаемых фактов");
  return issues;
}
