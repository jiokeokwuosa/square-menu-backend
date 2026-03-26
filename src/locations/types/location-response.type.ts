export interface LocationItem {
  id: string;
  name: string;
  address: string;
  timezone: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface LocationsResponse {
  data: LocationItem[];
}
