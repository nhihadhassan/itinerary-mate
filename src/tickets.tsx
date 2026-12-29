import { useEffect, useState } from "react";
import { useAtlas } from "./context";
import { db, ticketFile } from "./store";

type StoredTicket = { key: IDBValidKey; file: Blob };

// Removed itinerary stops and deleted trips can still have valuable local files.
// List every stored ticket so each can be recovered or explicitly removed.
export function Tickets() {
  const { data } = useAtlas();
  const [tickets, setTickets] = useState<StoredTicket[]>();
  const [error, setError] = useState("");
  async function load() {
    try {
      const tx = (await db).transaction("files", "readonly");
      const [keys, files] = await Promise.all([
        tx.store.getAllKeys(),
        tx.store.getAll(),
      ]);
      await tx.done;
      setTickets(
        keys.flatMap((key, i) => {
          const file = ticketFile(files[i]);
          return file ? [{ key, file }] : [];
        }),
      );
      setError("");
    } catch {
      setError("Ticket storage unavailable. Retry when storage is available.");
    }
  }
  useEffect(() => {
    void load();
  }, []);
  function label(ticket: StoredTicket) {
    for (const trip of data.trips) {
      const entry = trip.items.find((i) => `${trip.id}-${i.id}` === ticket.key);
      if (entry)
        return `${trip.title} · ${entry.title}${trip.deleted ? " (deleted trip)" : ""}`;
    }
    return ticket.file instanceof File
      ? ticket.file.name + " (removed stop)"
      : "Ticket from a removed stop";
  }
  function saveFile(ticket: StoredTicket) {
    const url = URL.createObjectURL(ticket.file);
    const a = document.createElement("a");
    a.href = url;
    const extension =
      ticket.file.type === "application/pdf"
        ? "pdf"
        : ticket.file.type === "image/png"
          ? "png"
          : "jpg";
    a.download =
      ticket.file instanceof File
        ? ticket.file.name
        : `atlas-ticket.${extension}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function remove(ticket: StoredTicket) {
    if (
      !confirm(
        `Remove ${label(ticket)} from this device? Download it first if you need a backup.`,
      )
    )
      return;
    try {
      await (await db).delete("files", ticket.key);
      await load();
    } catch {
      setError("Ticket could not be removed.");
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary>Offline tickets</summary>
      <p>
        Tickets are private to this browser. Download a backup before clearing
        browsing data.
      </p>
      {error && <p role="alert">{error}</p>}
      {tickets && (
        <p>
          {(
            tickets.reduce((sum, ticket) => sum + ticket.file.size, 0) / 1000000
          ).toFixed(2)}{" "}
          MB of 25 MB used.
        </p>
      )}
      {tickets?.map((ticket) => (
        <section key={String(ticket.key)}>
          <strong>{label(ticket)}</strong>
          <div className="actions">
            <button onClick={() => saveFile(ticket)}>Download ticket</button>
            <button onClick={() => void remove(ticket)}>Remove ticket</button>
          </div>
        </section>
      ))}
      {tickets?.length === 0 && <p>No tickets stored on this device.</p>}
    </details>
  );
}
