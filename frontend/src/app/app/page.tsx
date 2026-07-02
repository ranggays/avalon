import type { Metadata } from "next";
import { ProjectZeroApp } from "@/components/avalon-client";

export const metadata: Metadata = {
  title: "Avalon - Your DeFi-Native Prime Broker",
  description:
    "Borrow against your entire crypto portfolio, regardless of the venues you use",
};

export default function AppPage() {
  return <ProjectZeroApp />;
}
