"use client";

import { useSyncExternalStore } from "react";
import { ledgerStore, withCredit, type Credit, type Ledger } from "./ledger";

const NO_LEDGER: Ledger = [];
const getServerLedger = () => NO_LEDGER;

/** The ledger of rated puzzles, kept in step with storage. */
export function useLedger() {
  const ledger = useSyncExternalStore(ledgerStore.subscribe, ledgerStore.get, getServerLedger);
  return {
    ledger,
    /** Reads the stored ledger anew, so two credits in a row cannot overwrite each other. */
    credit: (entry: Credit) => ledgerStore.set(withCredit(ledgerStore.get(), entry)),
    reset: () => ledgerStore.set(NO_LEDGER),
  };
}
