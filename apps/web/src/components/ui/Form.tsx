import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import Icon from "./Icon";
import { say } from "@/lib/say";

// The pieces every form of the site is made of. The styles are in global.css, under "Forms".

export type FormSubmitEvent = Parameters<NonNullable<ComponentProps<"form">["onSubmit"]>>[0];

interface Shared {
  label: string;
  hint?: ReactNode;
  /** Something at the right of the label, such as a counter. */
  aside?: ReactNode;
}

function Frame({ id, label, hint, aside, children }: Shared & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        {aside && <span>{aside}</span>}
      </div>
      {children}
      {hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
    </div>
  );
}

export function Field({ label, hint, aside, id, className = "", ...input }: Shared & ComponentProps<"input">) {
  const own = useId();
  const key = id ?? own;
  return (
    <Frame id={key} label={label} hint={hint} aside={aside}>
      <input id={key} aria-describedby={hint ? `${key}-hint` : undefined} className={`input ${className}`} {...input} />
    </Frame>
  );
}

export function TextField({ label, hint, aside, id, className = "", ...input }: Shared & ComponentProps<"textarea">) {
  const own = useId();
  const key = id ?? own;
  return (
    <Frame id={key} label={label} hint={hint} aside={aside}>
      <textarea id={key} aria-describedby={hint ? `${key}-hint` : undefined} className={`input ${className}`} {...input} />
    </Frame>
  );
}

export function PasswordField({ label, hint, aside, id, ...input }: Shared & ComponentProps<"input">) {
  const [shown, setShown] = useState(false);
  const own = useId();
  const key = id ?? own;
  return (
    <Frame id={key} label={label} hint={hint} aside={aside}>
      <div className="relative">
        <input id={key} type={shown ? "text" : "password"} aria-describedby={hint ? `${key}-hint` : undefined} className="input !pr-24" {...input} />
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={shown ? say("Esconder a senha") : say("Mostrar a senha")} className="act absolute inset-y-0 right-1 !min-h-0 text-[0.95rem]">
          {shown ? say("Esconder") : say("Mostrar")}
        </button>
      </div>
    </Frame>
  );
}

/** Six digits that came by email. */
export function CodeField({ value, onValue, ...input }: { value: string; onValue: (code: string) => void } & Pick<ComponentProps<"input">, "id" | "autoFocus" | "minLength"> & { label: string }) {
  return (
    <Field
      type="text"
      required
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      value={value}
      onChange={(event) => onValue(event.target.value.replace(/\D/g, ""))}
      placeholder="000000"
      className="input-code"
      {...input}
    />
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="note note-bad"><Icon name="alert" className="h-6 w-6 shrink-0" /><span>{children}</span></p> : null;
}

export function FormNote({ children, ...rest }: { children: ReactNode; role?: "status" }) {
  return <p className="note" {...rest}>{children}</p>;
}

/** What stands in the place of a form that was sent. It is shorter than the form, so on a phone the page would stay below
 *  it: it comes into view and takes the focus that was on the button. */
export function FormSent({ title, children }: { title: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "center", behavior: "instant" });
    box.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="status" className="outline-none">
      <p className="title text-[2.4rem]">{title}</p>
      {children}
    </div>
  );
}

/** The button that sends the form. While it waits, it says so and turns. */
export function SubmitButton({ busy, busyLabel, disabled, children }: { busy: boolean; busyLabel: string; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={busy || disabled} className="btn btn-play h-14 w-full text-xl">
      {busy ? <><span className="spin" aria-hidden="true" />{busyLabel}</> : children}
    </button>
  );
}
