import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// Fonts are bundled with the app (no font service is contacted): Fraunces for headings, Plus Jakarta Sans for text.
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
