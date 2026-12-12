import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { writeWalletRubies } from "./useWallet";

describe("writeWalletRubies", () => {
  it("keeps emeralds and replaces rubies", () => {
    const qc = new QueryClient();
    qc.setQueryData(queryKeys.wallet.me(), { rubies: 5, emeralds: 3, giftedToday: true, giftedTo: [] });
    writeWalletRubies(qc, 12);
    expect(qc.getQueryData(queryKeys.wallet.me())).toEqual({ rubies: 12, emeralds: 3, giftedToday: true, giftedTo: [] });
  });
  it("creates the entry and clamps bad values", () => {
    const qc = new QueryClient();
    writeWalletRubies(qc, -4.7);
    expect(qc.getQueryData(queryKeys.wallet.me())).toEqual({ rubies: 0, emeralds: 0, giftedToday: false, giftedTo: [] });
    writeWalletRubies(qc, 9.9);
    expect(qc.getQueryData(queryKeys.wallet.me())).toEqual({ rubies: 9, emeralds: 0, giftedToday: false, giftedTo: [] });
  });
});
