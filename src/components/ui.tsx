import * as D from "@radix-ui/react-dialog";
import { X, SearchX, ArrowRight, type LucideIcon } from "lucide-react";
import type { Order, Data, State, Command } from "@/domain/model";
import { initials, states } from "@/domain/model";
import { cva } from "class-variance-authority";
export type Save = (command: Command) => Promise<string | undefined>;
export type Go = (page: string, filter?: string) => void;
export type Props = {
  data: Data;
  go: Go;
  save: Save;
  filter: string;
  internal: boolean;
  canReceive?: boolean;
};
export function ModuleTitle({
  icon: Icon,
  children,
  count,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  count?: number;
}) {
  return (
    <h1 className="module-title">
      <span className="tile blue" aria-hidden>
        <Icon />
      </span>
      {children}
      {count !== undefined && <span className="count">{count}</span>}
    </h1>
  );
}
export function info(data: Data, o: Order) {
  const d = data.devices.find((d) => d.id === o.deviceId)!;
  const c = data.customers.find((c) => c.id === d.customerId)!;
  return { d, c, model: d.brand + " " + d.model };
}
export function Logo() {
  return (
    <div className="logo">
      <img
        className="brand-symbol"
        src="/mark.svg"
        width={38}
        height={38}
        alt=""
      />
      <svg
        className="wordmark"
        viewBox="0 0 118 21"
        fill="currentColor"
        role="img"
        aria-label="PULSO"
      >
        <path d="M0 1h14a7 7 0 0 1 0 14H5v5H0V10.5h13.5a2.5 2.5 0 1 0 0-5H0ZM25 1h5v11q0 3.5 4 3.5h4q4 0 4-3.5V1h5v11q0 8-8.5 8h-5Q25 20 25 12ZM52 1h5v14.5h13V20H52ZM74 20v-4.5h13a1.45 1.45 0 0 0 0-2.9h-8a5.8 5.8 0 0 1 0-11.6h14v4.5H79.5a1.45 1.45 0 0 0 0 2.9h8A5.8 5.8 0 0 1 87.5 20Z" />
        <rect
          x="99"
          y="3.2"
          width="16.5"
          height="14.6"
          rx="6.5"
          stroke="currentColor"
          strokeWidth="4.8"
          fill="none"
        />
      </svg>
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <D.Root open onOpenChange={(v) => !v && close()}>
      <D.Portal>
        <D.Overlay className="veil" />
        <D.Content
          aria-describedby={undefined}
          onInteractOutside={(e) => e.preventDefault()}
          className={"dialog " + (wide ? "wide" : "")}
        >
          <div className="between modalHead">
            <D.Title>{title}</D.Title>
            <D.Close className="icon" aria-label="Cerrar">
              <X />
            </D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
const button = cva("btn", {
  variants: {
    kind: { primary: "primary", plain: "", danger: "danger", link: "link" },
  },
  defaultVariants: { kind: "plain" },
});
export function Button({
  kind,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: "plain" | "danger" | "link" | "primary";
}) {
  return <button type="button" className={button({ kind })} {...props} />;
}
export function Badge({ state }: { state: State }) {
  return (
    <span
      className={
        "badge " +
        [
          "blue",
          "violet",
          "amber",
          "green",
          "amber",
          "blue",
          "violet",
          "green",
          "gray",
          "red",
          "gray",
          "red",
        ][states.indexOf(state)]
      }
    >
      <i />
      {state}
    </span>
  );
}
export function Priority({ value }: { value: Order["priority"] }) {
  return (
    <span
      className={
        "urgency " +
        (value === "Urgente" ? "red" : value === "Alta" ? "amber" : "gray")
      }
    >
      <span aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {value}
    </span>
  );
}
export function Avatar({ name }: { name: string }) {
  return (
    <span
      className={
        "avatar " + ["violet", "blue", "amber", "green"][name.length % 4]
      }
    >
      {initials(name)}
    </span>
  );
}
export function Empty({ text = "Sin resultados" }: { text?: string }) {
  return (
    <div className="empty">
      <SearchX size={28} />
      {text}
    </div>
  );
}
export function More({
  action,
  label = "Ver todas",
}: {
  action: () => void;
  label?: string;
}) {
  return (
    <Button kind="link" onClick={action}>
      {label}
      <ArrowRight size={15} />
    </Button>
  );
}
export function DeviceIcon({ brand }: { brand: string }) {
  return (
    <span className={"phone " + brand}>
      <i />
      <i />
      <i />
    </span>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      {label}
      {children}
    </label>
  );
}
