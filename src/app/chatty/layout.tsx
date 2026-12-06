import type { Metadata } from "next";
import "@/components/chatty/chatty.css";
export const metadata: Metadata = {
  title: "Neighborhood Guide · Bundleen",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="chatty">{children}</div>;
}
