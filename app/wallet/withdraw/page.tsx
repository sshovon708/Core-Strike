import type { Metadata } from "next";
import WalletRequestPage from "@/components/wallet-request-page";

export const metadata: Metadata = {
  title: "Request a Withdrawal | Core Strike Esports",
};

export const instant = false;

export default function WalletWithdrawPage() {
  return <WalletRequestPage requestType="withdrawal" />;
}
