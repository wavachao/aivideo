import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import { App } from "./app.js";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/editor.css";
import "./styles/inspector.css";
import "./styles/timeline.css";
import "./styles/storyboard.css";

const root = document.querySelector<HTMLElement>("#root");

if (root === null) {
  throw new Error("[WEB_ROOT_MISSING] Application root was not found.");
}

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
