export type NetworkNode = { id: string; label: string; kind: string; metadata: Record<string, string>; recordedAt: string | null };
export type NetworkEdge = { id: string; source: string; target: string; relation: string; weight: number | null; metadata: Record<string, string>; recordedAt: string | null };
export type StoredNetwork = { nodes: NetworkNode[]; edges: NetworkEdge[]; truncated: boolean };

/** Export loaded records without silently applying the display filters. */
export function buildNetworkExport(graph: StoredNetwork, scope: 'loaded' | 'shown', search = '', relation = '', exportedAt = new Date().toISOString()) {
  const records = scope === 'shown' ? filterNetwork(graph, search, relation) : graph;
  const nodesById = new Map(graph.nodes.map(node => [node.id, node]));
  return {
    schemaVersion: 1,
    source: 'shell_network_nodes / shell_network_edges; aircraft identities checked against current FAA registry',
    identityNotice: 'Aircraft labels and FAA identity fields reflect the current registry read. Any previous graph label or model is retained in metadata; stored relationships are unchanged and are not independently verified.',
    exportedAt,
    scope,
    filters: scope === 'shown' ? { search, relation } : { search: '', relation: '' },
    counts: { nodes: records.nodes.length, edges: records.edges.length },
    loadedCounts: { nodes: graph.nodes.length, edges: graph.edges.length },
    truncated: graph.truncated,
    notice: graph.truncated ? 'Only loaded records are included; the display limits may omit stored records.' : 'Includes the loaded network records.',
    interpretation: 'Recorded relationships are investigation threads, not proof of surveillance or wrongdoing. Stored weights are not confidence percentages; human review is required before external release.',
    nodes: records.nodes,
    edges: records.edges.map(edge => ({
      ...edge,
      sourceLabel: nodesById.get(edge.source)?.label ?? null,
      sourceKind: nodesById.get(edge.source)?.kind ?? null,
      targetLabel: nodesById.get(edge.target)?.label ?? null,
      targetKind: nodesById.get(edge.target)?.kind ?? null,
    })),
  };
}

export function filterNetwork(graph: StoredNetwork, search: string, relation: string) {
  const edges = graph.edges.filter(e => !relation || e.relation === relation);
  const term = search.trim().toLowerCase();
  const matches = new Set(graph.nodes.filter(n => !term || n.label.toLowerCase().includes(term)).map(n => n.id));
  const visibleEdges = edges.filter(e => !term || matches.has(e.source) || matches.has(e.target));
  const visible = new Set([...matches, ...visibleEdges.flatMap(e => [e.source, e.target])]);
  if (relation) {
    const connected = new Set(visibleEdges.flatMap(e => [e.source, e.target]));
    return { nodes: graph.nodes.filter(n => connected.has(n.id)), edges: visibleEdges };
  }
  return { nodes: graph.nodes.filter(n => visible.has(n.id)), edges: visibleEdges };
}