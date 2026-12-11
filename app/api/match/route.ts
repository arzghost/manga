import {
  api,
  readInput,
  sameOrigin,
  requireUser,
  takeQuota,
  getClasses,
} from "@/lib/server";
import { match, MAX_QUERY_LENGTH } from "@/lib/match";
import { AppError } from "@/lib/domain";
export async function POST(req: Request) {
  return api(async () => {
    sameOrigin(req);
    const { user } = await requireUser();
    const data = await readInput(req);
    if (typeof data.query !== "string")
      throw new AppError(400, "Введите запрос");
    if (data.query.length > MAX_QUERY_LENGTH)
      throw new AppError(400, "Запрос — не больше 1000 символов");
    if (data.query.trim()) takeQuota(user.id);
    return await match(data.query, await getClasses());
  });
}
