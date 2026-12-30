import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
import { Component, type ReactNode, useSyncExternalStore } from "react";
import { DesignSystem } from "./DesignSystem";
import { EventPage } from "./EventPage";
import { EventList } from "./EventList";
import { Landing } from "./Landing";
import { SignInPage } from "./SignIn";
import { Stage } from "./Stage";
import { Logo } from "./ui";

// why: panel links used to look like /#<event>. A slug never starts with "-", so /#-films stays on the landing.
if (location.hash && !location.hash.startsWith("#-")) history.replaceState(null, "", `/${location.hash.slice(1)}`);

navigation.addEventListener("navigate", (e) => {
  // why: intercepting a reload would cancel it.
  if (e.canIntercept && !e.hashChange && e.navigationType !== "reload") e.intercept();
});

const onPathChange = (notify: () => void) => {
  navigation.addEventListener("currententrychange", notify);
  return () => navigation.removeEventListener("currententrychange", notify);
};

export function App() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const path = useSyncExternalStore(onPathChange, () => location.pathname);
  const { signOut } = useAuthActions();

  if (path === "/-/design") return <DesignSystem />;
  if (isLoading) return <p className="empty">Loading…</p>;
  if (!isAuthenticated) return path === "/" ? <Landing /> : <SignInPage />;
  return (
    <>
      <header className="top">
        <Logo />
        <button className="quiet" onClick={() => void signOut()}>Sign out</button>
      </header>
      <main>
        <Boundary key={path}>
          <Route path={path.slice(1).split("/")} />
        </Boundary>
      </main>
    </>
  );
}

function Route({ path: [slug, view, team] }: { path: string[] }) {
  if (!slug) return <EventList />;
  if (view === "stage") return <Stage slug={slug} teamSlug={team} />;
  return <EventPage key={slug} slug={slug} />;
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    if (!this.state.failed) return this.props.children;
    return <p className="empty">This page couldn't load. <a href="/">Back</a></p>;
  }
}
