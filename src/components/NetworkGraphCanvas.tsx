import { useEffect, useMemo, useState } from 'react';
import { ReactFlow, Background, useNodesState, useEdgesState, type Node, type Edge, type ReactFlowInstance } from '@xyflow/react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { NetworkNode, NetworkEdge } from '@/lib/network-graph';
import { layoutNetwork } from '@/lib/network-layout';

export default function NetworkGraphCanvas({ nodes: records, edges: connections, selected, onSelect, onEdgeSelect }: { nodes: NetworkNode[]; edges: NetworkEdge[]; selected: string | null; onSelect: (id: string) => void; onEdgeSelect: (id: string) => void }) {
  const [instance, setInstance] = useState<ReactFlowInstance | null>(null);
  const layout = useMemo(() => {
    const positions = layoutNetwork(records, connections);
    return {
      ...positions,
      nodes: records.map(n => { const p = positions.positions.get(n.id) ?? { x: 0, y: 0 }; return { id: n.id, position: { x: p.x - 110, y: p.y - 33 }, data: { label: <div><div className="text-[9px] uppercase text-muted-foreground">{n.kind}</div><div className="text-xs break-words">{n.label}</div></div> }, className: `network-node network-node-${n.kind.toLowerCase()}`, sourcePosition: 'right', targetPosition: 'left' } as Node; }),
      edges: connections.map(e => ({ id: e.id, source: e.source, target: e.target, label: positions.mode === 'radial' ? undefined : e.relation.replace(/_/g, ' ').toLowerCase(), type: positions.mode === 'radial' ? 'straight' : 'smoothstep', className: 'network-edge', style: { strokeWidth: 1.5 } } as Edge)),
    };
  }, [records, connections]);
  const [nodes, setNodes, onNodesChange] = useNodesState(layout.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(layout.edges);
  useEffect(() => {
    setNodes(layout.nodes);
    setEdges(layout.edges);
    const timer = setTimeout(() => {
      if (!instance) return;
      if (layout.mode === 'radial' && layout.focus) void instance.setCenter(layout.focus.x, layout.focus.y, { zoom: 0.65 });
      else void instance.fitView({ padding: 0.15 });
    }, 80);
    return () => clearTimeout(timer);
  }, [layout, instance, setNodes, setEdges]);
  useEffect(() => {
    if (!instance || !selected) return;
    const node = nodes.find(item => item.id === selected);
    if (node) void instance.setCenter(node.position.x + 110, node.position.y + 33, { zoom: Math.max(instance.getZoom(), 0.65), duration: 250 });
  }, [selected, instance, nodes]);
  const displayNodes = useMemo(() => nodes.map(n => ({ ...n, selected: n.id === selected })), [nodes, selected]);
  return <div className="network-canvas h-[580px] min-w-0 border border-border relative">
    <ReactFlow nodes={displayNodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onInit={setInstance} onNodeClick={(_, n) => onSelect(n.id)} onEdgeClick={(_, e) => onEdgeSelect(e.id)} nodesConnectable={false} edgesReconnectable={false} minZoom={0.01} maxZoom={2} proOptions={{ hideAttribution: true }}>
      <Background gap={24} />
    </ReactFlow>
    {layout.mode === 'radial' && <p className="absolute right-3 top-3 max-w-64 bg-background/90 border border-border px-2 py-1 text-[10px] text-muted-foreground pointer-events-none">Large network: centered on the most connected record. Use Fit network for the full overview.</p>}
    <div className="absolute bottom-3 left-3 z-10 flex bg-background border border-border">
      <Button variant="ghost" size="icon" title="Zoom in" aria-label="Zoom in" onClick={() => void instance?.zoomIn()}><Plus /></Button>
      <Button variant="ghost" size="icon" title="Zoom out" aria-label="Zoom out" onClick={() => void instance?.zoomOut()}><Minus /></Button>
      <Button variant="ghost" size="icon" title="Fit network" aria-label="Fit network" onClick={() => void instance?.fitView({ padding: 0.1 })}><Maximize /></Button>
    </div>
  </div>;
}