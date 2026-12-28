import type { Metadata } from "next";
import { ListenClient } from "@/components/ListenClient";

export const metadata: Metadata = {
  title: "Live Radio & Podcasts",
  description: "Listen to native live radio stations and podcasts in your target language.",
};

export default function ListenPage() {
  return <ListenClient />;
}
