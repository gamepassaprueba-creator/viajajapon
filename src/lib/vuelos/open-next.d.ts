// `.open-next/worker.js` solo existe tras `opennextjs-cloudflare build`. Esta
// declaración deja que `tsc --noEmit` pase en un árbol limpio (CI valida antes
// de compilar con OpenNext); con el archivo ya generado, TypeScript usa el real.
declare module "*/.open-next/worker.js" {
  const handler: {
    fetch(request: Request, env: unknown, ctx: unknown): Promise<Response>;
  };
  export default handler;
  export const DOQueueHandler: unknown;
  export const DOShardedTagCache: unknown;
  export const BucketCachePurge: unknown;
}
