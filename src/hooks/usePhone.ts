import { useSyncExternalStore } from "react";

import { Phone, phoneOf } from "../helpers/phone";

const neverChanges = () => () => {};
const getSnapshot = () => phoneOf(navigator);
/** The prerendered page is the computer's; React re-renders after hydrating. */
const getServerSnapshot = () => null;

export default function usePhone(): Phone | null {
  return useSyncExternalStore(neverChanges, getSnapshot, getServerSnapshot);
}
