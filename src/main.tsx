import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import "./styles.css";
import "./story.css";
import "./motion.css";
import "./speaking.css";
import "./radio.css";
import "./adventure/scene.css";
import "./adventure/adventure.css";
import "./adventure/bag.css";
import "./adventure/rescue.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
