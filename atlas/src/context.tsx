import { createContext, useContext, useRef, useEffect } from "react";
import { ArrowLeft, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { State } from "./store";
export type Change = Partial<State> | ((latest: State) => Partial<State>);
type Context = {
  data: State;
  update: (change: Change) => void;
  toast: (t: string) => void;
  status: string;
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
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
