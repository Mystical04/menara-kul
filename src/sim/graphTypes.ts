/** Shapes of data/klia-graph.json (made by tools/map/build-graph.mjs). Coordinates are map virtual px. */

export type NodeKind =
  'taxi' | 'holding' | 'runway-end' | 'runway-point' | 'stand' | 'holding-spot';

export type GraphNode = {
  id: string;
  x: number;
  y: number;
  kind: NodeKind;
  name?: string;
  requires: string | null; // unlock id, or null = available in the MVP
  runway?: string; // runway nodes only
  size?: 'narrow' | 'wide' | 'jumbo'; // stands only
  nose?: 'left' | 'right' | 'up' | 'down'; // stands only
  contact?: boolean; // stands only: has a jet bridge
};

export type GraphEdge = {
  id: string;
  from: string;
  to: string;
  length: number; // virtual px
  kind: 'taxiway' | 'runway' | 'stand';
  name: string;
  oneWay: boolean; // true = only from -> to
  requires: string | null;
};

export type RunwayEndInfo = {
  name: string; // '14R'
  node: string; // the runway node at this end
  heading: 'east' | 'west'; // which way aircraft land and take off from this end
  holdingPoint?: string; // departures wait here (only on ends that can be used)
  exit?: string; // landing aircraft leave the runway by this taxiway
};

export type RunwayInfo = {
  id: string;
  name: string;
  requires: string | null;
  ends: RunwayEndInfo[];
};

export type Fix = {
  id: string;
  kind: 'entry' | 'exit' | 'waypoint' | 'final-fix' | 'holding';
  x: number;
  y: number;
  radius?: number; // holding fixes only
};

export type ArrivalRoute = {
  id: string;
  runway: string;
  end: string;
  route: string[]; // fix ids, ending at the final fix
  hold: string; // holding fix id
  missedApproach: string[]; // fix ids flown after a go-around
  threshold: string; // runway node id where the aircraft touches down
  exit: string; // taxiway the aircraft leaves the runway by after landing
  requires: string | null;
};

export type DepartureRoute = {
  id: string;
  runway: string;
  end: string;
  route: string[]; // fix ids, ending at an exit
  lineUp: string; // runway node id where take-off starts
  rollTowards: string; // runway node id at the far end
  holdingPoint: string; // graph node id where it waits before lining up
  requires: string | null;
};

export type KliaGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  runways: RunwayInfo[];
  airspace: { fixes: Fix[]; arrivals: ArrivalRoute[]; departures: DepartureRoute[] };
};
