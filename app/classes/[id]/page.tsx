import { Manga } from "@/components/manga";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <Manga view="detail" id={(await params).id} />;
}
