/**
 * The fictional airlines that fly into Menara KUL.
 * code      = 3-letter ICAO-style code, used in callsigns on screen: LKS214
 * telephony = the name said on the radio:                          LANGKASUKA 214
 * weight    = how often it shows up in a schedule (the home airline flies the most)
 */
export type Airline = { code: string; telephony: string; name: string; weight: number };

export const AIRLINES: Airline[] = [
  { code: 'LKS', telephony: 'LANGKASUKA', name: 'Langkasuka Air', weight: 4 },
  { code: 'SLT', telephony: 'SELAT', name: 'Selat Airways', weight: 3 },
  { code: 'RMB', telephony: 'RIMBA', name: 'Rimba Connect', weight: 2 },
  { code: 'TRX', telephony: 'TERATAI', name: 'Teratai Express', weight: 2 },
];

export const airlineByCode = new Map(AIRLINES.map((a) => [a.code, a]));
