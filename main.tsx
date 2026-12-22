import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "framer-motion";
import "./src/styles/app.css";
import "./src/styles/legacy.css";
import App from "./App";
import { installBrandSeo } from "./seo";

installBrandSeo();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);
