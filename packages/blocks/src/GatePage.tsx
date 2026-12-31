import { useId, type ReactNode } from "react";
import { gatePage, type SiteDocument } from "./document";
import styles from "./GatePage.module.css";
import { parseBlock, renderBlock } from "./registry";
import site from "./SitePage.module.css";
import { readTheme, themeStyle } from "./theme";

// The page that a visitor without the password sees, without `<html>` or `<head>`.
// WARNING: Show only the names and the blocks of the gate page. All other content is private.
export function GatePage({
  name,
  document,
  action,
  pageSlug,
  failed,
  editing,
}: {
  name: string;
  document: SiteDocument;
  action: string; // the URL that gets the form
  pageSlug: string; // the page that the visitor asked for; "" for Home
  failed?: boolean; // true after a wrong password
  editing?: { blocks: ReactNode }; // the builder puts these in place of the blocks
}) {
  const blocks = (gatePage(document)?.blocks ?? []).flatMap((block) => parseBlock(block) ?? []);
  const errorId = useId();
  return (
    <div className={site.site} style={themeStyle(readTheme(document))}>
      <main>
        {/* The page does not show the names. A screen reader gets them as the heading. */}
        <h1 className={site.hidden}>{name}</h1>
        {editing ? editing.blocks : blocks.map(renderBlock)}
        <form method="post" action={action} className={styles.form}>
          {failed && (
            <p id={errorId} role="alert" className={styles.error}>
              That password is not correct. Try again.
            </p>
          )}
          {/*
           * The password is a shared handshake, and a guest types it on a phone. So the text
           * stays visible, and the phone does not complete, correct or capitalize it.
           */}
          <label className={styles.label}>
            Password
            <input
              type="text"
              name="password"
              required
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus={failed}
              aria-invalid={failed || undefined}
              aria-describedby={failed ? errorId : undefined}
              className={styles.input}
            />
          </label>
          <input type="hidden" name="page" value={pageSlug} />
          <button type="submit" className={styles.button}>
            Open the website
          </button>
        </form>
      </main>
    </div>
  );
}
