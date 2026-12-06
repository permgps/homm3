import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/alegreya/400.css";
import "@fontsource/alegreya/700.css";
import "@fontsource/alegreya-sc/700.css";
import "./ui/styles.css";
import { App } from "./ui/App";
import { controller } from "./app/controller";

// Debug handle for the console and automated checks: window.__game.revealAll() etc.
if (import.meta.env.DEV) (window as unknown as { __game: typeof controller }).__game = controller;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
