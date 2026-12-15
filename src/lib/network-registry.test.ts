import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import type { StoredNetwork } from './network-graph';
import { applyRegistryIdentities, type RegistryIdentity } from './network-registry';

const graph: StoredNetwork = {
  nodes: [
    { id: 'N528AM', label: 'Cessna 172 (N528AM)', kind: 'AIRCRAFT', metadata: { model: '172S', note: 'Retained investigation note' }, recordedAt: null },
    { id: 'N256AA', label: 'Cessna 172 (N256AA)', kind: 'AIRCRAFT', metadata: { model: '172S' }, recordedAt: null },
    { id: 'N73103', label: 'Cessna 172M (N73103) — Surveillance Pattern', kind: 'AIRCRAFT', metadata: { model: 'Cessna 172M Skyhawk' }, recordedAt: null },
  ],
  edges: [{ id: 'legacy', source: 'N528AM', target: 'ALF_IX_LLC', relation: 'OPERATED_BY', weight: 1, metadata: {}, recordedAt: null }],
  truncated: false,
};

const identities: RegistryIdentity[] = [
  { registration: 'N528AM', owner: 'AIR METHODS LLC', icaoHex: 'A6A6B2', manufacturer: 'BELL TEXTRON CANADA LTD', model: '407', aircraftType: '6', serial: '56459', year: '2025', lastActionDate: '20260112' },
  { registration: 'N256AA', owner: 'ALF IX LLC', icaoHex: 'A26DC9', manufacturer: 'PIPER AIRCRAFT INC', model: 'PA-44-180', aircraftType: '5', serial: null, year: null, lastActionDate: null },
  { registration: 'N73103', owner: 'BFL AVIATION LLC', icaoHex: 'A9D136', manufacturer: 'CESSNA', model: '172M', aircraftType: '4', serial: null, year: null, lastActionDate: null },
];

describe('Network Graph FAA identity reconciliation', () => {
  it('changes N528AM from the stale Cessna label to a Bell 407 and retains the original details', () => {
    const result = applyRegistryIdentities(graph, identities);
    const aircraft = result.nodes.find(node => node.id === 'N528AM')!;
    assert.equal(aircraft.label, 'BELL TEXTRON CANADA LTD 407 (N528AM)');
    assert.equal(aircraft.metadata.faa_owner, 'AIR METHODS LLC');
    assert.equal(aircraft.metadata.faa_icao_hex, 'A6A6B2');
    assert.equal(aircraft.metadata.previous_graph_label, 'Cessna 172 (N528AM)');
    assert.equal(aircraft.metadata.previous_graph_model, '172S');
    assert.equal(aircraft.metadata.note, 'Retained investigation note');
    assert.deepEqual(result.edges, graph.edges);
  });

  it('changes N256AA to its registered Piper PA-44-180 identity', () => {
    const result = applyRegistryIdentities(graph, identities);
    const aircraft = result.nodes.find(node => node.id === 'N256AA')!;
    assert.equal(aircraft.label, 'PIPER AIRCRAFT INC PA-44-180 (N256AA)');
    assert.equal(aircraft.metadata.model, 'PA-44-180');
  });

  it('keeps a correct Cessna 172M label and its descriptive suffix', () => {
    const result = applyRegistryIdentities(graph, identities);
    const aircraft = result.nodes.find(node => node.id === 'N73103')!;
    assert.equal(aircraft.label, 'CESSNA 172M (N73103) — Surveillance Pattern');
    assert.equal(aircraft.metadata.previous_graph_label, 'Cessna 172M (N73103) — Surveillance Pattern');
  });
});
