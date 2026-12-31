import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchAircraftDossier } from "./aircraft-dossier.server";

export const getAircraftDossier = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ q: z.string().trim().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => fetchAircraftDossier(data.q));
