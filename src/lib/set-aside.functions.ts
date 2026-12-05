import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const kind = z.enum(["outside", "nonstandard"]);

export const getSetAsideSummary = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ kind }).parse(d))
  .handler(async ({ data }) => {
    const { fetchSetAsideSummary } = await import("./set-aside.server");
    return fetchSetAsideSummary(data.kind);
  });

export const getSetAsideRows = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        kind,
        group: z.string().max(200).optional(),
        rule: z.string().max(200).optional(),
        search: z.string().max(80).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { fetchSetAsideRows } = await import("./set-aside.server");
    return fetchSetAsideRows(data);
  });
