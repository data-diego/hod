import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
import { Component, type ReactNode, useSyncExternalStore } from "react";
import { SECTIONS } from "../convex/slug";
import { Authorize } from "./Authorize";
import { ConnectPage } from "./Connect";
import { DesignSystem } from "./DesignSystem";
import { EventPage } from "./EventPage";
import { EventList } from "./EventList";
import { Landing, showSection } from "./Landing";
import { Privacy, Terms } from "./Legal";
import { Loading } from "./Loading";
import { SignInPage } from "./SignIn";
import { Stage } from "./Stage";
import { Logo } from "./ui";

// why: links used to look like /#<event> and /#-<section>.
if (location.hash) history.replaceState(null, "", `/${location.hash.slice(1).replace(/^-/, "")}`);

const isFile = (path: string) => path.includes(".");
const isSection = (path: string) => SECTIONS.includes(path.slice(1));

navigation.addEventListener("navigate", (e) => {
  const path = new URL(e.destination.url).pathname;
  // why: intercepting a reload would cancel it.
  if (!e.canIntercept || e.hashChange || e.navigationType === "reload" || isFile(path)) return;
  e.intercept(isSection(path) ? { scroll: "manual", handler: async () => showSection(path) } : undefined);
});

const onPathChange = (notify: () => void) => {
  navigation.addEventListener("currententrychange", notify);
  return () => navigation.removeEventListener("currententrychange", notify);
};

export function App() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const path = useSyncExternalStore(onPathChange, () => location.pathname);
  const { signOut } = useAuthActions();
  const leave = () => {
    navigation.navigate("/");
    void signOut();
  };

  if (path === "/design") return <DesignSystem />;
  if (path === "/terms") return <Terms />;
  if (path === "/privacy") return <Privacy />;
  if (isLoading) return <Loading />;
  if (path === "/authorize") return <Authorize isSignedIn={isAuthenticated} />;
  if (path === "/" || isSection(path)) return <Landing isSignedIn={isAuthenticated} />;
  if (!isAuthenticated) return <SignInPage />;
  return (
    <>
      <header className="top">
        <Logo href={path === "/dashboard" ? "/" : "/dashboard"} />
        <div className="row">
          <a className="button quiet" href="/connect">Connect</a>
          <button className="quiet" onClick={leave}>Sign out</button>
        </div>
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
  if (slug === "dashboard") return <EventList />;
  if (slug === "connect") return <ConnectPage />;
  if (view === "stage") return <Stage slug={slug} teamSlug={team} />;
  return <EventPage key={slug} slug={slug} />;
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    if (!this.state.failed) return this.props.children;
    return <p className="empty">This page couldn't load. <a href="/dashboard">Back</a></p>;
  }
}
