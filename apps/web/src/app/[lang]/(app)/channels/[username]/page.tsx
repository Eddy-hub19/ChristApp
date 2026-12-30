import { Suspense } from "react";
import ChannelScreen from "@/components/Channels/ChannelScreen";

export default async function ChannelPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return (
    <Suspense>
      <ChannelScreen username={username} />
    </Suspense>
  );
}
