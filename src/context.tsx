import { createContext, useContext, useRef, useLayoutEffect } from "react";
import { ArrowLeft, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { State } from "./store";
export type Change = Partial<State> | ((latest: State) => Partial<State>);
type Context = {
  data: State;
  account: string;
  personalCall?: (cmd: string, args?: object) => Promise<any>;
  update: (change: Change) => void;
  toast: (t: string) => void;
  status: string;
  cloudBase?: Pick<State, "trips" | "saved">;
  cloudBusy?: boolean;
  syncNow?: () => Promise<boolean | undefined>;
};
export const C = createContext<Context>(null!);
export const useAtlas = () => useContext(C);
export function Back({ to, label }: { to: string; label: string }) {
  return (
    <Link className="back" to={to}>
      <ArrowLeft />
      {label}
    </Link>
  );
}
export function Sheet({
  title,
  close,
  children,
  className,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const edited = useRef(false);
  const leave = useRef(close);
  leave.current = close;
  useLayoutEffect(() => {
    const el = ref.current!;
    const from = document.activeElement as HTMLElement | null;
    el.showModal();
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const back = () => leave.current();
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      el.close();
      if (from?.isConnected) from.focus();
    };
  }, []);
  const dismiss = () => {
    if (!edited.current || confirm("Discard your changes?")) close();
  };
  return (
    <dialog
      ref={ref}
      className={className}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onInput={(e) => {
        if ((e.target as HTMLElement).closest("form")) edited.current = true;
      }}
      aria-label={title}
      onClick={(e) => {
        // A stray tap outside must not throw away typing.
        if (e.target === ref.current && !edited.current) close();
      }}
    >
      <section>
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={dismiss}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
