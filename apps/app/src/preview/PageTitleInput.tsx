import { useRef, useState } from "react";
import classes from "./edit.module.css";
import { pageTitleText } from "./title";

// The page name on the page. It keeps its own text, because an empty name stays in the
// field and not in the draft. The `key` of the page makes a new field for each page.
export function PageTitleInput({
  title,
  onChange,
}: {
  title: string;
  onChange: (title: string) => void;
}) {
  const [name, setName] = useState(title);
  // The name when the field got the focus.
  const first = useRef(title);
  // True after the window lost the focus. The field then keeps the focus, and it gets a
  // new focus event when the couple comes back.
  const windowLeft = useRef(false);

  return (
    <span className={classes.title}>
      {/* A hidden copy of the text gives the field its height. */}
      <span aria-hidden="true" className={classes.titleCopy}>
        {name}{" "}
      </span>
      <textarea
        rows={1}
        maxLength={60}
        aria-label="Page title"
        className={classes.titleInput}
        value={name}
        onChange={(event) => {
          const value = pageTitleText(event.currentTarget.value);
          setName(value);
          if (value.trim()) onChange(value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
        onFocus={() => {
          if (!windowLeft.current) first.current = title;
        }}
        onBlur={(event) => {
          windowLeft.current = document.activeElement === event.currentTarget;
          if (windowLeft.current || name.trim()) return;
          setName(first.current);
          onChange(first.current);
        }}
      />
    </span>
  );
}
