import { useState, useRef } from "react";
import { useAtlas } from "./context";
import { uid, type Trip } from "./domain";
import { parseImport } from "./transfer";
type Remote = {
  revision: number;
  body: Trip;
  id: string;
  permission: "owner" | "editor" | "viewer";
  broken?: boolean;
};
function readable(body: Trip) {
  try {
    parseImport(JSON.stringify({ version: 1, trips: [body], saved: [] }));
    return true;
  } catch {
    return false;
  }
}
export function Sharing({
  subject: userId,
  call: rpc,
}: {
  subject: string;
  call: (cmd: string, args?: object) => Promise<any>;
}) {
  const { data, update } = useAtlas();
  const [rows, set] = useState<Remote[]>([]),
    [message, say] = useState(""),
    [ready, show] = useState(false);
  const [target, choose] = useState(""),
    [person, invite] = useState(""),
    [code, token] = useState(""),
    [role, permission] = useState("viewer");
  const running = useRef(false);
  async function run(task: () => Promise<string>) {
    if (running.current) return;
    running.current = true;
    say("Connecting…");
    try {
      const msg = await task();
      const next: Remote[] = await rpc("list");
      // One broken plan must not hide the others, or the button that revokes it.
      set(next.map((r) => ({ ...r, broken: !readable(r.body) })));
      show(true);
      say(msg);
    } catch {
      show(false);
      set([]);
      say(
        "Could not sync. Your local plans are unchanged. Check access and retry.",
      );
    } finally {
      running.current = false;
    }
  }
  const remote = rows.find((r) => r.id === target),
    local = data.trips.find((t) => t.id === target);
  function push(t: Trip) {
    if (
      !confirm(
        "Share the whole plan, including traveller names and linked Atlas IDs, notes, starting areas, journey estimates and addresses, with its trip members? Tickets and archives stay local.",
      )
    )
      return;
    void run(async () => {
      const prev = t.sync;
      if (prev && prev.user !== userId)
        return "This copy belongs to a different account.";
      const { sync, ...body } = t;
      const result = await rpc("write", {
        pid: t.id,
        base: prev?.revision || 0,
        op: uid(),
        payload: body,
      });
      if (result.conflict)
        return "Cloud changed. Download a separate copy to compare before replacing anything.";
      update((latest) => ({
        trips: latest.trips.map((v) =>
          v.id === t.id
            ? { ...v, sync: { user: userId!, revision: result.revision } }
            : v,
        ),
      }));
      return "Uploaded revision " + result.revision;
    });
  }
  function pull(row: Remote) {
    if (
      !confirm(
        "Save a personal offline copy in this browser? It stays here after sign-out. Use only a trusted device.",
      )
    )
      return;
    const copy = !!local || row.permission === "viewer";
    const next = {
      ...row.body,
      id: copy ? uid() : row.id,
      sync: copy ? undefined : { user: userId!, revision: row.revision },
      title: row.body.title + (copy ? " (copy)" : ""),
    };
    update((latest) => ({ trips: [next, ...latest.trips] }));
    say("Saved on this device.");
  }
  // The way out of a conflict: take the cloud version and keep mine beside it.
  function replace(row: Remote) {
    if (
      !confirm(
        "Replace your copy with the cloud version? Yours is kept as a separate trip.",
      )
    )
      return;
    update((latest) => {
      const mine = latest.trips.find((t) => t.id === row.id);
      return {
        trips: [
          { ...row.body, sync: { user: userId!, revision: row.revision } },
          ...(mine
            ? [
                {
                  ...mine,
                  id: uid(),
                  sync: undefined,
                  title: mine.title + " (my copy)",
                },
              ]
            : []),
          ...latest.trips.filter((t) => t.id !== row.id),
        ],
      };
    });
    say("Updated from the cloud.");
  }
  return (
    <details>
      <summary>Shared copies</summary>
      <h3>Shared copies</h3>
      <small>Your Atlas ID · {userId}</small>
      <p role="status">{message}</p>
      <button onClick={() => run(async () => "Refreshed")}>
        Load shared plans
      </button>

      {ready && (
        <>
          <select
            aria-label="Select trip"
            value={target}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Choose trip</option>
            {rows
              .filter((r) => r.permission === "owner" || !r.body?.deleted)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.broken ? "Unreadable plan" : r.body.title} · cloud v
                  {r.revision}
                  {r.body?.deleted ? " · deleted" : ""}
                </option>
              ))}
            {data.trips
              .filter(
                (t) =>
                  !t.deleted &&
                  /^[a-f0-9-]{36}$/.test(t.id) &&
                  !rows.some((r) => r.id === t.id),
              )
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} · local
                </option>
              ))}
          </select>
          {local && !remote?.broken && remote?.permission !== "viewer" && (
            <button onClick={() => push(local)}>Publish shared copy</button>
          )}
          {remote && !remote.broken && (
            <button onClick={() => pull(remote)}>Save cloud copy</button>
          )}
          {remote && !remote.broken && local && (
            <button onClick={() => replace(remote)}>
              Replace mine with cloud
            </button>
          )}
          {remote?.permission === "owner" && (
            <>
              <button
                onClick={() => {
                  if (
                    !confirm(
                      "Remove this shared cloud copy and revoke all invitations? Downloaded personal copies stay with their owners.",
                    )
                  )
                    return;
                  void run(async () => {
                    await rpc("delete_shared", { pid: remote.id });
                    update((latest) => ({
                      trips: latest.trips.map((t) =>
                        t.id === remote.id ? { ...t, sync: undefined } : t,
                      ),
                    }));
                    choose("");
                    return "Shared cloud copy removed. Your personal trip is kept.";
                  });
                }}
              >
                Remove shared cloud copy
              </button>
              <input
                placeholder="Recipient Atlas ID"
                aria-label="Recipient ID"
                value={person}
                onChange={(e) => invite(e.target.value)}
              />
              <select
                value={role}
                aria-label="Role"
                onChange={(e) => permission(e.target.value)}
              >
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
              </select>
              <button
                onClick={() =>
                  run(
                    async () =>
                      "Private invite code: " +
                      (await rpc("invite", {
                        pid: target,
                        payload: { subject: person, role },
                      })),
                  )
                }
              >
                Create invitation
              </button>
              <button
                onClick={() =>
                  run(async () => {
                    await rpc("revoke", {
                      pid: target,
                      payload: { subject: person },
                    });
                    return "Access revoked";
                  })
                }
              >
                Revoke
              </button>
            </>
          )}
          <input
            placeholder="Invitation code"
            aria-label="Invitation code"
            value={code}
            onChange={(e) => token(e.target.value)}
          />
          <button
            onClick={() =>
              run(async () => {
                await rpc("accept", { op: code });
                return "Invitation accepted";
              })
            }
          >
            Accept invitation
          </button>
        </>
      )}
    </details>
  );
}
