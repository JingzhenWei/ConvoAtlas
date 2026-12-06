import { createAtlasApp } from "./app.js";

const port = Number(process.env.PORT ?? 3001);
const { app, store, host } = createAtlasApp(process.env);

const listener = app.listen(port, host, () => {
  const address = listener.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  console.log(`ConvoAtlas listening at http://${host}:${actualPort}/mcp`);
});

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => listener.close(() => store.close()));
}
