export type Tournament = {
  id: string;
  category: string;
  serialNumber: number | null;
  name: string;
  entryFee: number;
  teamSlots: number;
  registrationClosesAt: string;
  prizeMoney: number;
  bannerFile: string;
  details: string;
  rules: string;
  status: string;
};
