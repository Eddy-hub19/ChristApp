import { Suspense } from "react";
import type { Metadata } from "next";
import ChannelScreen from "@/components/Channels/ChannelScreen";
import { shareMetadata } from "@/lib/share/metadata";

type Props = {
  params: Promise<{ lang: string; username: string }>;
  searchParams: Promise<{ post?: string | string[]; invite?: string | string[] }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { lang, username } = await params;
  const { post, invite } = await searchParams;
  // параметры сохраняем: по og:url получатель должен попасть на ту же публикацию или приглашение
  const query = typeof invite === "string" ? `?invite=${encodeURIComponent(invite)}` : typeof post === "string" ? `?post=${encodeURIComponent(post)}` : "";
  return shareMetadata(lang, { kind: "channel", key: username.toLowerCase() }, `/channels/${username}${query}`);
}

export default async function ChannelPage({ params }: Props) {
  const { username } = await params;
  return (
    <Suspense>
      <ChannelScreen username={username} />
    </Suspense>
  );
}
