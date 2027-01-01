import { createServerFn } from '@tanstack/react-start';
import type { StoredNetwork } from './network-graph';
import { applyRegistryIdentities, type RegistryIdentity } from './network-registry';

export const getStoredNetwork = createServerFn({ method: 'GET' }).handler(async (): Promise<StoredNetwork> => {
  const { neonQuery, neonUserError } = await import('./reference-neon.server');
  try {
    const { results } = await neonQuery<{ results: { rows: Record<string, unknown>[] }[] }>([
      { query: 'select node_id, node_type, display_name, metadata, to_json(created_at) as recorded_at from public.shell_network_nodes order by node_type, node_id limit 5001' },
      { query: 'select source_node, target_node, edge_type, weight, metadata, to_json(created_at) as recorded_at from public.shell_network_edges order by source_node,target_node,edge_type limit 10001' },
    ], [], { 'Neon-Batch-Read-Only': 'true' });
    const nodeRows = results[0]?.rows ?? [];
    const edgeRows = results[1]?.rows ?? [];
    const metadata = (value: unknown): Record<string, string> => value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, typeof entry === 'string' ? entry : JSON.stringify(entry) ?? 'null'])) : {};
    const nodes = nodeRows.slice(0, 5000).map(r => ({ id: String(r.node_id), label: String(r.display_name), kind: String(r.node_type), metadata: metadata(r.metadata), recordedAt: r.recorded_at ? String(r.recorded_at) : null }));
    const ids = new Set(nodes.map(n => n.id));
    const edges = edgeRows.slice(0, 10000).filter(r => ids.has(String(r.source_node)) && ids.has(String(r.target_node))).map((r, i) => ({ id: `edge-${i}`, source: String(r.source_node), target: String(r.target_node), relation: String(r.edge_type), weight: r.weight == null ? null : Number(r.weight), metadata: metadata(r.metadata), recordedAt: r.recorded_at ? String(r.recorded_at) : null }));
    const graph = { nodes, edges, truncated: nodeRows.length > 5000 || edgeRows.length > 10000 };
    const nNumbers = nodes.filter(node => node.kind === 'AIRCRAFT' && /^N[0-9][A-Z0-9]{0,4}$/i.test(node.id)).map(node => node.id.slice(1).toUpperCase());
    if (!nNumbers.length) return graph;
    const { rows } = await neonQuery<{ rows: Record<string, unknown>[] }>(
      `select coalesce(fm.registration, 'N' || fm.n_number) as registration, fm.name as owner,
              upper(fm.mode_s_code_hex) as icao_hex, far.mfr as manufacturer, far.model,
              fm.type_aircraft, fm.serial_number, fm.year_mfr, fm.last_action_date
         from public.faa_master fm
         left join public.faa_aircraft_ref far on far.code = fm.mfr_mdl_code
        where upper(fm.n_number) = any($1::text[]) limit $2`,
      [nNumbers, nNumbers.length],
      { 'Neon-Batch-Read-Only': 'true' },
    );
    const identities: RegistryIdentity[] = rows.map(row => ({
      registration: String(row.registration), owner: row.owner == null ? null : String(row.owner),
      icaoHex: row.icao_hex == null ? null : String(row.icao_hex),
      manufacturer: row.manufacturer == null ? null : String(row.manufacturer), model: row.model == null ? null : String(row.model),
      aircraftType: row.type_aircraft == null ? null : String(row.type_aircraft), serial: row.serial_number == null ? null : String(row.serial_number),
      year: row.year_mfr == null ? null : String(row.year_mfr), lastActionDate: row.last_action_date == null ? null : String(row.last_action_date),
    }));
    return applyRegistryIdentities(graph, identities);
  } catch (error) {
    console.error(error);
    throw new Error(neonUserError(error).message);
  }
});
export const syncNetworkNow = createServerFn({ method: 'POST' }).handler(async () => {
  const { syncShellNetwork } = await import('./network-sync.server');
  try { return await syncShellNetwork(); }
  catch (error) { console.error('Network sync', error); throw new Error('The network scan could not finish. It will try again automatically.'); }
});
