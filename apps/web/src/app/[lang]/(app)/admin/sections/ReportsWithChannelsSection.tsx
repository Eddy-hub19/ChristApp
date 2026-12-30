import ChannelReportsSection from "./ChannelReportsSection";
import ReportsSection from "./ReportsSection";

/** Жалобы на сообщения и на каналы - на одном экране. */
export default function ReportsWithChannelsSection() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <ReportsSection />
      <ChannelReportsSection />
    </div>
  );
}
