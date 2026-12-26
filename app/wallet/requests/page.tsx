import type { Metadata } from "next";
import WalletHistoryPage from "@/components/wallet-history-page";

export const metadata: Metadata = {
  title: "Wallet Requests | Core Strike Esports",
};

export const instant = false;

export default function WalletRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return <WalletHistoryPage historyType="requests" searchParams={searchParams} />;
}
