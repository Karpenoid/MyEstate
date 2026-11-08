/** General types */
export interface Address {
  street: string;
  city: string;
  state: string;
  zipcode?: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface TopAnswer {
  id: string;
  city: string;
  price: string;
  reason: string;
}

export interface NYInfoSources {
  summeryS: string[];
  trendS: string[];
  tendenciesS: string[];
}

/** ------------- */
export interface EstateProps extends Omit<ApiEstate, "address" | "imgSrc"> {
  photo: string;
  street: Address["street"];
  city: Address["city"];
  state: Address["state"];
}

export interface ApiEstate {
  id: string;
  price: string;
  beds: number;
  baths: number;
  area: number | string;
  homeStatus: string;
  imgSrc: string;
  address: Address;
  // Optional data
  homeType?: string;
  marketingStatus?: string;
  livingArea?: number;
  taxAssessedValue?: number;
  latLong?: Coordinates;
  zipcode?: string;
  daysOnZillow?: number;
  zestimate?: number;
  detailUrl?: string;
  unformattedPrice?: number;
  lotAreaValue?: number;
  lotAreaUnit?: string;
}

export interface MarketAnalysis {
  summary: string;
  trend: string;
  topPicks: TopAnswer[];
}

export interface SoloEstateAnalysis {
  summary: string;
  exterior: string;
  advantages: string;
  disadvantages: string;
  conclusion: string;
}

export interface NYInfoType extends Pick<SoloEstateAnalysis, "summary" | "conclusion"> {
  trend: string;
  tendencies: string;
  sources: NYInfoSources[];
}

export interface GemType extends Pick<NYInfoType, "summary" | "conclusion" | "sources"> {
  topPicks?: TopAnswer[];
}
