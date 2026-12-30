import { useEffect, useState } from "react";
import RoseScene from "./RoseScene.jsx";

// Hash-based routing: "/" and "#/rose_day" both render the full-screen scene,
// with no server configuration required (hash routes never hit the network).
function useHashRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, "").toLowerCase();
  const [route, setRoute] = useState(read);

  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}

export default function App() {
  const route = useHashRoute(); // "" => home, "rose_day" => #/rose_day
  // Both routes intentionally show the same clean full-screen bouquet.
  return <RoseScene key={route === "rose_day" ? "rose_day" : "home"} />;
}
