import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // node:sqlite (tests de vuelos) avisa de que es experimental; no aporta nada en la salida.
    execArgv: ["--disable-warning=ExperimentalWarning"],
  },
});
