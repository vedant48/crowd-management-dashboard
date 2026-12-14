export interface Zone {
  zoneId: string;
  name: string;
  securityLevel: 'high' | 'medium' | 'low';
}

export interface Site {
  siteId: string;
  name: string;
  city: string;
  country: string;
  timezone: string;
  zones: Zone[];
}

export interface OccupancyBucket {
  utc: number;
  local: string;
  avg: number;
}

export interface DemographicBucket {
  utc: number;
  local: string;
  male: number;
  female: number;
}

export interface SeriesResponse<T> {
  siteId: string;
  fromUtc: number;
  toUtc: number;
  timezone: string;
  buckets: T[];
}

export interface FootfallResponse {
  siteId: string;
  fromUtc: number;
  toUtc: number;
  footfall: number;
}

export interface DwellResponse {
  siteId: string;
  fromUtc: number;
  toUtc: number;
  avgDwellMinutes: number;
  dwellRecords: number;
}

export interface EntryExitRecord {
  personId: string;
  personName: string;
  gender?: 'male' | 'female' | string | null;
  zoneId: string;
  zoneName: string;
  severity: 'high' | 'medium' | 'low' | string;
  entryUtc: number;
  entryLocal: string;
  exitUtc: number | null;
  exitLocal: string | null;
  dwellMinutes: number | null;
}

export interface EntryExitResponse {
  siteId: string;
  fromUtc: number;
  toUtc: number;
  pageSize: number;
  pageNumber: number;
  totalRecords: number;
  totalPages: number;
  records: EntryExitRecord[];
}

export type Severity = 'high' | 'medium' | 'low';

/** Normalised shape for anything the socket sends us. */
export interface LiveAlert {
  id: string;
  action: 'entry' | 'exit';
  personName: string;
  zoneName: string;
  siteName: string;
  severity: Severity;
  at: number;
}
