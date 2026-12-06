import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { CatalogueResponse, QuoteRequest, QuoteResponse } from '../models/quote-api.model';
import { QuoteApiService } from './quote-api.service';

describe('QuoteApiService', () => {
  let service: QuoteApiService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(QuoteApiService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('gets the frontend catalogue from /api/catalogue', () => {
    const catalogue: CatalogueResponse = {
      materials: [{ code: 'aluminium-6061', name: 'Aluminium 6061' }],
      maxSize: { length: 400, width: 400, height: 150 },
      leadTimes: [{ code: 'standard', label: 'Standard', days: 5 }],
      discountTiers: [
        { minQuantity: 1, maxQuantity: 9, discountPercent: '0' },
      ],
    };

    service.getCatalogue().subscribe((response) => {
      expect(response).toEqual(catalogue);
    });

    const request = httpTestingController.expectOne('/api/catalogue');
    expect(request.request.method).toBe('GET');
    request.flush(catalogue);
  });

  it('posts quote inputs to /api/quotes', () => {
    const quoteRequest: QuoteRequest = {
      material: 'aluminium-6061',
      quantity: 25,
      dimensionsMm: { length: 50, width: 40, height: 20 },
    };
    const quoteResponse: QuoteResponse = {
      currency: 'USD',
      quotes: [],
    };

    service.createQuote(quoteRequest).subscribe((response) => {
      expect(response).toEqual(quoteResponse);
    });

    const request = httpTestingController.expectOne('/api/quotes');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(quoteRequest);
    request.flush(quoteResponse);
  });
});
