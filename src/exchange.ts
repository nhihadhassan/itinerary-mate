import { library, reconcile, same, type Library } from "./merge.ts";
export type Session = {
  subject: string;
  base: Library;
  revision: number;
  // Sent but not yet acknowledged, in case the reply never arrives.
  pending?: Library;
};
export type SyncStore = {
  session: () => Promise<Session | undefined>;
  // Reads and writes the device library and session in one transaction.
  merge: <T>(
    change: (disk: Library) => { local: Library; session: Session; result: T },
  ) => Promise<T>;
  keep: (session: Session) => Promise<unknown>;
};
type Call = (cmd: string, args?: object) => Promise<any>;
// Each step is stored before the next network call, so an edit or a lost reply
// at any point never looks like a second, competing change.
export async function exchange(
  user: string,
  store: SyncStore,
  call: Call,
  merged: (conflicts: number) => void = () => {},
): Promise<{ accepted: boolean; session: Session }> {
  const stored = await store.session();
  if (stored && stored.subject !== user) throw Error("Sign in again.");
  const remote = await call(stored ? "read" : "connect", {
    base: stored?.revision ?? -1,
  });
  if (remote.subject !== user) throw Error("Sign in again.");
  let base: Library = stored?.base || { trips: [], saved: [] };
  const cloud = library(remote.snapshot ?? base);
  if (stored?.pending && remote.snapshot && same(cloud, stored.pending))
    base = stored.pending;
  const step = await store.merge((disk) => {
    const { snapshot, conflicts } = reconcile(base, library(disk), cloud);
    const push = !same(snapshot, cloud);
    const session: Session = {
      subject: user,
      revision: remote.revision,
      base: cloud,
      ...(push ? { pending: snapshot } : {}),
    };
    return {
      local: snapshot,
      session,
      result: { snapshot, conflicts, push, session },
    };
  });
  merged(step.conflicts);
  if (!step.push) return { accepted: true, session: step.session };
  const ack = await call("save", {
    snapshot: step.snapshot,
    base: remote.revision,
  });
  if (!ack.accepted) return { accepted: false, session: step.session };
  const session = {
    subject: user,
    revision: ack.revision,
    base: step.snapshot,
  };
  await store.keep(session);
  return { accepted: true, session };
}
