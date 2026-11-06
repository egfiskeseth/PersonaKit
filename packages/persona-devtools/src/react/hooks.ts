import { useEffect, useSyncExternalStore } from "react";
import type { PersonaSnapshot } from "../runtime";
import * as runtime from "../runtime";
import type { ParamValue, PersonaSummary } from "../types";

/**
 * The active persona, re-rendering when the widget switches. Type the params with your
 * template's: `usePersona<{ customer: string }>()`.
 */
export function usePersona<P extends Record<string, ParamValue> = Record<string, ParamValue>>(): Omit<PersonaSnapshot, "persona"> & {
  persona: (Omit<PersonaSummary, "params"> & { params: P }) | null;
} {
  useEffect(() => {
    runtime.start();
    return runtime.addReader();
  }, []);
  return useSyncExternalStore(runtime.subscribe, runtime.getSnapshot, runtime.getSnapshot) as ReturnType<typeof usePersona<P>>;
}
