import type { Metadata } from "next";
import WalletHistoryPage from "@/components/wallet-history-page";

export const metadata: Metadata = {
  title: "Wallet Activity | Core Strike Esports",
};

export const instant = false;

export default function WalletActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return <WalletHistoryPage historyType="activity" searchParams={searchParams} />;
}
