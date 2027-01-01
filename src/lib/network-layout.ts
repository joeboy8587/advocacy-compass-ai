import dagre from '@dagrejs/dagre';

export type NetworkLayout = {
  positions: Map<string, { x: number; y: number }>;
  mode: 'radial' | 'hierarchy';
  focus: { x: number; y: number } | null;
};

/** Keep large hub-and-spoke networks readable instead of producing a very tall dagre column. */
export function layoutNetwork(
  records: { id: string }[],
  connections: { source: string; target: string }[],
): NetworkLayout {
  if (records.length > 60) {
    const degree = new Map(records.map(record => [record.id, 0]));
    connections.forEach(edge => {
      degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
      degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
    });
    const ordered = [...records].sort((a, b) =>
      (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0) || a.id.localeCompare(b.id),
    );
    const positions = new Map<string, { x: number; y: number }>();
    const hub = ordered.shift();
    if (hub) positions.set(hub.id, { x: 0, y: 0 });

    let index = 0;
    let radius = 340;
    while (index < ordered.length) {
      const capacity = Math.max(8, Math.floor((2 * Math.PI * radius) / 240));
      const count = Math.min(capacity, ordered.length - index);
      for (let ringIndex = 0; ringIndex < count; ringIndex += 1) {
        const angle = (2 * Math.PI * ringIndex) / count - Math.PI / 2;
        const record = ordered[index + ringIndex];
        if (record) positions.set(record.id, { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
      }
      index += count;
      radius += 150;
    }
    return { positions, mode: 'radial', focus: { x: 0, y: 0 } };
  }

  const graph = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  graph.setGraph({ rankdir: 'LR', nodesep: 35, ranksep: 180 });
  records.forEach(record => graph.setNode(record.id, { width: 220, height: 66 }));
  connections.forEach(edge => graph.setEdge(edge.source, edge.target));
  dagre.layout(graph);
  return {
    positions: new Map(records.map(record => {
      const point = graph.node(record.id);
      return [record.id, { x: point.x, y: point.y }];
    })),
    mode: 'hierarchy',
    focus: null,
  };
}
