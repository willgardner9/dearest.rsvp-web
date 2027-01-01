type KeyPress = {
  key: string;
  target: unknown;
  nativeEvent: { isComposing: boolean };
};

/**
 * Tells if a key press in a row edit cancels the edit. Mantine marks an input with
 * `data-expanded` while its list is open. Escape then closes only the list.
 */
export function escapeCancels({ key, target, nativeEvent }: KeyPress): boolean {
  const element = target as Element;
  return key === "Escape" && !nativeEvent.isComposing && !element.hasAttribute("data-expanded");
}
