import { CloseButton, Combobox, Pill, PillsInput, useCombobox } from "@mantine/core";
import { ONE_LINE_TAGS, TagBadges } from "../guests/cells";

type Props = {
  query: string;
  onQuery: (query: string) => void;
  /** The selected tag, or `null`. */
  tag: string | null;
  onTag: (tag: string | null) => void;
  tags: string[];
};

/** One box for a search by name and for one tag. The selected tag shows in the box. */
export function TagSearch({ query, onQuery, tag, onTag, tags }: Props) {
  const combobox = useCombobox({
    onDropdownClose: () => combobox.resetSelectedOption(),
  });
  // The tags that the typed text can mean.
  const optionsFor = (text: string) => {
    const part = text.trim().replace(/^#/, "").toLowerCase();
    return tags.filter((name) => name !== tag && name.toLowerCase().includes(part));
  };
  const options = optionsFor(query);

  // An open list without options would take the first `Escape` and show nothing.
  const openFor = (count: number) =>
    count > 0 ? combobox.openDropdown() : combobox.closeDropdown();

  return (
    <Combobox
      store={combobox}
      zIndex={300}
      onOptionSubmit={(name) => {
        onTag(name);
        onQuery("");
        combobox.closeDropdown();
      }}
    >
      <Combobox.DropdownTarget>
        <PillsInput
          onClick={() => openFor(options.length)}
          rightSectionPointerEvents="all"
          rightSection={
            query !== "" && <CloseButton aria-label="Clear search" onClick={() => onQuery("")} />
          }
        >
          <Pill.Group>
            {tag !== null && (
              <Pill
                withRemoveButton
                onRemove={() => onTag(null)}
                removeButtonProps={{ "aria-label": `Remove tag ${tag}`, "aria-hidden": false }}
                styles={{ root: ONE_LINE_TAGS.pill }}
              >
                {tag}
              </Pill>
            )}
            <Combobox.EventsTarget>
              <PillsInput.Field
                aria-label="Search"
                placeholder={
                  tag === null && tags.length > 0 ? "Search names, or pick a tag" : "Search names"
                }
                value={query}
                onChange={(input) => {
                  const text = input.currentTarget.value;
                  onQuery(text);
                  openFor(optionsFor(text).length);
                }}
                onFocus={() => openFor(options.length)}
                onBlur={() => combobox.closeDropdown()}
                onKeyDown={(key) => {
                  if (key.key === "Backspace" && query === "" && tag !== null) onTag(null);
                }}
              />
            </Combobox.EventsTarget>
          </Pill.Group>
        </PillsInput>
      </Combobox.DropdownTarget>
      <Combobox.Dropdown>
        <Combobox.Options>
          {options.map((name) => (
            <Combobox.Option key={name} value={name}>
              <TagBadges tags={[name]} />
            </Combobox.Option>
          ))}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}
