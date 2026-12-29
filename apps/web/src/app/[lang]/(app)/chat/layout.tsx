import { sectionMetadata } from "@/lib/share/metadata";
import ChatShell from "./ChatShell";

export const generateMetadata = sectionMetadata("chat", "/chat");

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <ChatShell>{children}</ChatShell>;
}
