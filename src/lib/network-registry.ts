import type { StoredNetwork } from './network-graph';

export type RegistryIdentity = {
  registration: string;
  owner: string | null;
  icaoHex: string | null;
  manufacturer: string | null;
  model: string | null;
  aircraftType: string | null;
  serial: string | null;
  year: string | null;
  lastActionDate: string | null;
};

const text = (value: string | null) => value?.trim() || null;

/** Align graph identity labels to the current FAA registry without rewriting stored evidence. */
export function applyRegistryIdentities(graph: StoredNetwork, identities: RegistryIdentity[]): StoredNetwork {
  const byRegistration = new Map(identities.map(identity => [identity.registration.trim().toUpperCase(), identity]));
  return {
    ...graph,
    nodes: graph.nodes.map(node => {
      const identity = byRegistration.get(node.id.trim().toUpperCase());
      if (!identity) return node;

      const manufacturer = text(identity.manufacturer);
      const model = text(identity.model);
      const owner = text(identity.owner);
      const icaoHex = text(identity.icaoHex);
      const aircraftType = text(identity.aircraftType);
      const serial = text(identity.serial);
      const year = text(identity.year);
      const lastActionDate = text(identity.lastActionDate);
      const registryName = [manufacturer, model].filter(Boolean).join(' ');
      const suffix = node.label.match(/\)\s+(—\s+.*)$/)?.[1];
      const label = registryName ? `${registryName} (${identity.registration.toUpperCase()})${suffix ? ` ${suffix}` : ''}` : node.label;
      const previousModel = text(node.metadata.model ?? null);
      const metadata = { ...node.metadata };

      if (owner) metadata.faa_owner = owner;
      if (icaoHex) metadata.faa_icao_hex = icaoHex;
      if (aircraftType) metadata.faa_type_aircraft_code = aircraftType;
      if (serial) metadata.faa_serial = serial;
      if (year) metadata.faa_year = year;
      if (lastActionDate) metadata.faa_last_action_date = lastActionDate;
      metadata.identity_source = 'Current FAA registry; original graph relationships are unchanged';
      if (model) {
        metadata.model = model;
        if (previousModel && previousModel.toUpperCase() !== model.toUpperCase()) metadata.previous_graph_model = previousModel;
      }
      if (label !== node.label) {
        metadata.previous_graph_label = node.label;
        metadata.identity_check = 'Label aligned to the current FAA registry; the previous graph label is retained for review';
      } else {
        metadata.identity_check = 'Current FAA registry identity checked';
      }
      return { ...node, label, metadata };
    }),
  };
}
