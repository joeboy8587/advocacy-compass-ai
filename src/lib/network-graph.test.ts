import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { buildNetworkExport, filterNetwork, type StoredNetwork } from './network-graph';

const graph: StoredNetwork = {
  nodes: ['N786FA', 'ALF IX LLC', 'Other'].map(id => ({ id, label: id, kind: 'AIRCRAFT', metadata: {}, recordedAt: null })),
  edges: [{ id: 'one', source: 'N786FA', target: 'ALF IX LLC', relation: 'OWNED_BY', weight: 1, metadata: {}, recordedAt: null }],
  truncated: false,
};
describe('stored network filtering', () => {
  it('includes the recorded neighbor when searching an aircraft case-insensitively', () => {
    const result = filterNetwork(graph, 'n786fa', '');
    assert.deepEqual(result.nodes.map(n => n.id), ['N786FA', 'ALF IX LLC']);
    assert.equal(result.edges.length, 1);
  });
  it('does not invent relationships for an unmatched filter', () => {
    assert.deepEqual(filterNetwork(graph, '', 'CO_OWNED_BY'), { nodes: [], edges: [] });
  });
});

describe('network export', () => {
  it('includes every loaded edge with readable endpoints and preserved evidence fields despite display filters', () => {
    const edge = { ...graph.edges[0]!, metadata: { source: 'FAA', review_status: 'UNREVIEWED' }, recordedAt: '2026-12-14T18:31:00Z' };
    const result = buildNetworkExport({ ...graph, edges: [edge] }, 'loaded', 'Other', 'NOT_A_RELATION', '2026-12-14T18:32:00Z');
    assert.equal(result.nodes.length, 3);
    assert.deepEqual(result.edges, [{ ...edge, sourceLabel: 'N786FA', sourceKind: 'AIRCRAFT', targetLabel: 'ALF IX LLC', targetKind: 'AIRCRAFT' }]);
    assert.deepEqual(result.counts, { nodes: 3, edges: 1 });
    assert.equal(result.exportedAt, '2026-12-14T18:32:00Z');
    assert.deepEqual(result.filters, { search: '', relation: '' });
  });
  it('exports only the selected view with its connected endpoints and filter context', () => {
    const result = buildNetworkExport(graph, 'shown', 'n786fa', 'OWNED_BY');
    assert.deepEqual(result.nodes.map(n => n.id), ['N786FA', 'ALF IX LLC']);
    assert.equal(result.edges.length, 1);
    assert.deepEqual(result.filters, { search: 'n786fa', relation: 'OWNED_BY' });
    assert.deepEqual(result.loadedCounts, { nodes: 3, edges: 1 });
  });
  it('retains truncation warnings instead of claiming an export is the entire stored network', () => {
    const result = buildNetworkExport({ ...graph, truncated: true }, 'loaded');
    assert.equal(result.truncated, true);
    assert.match(result.notice, /may omit stored records/);
  });
});