import type { Metadata } from "next";
import CalendarApp from "@/components/CalendarApp";

export const metadata: Metadata = { title: "Calendar · Concierge Console · HOP" };

export default function CalendarPage() {
  return <CalendarApp />;
}
