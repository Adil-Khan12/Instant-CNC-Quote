export interface CatalogueMaterial {
  code: string;
  name: string;
}

export interface MaxSize {
  length: number;
  width: number;
  height: number;
}

export interface CatalogueLeadTime {
  code: string;
  label: string;
  days: number;
}

export interface DiscountTier {
  minQuantity: number;
  maxQuantity: number | null;
  discountPercent: string;
}

export interface CatalogueResponse {
  materials: CatalogueMaterial[];
  maxSize: MaxSize;
  leadTimes: CatalogueLeadTime[];
  discountTiers: DiscountTier[];
}

export interface DimensionsMm {
  length: number;
  width: number;
  height: number;
}

export interface QuoteRequest {
  material: string;
  quantity: number;
  dimensionsMm: DimensionsMm;
}

export interface QuoteLine {
  code: string;
  label: string;
  amount: string;
  kind: 'charge' | 'info';
}

export interface QuoteOption {
  leadTime: CatalogueLeadTime;
  estimatedDelivery: string;
  lines: QuoteLine[];
  total: string;
  unitPrice: string;
}

export interface QuoteResponse {
  currency: 'USD';
  quotes: QuoteOption[];
}

export interface ApiErrorField {
  field: string;
  code: string;
  message: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    fields: ApiErrorField[];
  };
}
