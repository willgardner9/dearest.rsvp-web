// A page name has one line.
export function pageTitleText(value: string): string {
  return value.replace(/[\r\n]+/g, " ");
}
