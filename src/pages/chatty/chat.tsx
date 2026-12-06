import { useRouter } from "next/router";
import { Workspace } from "@/components/chatty/Workspace";
const starts: Record<string, string> = {
  group: "How does the group request work?",
  bids: "Compare the pool bids.",
  cost: "What does an earlier start cost?",
};
export default function Chat() {
  const { query } = useRouter();
  const topic =
    typeof query.topic === "string" && Object.hasOwn(starts, query.topic)
      ? query.topic
      : "";
  return <Workspace key={topic} agent={false} initial={starts[topic] ?? ""} />;
}
