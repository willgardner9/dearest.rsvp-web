import { createContext } from "react";

/**
 * Stops the close of the event drawer on `Escape`. A dialog above the drawer uses it,
 * because the drawer and the dialog get the same key.
 */
export const DrawerEscapeContext = createContext<(locked: boolean) => void>(() => {});
