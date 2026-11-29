import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "@metronforge/concept-map/element";
import "@metronforge/concept-map/css";
import map from "./map.json";

function App() {
  const [input, setInput] = useState("url");
  return (
    <main>
      <button onClick={() => setInput("object")}>Use object</button>
      <button onClick={() => setInput("hidden")}>Hide map</button>
      {input === "url" && <concept-map src="/map.json" />}
      {input === "object" && <concept-map map={map} />}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
