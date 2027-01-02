import { useId, type ReactNode } from "react";
import styles from "./RsvpPart.module.css";
import {
  attendField,
  eventLine,
  nameField,
  namesText,
  shownNameField,
  type RsvpActions,
  type RsvpEvent,
  type RsvpPerson,
  type RsvpView,
} from "./rsvpText";

const NOTICES = {
  saved: "Thank you. We saved your reply.",
  changed: "The invitation changed. Check your reply and send it again.",
  failed: "We could not save your reply. Try again.",
  empty: "Choose Coming or Not coming, then send your reply.",
};

type FormView = Extract<RsvpView, { kind: "form" }>;

// The part of the RSVP page below the blocks. The guest site has no JavaScript,
// so each step is a plain HTML form.
export function RsvpPart({ view, actions }: { view: RsvpView; actions: RsvpActions }): ReactNode {
  switch (view.kind) {
    case "find":
      return <Find view={view} action={actions.find} />;
    case "pick":
      return <Pick parties={view.parties} action={actions.pick} />;
    case "form":
      return <Reply view={view} actions={actions} />;
  }
}

function Find({ view, action }: { view: Extract<RsvpView, { kind: "find" }>; action: string }) {
  const errorId = useId();
  return (
    <form method="post" action={action} className={styles.column}>
      {view.notFound && (
        <p id={errorId} role="alert" className={styles.alert}>
          We cannot find that name. Try your full name as on the invitation.
        </p>
      )}
      <label className={styles.label}>
        Your full name
        <input
          type="text"
          name="name"
          required
          autoComplete="name"
          defaultValue={view.name}
          aria-invalid={view.notFound || undefined}
          aria-describedby={view.notFound ? errorId : undefined}
          className={styles.input}
        />
      </label>
      <button type="submit" className={styles.button}>
        Find my invitation
      </button>
    </form>
  );
}

function Pick({ parties, action }: { parties: { id: string; names: string[] }[]; action: string }) {
  return (
    <form method="post" action={action} className={styles.column}>
      <p className={styles.text}>More than one invitation has that name. Which is yours?</p>
      {parties.map((party) => (
        <button
          key={party.id}
          type="submit"
          name="party"
          value={party.id}
          className={styles.choice}
        >
          {namesText(party.names)}
        </button>
      ))}
    </form>
  );
}

function Reply({ view, actions }: { view: FormView; actions: RsvpActions }) {
  const { rsvp, typed = {}, notice } = view;
  // The name field of a plus one shows one time, at the first event of that person.
  const nameAt = new Map<string, string>();
  for (const event of rsvp.events) {
    for (const person of event.people) {
      if (person.plusOneOf !== null && !nameAt.has(person.guestId)) {
        nameAt.set(person.guestId, event.id);
      }
    }
  }
  return (
    <div className={styles.column}>
      {notice && (
        <p role={notice === "saved" ? "status" : "alert"} className={styles.alert}>
          {NOTICES[notice]}
        </p>
      )}
      <h2 className={styles.heading}>Reply for {namesText(rsvp.names)}</h2>
      {/* HTML does not permit a form in a form, so this one is before the reply form. */}
      <form method="post" action={actions.forget} className={styles.forget}>
        <button type="submit" className={styles.choice}>
          Not you?
        </button>
      </form>
      {rsvp.events.length === 0 ? (
        <p className={styles.text}>There is nothing to reply to yet.</p>
      ) : (
        <form method="post" action={actions.save} className={styles.column}>
          <input type="hidden" name="party" value={rsvp.partyId} />
          {rsvp.events.map((event) => (
            <EventPart key={event.id} event={event} typed={typed} nameAt={nameAt} />
          ))}
          <button type="submit" className={styles.button}>
            Send reply
          </button>
        </form>
      )}
    </div>
  );
}

function EventPart({
  event,
  typed,
  nameAt,
}: {
  event: RsvpEvent;
  typed: Record<string, string>;
  /** The event that has the name field, by the ID of the plus one. */
  nameAt: Map<string, string>;
}) {
  const line = eventLine(event);
  return (
    <section className={styles.event}>
      <h3 className={styles.heading}>{event.name}</h3>
      {line && <p className={styles.text}>{line}</p>}
      {event.note && <p className={styles.note}>{event.note}</p>}
      {event.people.map((person) => (
        <Person
          key={person.guestId}
          eventId={event.id}
          person={person}
          typed={typed}
          asksName={nameAt.get(person.guestId) === event.id}
        />
      ))}
    </section>
  );
}

const CHOICES = [
  { value: "yes", attending: true, text: "Coming" },
  { value: "no", attending: false, text: "Not coming" },
];

function Person({
  eventId,
  person,
  typed,
  asksName,
}: {
  eventId: string;
  person: RsvpPerson;
  typed: Record<string, string>;
  asksName: boolean;
}) {
  const hintId = useId();
  const field = attendField(eventId, person.guestId);
  const name = nameField(person.guestId);
  const saved = CHOICES.find((choice) => choice.attending === person.attending)?.value;
  const chosen = typed[field] ?? saved;
  return (
    <fieldset className={styles.person}>
      <legend className={styles.legend}>{person.name ?? `Guest of ${person.plusOneOf}`}</legend>
      {asksName && (
        <div className={styles.label}>
          <label className={styles.label}>
            Name
            <input
              type="text"
              name={name}
              defaultValue={typed[name] ?? person.name ?? ""}
              autoComplete="off"
              maxLength={100}
              aria-describedby={hintId}
              className={styles.input}
            />
          </label>
          <small id={hintId}>You can add this later</small>
          <input type="hidden" name={shownNameField(person.guestId)} value={person.name ?? ""} />
        </div>
      )}
      <div className={styles.choices}>
        {CHOICES.map((choice) => (
          <label key={choice.value} className={styles.radio}>
            <input
              type="radio"
              name={field}
              value={choice.value}
              defaultChecked={chosen === choice.value}
            />
            {choice.text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
