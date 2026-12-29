import { Component, type ReactNode } from "react";
import { download, read } from "./store";
// If a screen fails to draw, the plans must still be reachable.
export class Recover extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main>
        <h1>Something went wrong</h1>
        <p>Your plans are still on this device. Export a copy, then reload.</p>
        <button
          className="primary"
          onClick={async () =>
            download("atlas", { version: 1, ...(await read()) })
          }
        >
          Export my plans
        </button>
        <button onClick={() => location.assign("/")}>Reload Atlas</button>
      </main>
    );
  }
}
