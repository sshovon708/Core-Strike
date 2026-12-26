import type { Metadata } from "next";
import WalletRequestPage from "@/components/wallet-request-page";

export const metadata: Metadata = {
  title: "Request a Deposit | Core Strike Esports",
};

export const instant = false;

export default function WalletDepositPage() {
  return <WalletRequestPage requestType="deposit" />;
}
