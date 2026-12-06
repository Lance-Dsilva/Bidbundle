import { Workspace } from "@/components/chatty/Workspace";
const starts: Record<string, string> = {
  group: "How does the group request work?",
  bids: "Compare the pool bids.",
  cost: "What does an earlier start cost?",
};
export default async function Chat({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  return (
    <Workspace
      agent={false}
      initial={topic && Object.hasOwn(starts, topic) ? starts[topic] : ""}
    />
  );
}
