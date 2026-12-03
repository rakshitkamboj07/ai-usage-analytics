
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./app/App";

import {
  QueryProvider,
} from "./app/providers/QueryProvider";

import "./styles/globals.css";

/* =========================================
   AI Usage Pulse - Application Entry Point

   Registers application-level providers
   before rendering the React application.
   ========================================= */

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error(
    "Application root element was not found.",
  );
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryProvider>
      <App />
    </QueryProvider>
  </StrictMode>,
);
