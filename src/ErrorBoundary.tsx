import { Component } from "react";
import type { ReactNode } from "react";

const STORAGE_KEYS = ["itinerary-mate-v2", "itinerary-mate-v2.bak", "itinerary-mate-checklists-v1"];

function exportSavedData() {
  const data = Object.fromEntries(STORAGE_KEYS.map((key) => [key, localStorage.getItem(key)]));
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "itinerary-mate-saved-data.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="crash-screen" role="alert">
        <h1>Something went wrong</h1>
        <p>Your saved trips are still on this device. Reload, or export them first.</p>
        <div>
          <button className="primary-button" type="button" onClick={() => window.location.reload()}>Reload</button>
          <button className="ghost-button" type="button" onClick={exportSavedData}>Export saved data</button>
        </div>
      </main>
    );
  }
}
