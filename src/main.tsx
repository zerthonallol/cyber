import { createRoot } from "react-dom/client";
import "./fonts/fonts.css";
import "./index.css";
import App from "./App";
import { initOnlineAwareness } from "./lib/online";

initOnlineAwareness();
createRoot(document.getElementById("root")!).render(<App />);
