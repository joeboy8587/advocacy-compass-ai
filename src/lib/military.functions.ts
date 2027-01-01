import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getMilitaryStats = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchMilitaryStats } = await import("./military.server");
  return fetchMilitaryStats();
});

export const getMilitaryBoard = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        group: z.enum(["all", "dod", "flagged", "tactical"]),
        window: z.enum(["any", "24h", "7d"]),
        kernOnly: z.boolean(),
        search: z.string().max(80).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { fetchMilitaryBoard } = await import("./military.server");
    return fetchMilitaryBoard(data);
  });

export const getMilitarySightings = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ icao: z.string().regex(/^[~0-9a-fA-F]{6,7}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { fetchMilitarySightings } = await import("./military.server");
    return fetchMilitarySightings(data.icao);
  });
