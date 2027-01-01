// Remembers if the user hid the part of the guest page that adds guests.

const KEY = "guests.addHidden";

export function readHidden(): boolean {
  try {
    return localStorage.getItem(KEY) === "true";
  } catch {
    return false;
  }
}

export function saveHidden(hidden: boolean): void {
  try {
    localStorage.setItem(KEY, String(hidden));
  } catch {
    // The page works without the storage.
  }
}
