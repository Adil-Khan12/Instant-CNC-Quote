import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import {
  CatalogueResponse,
  QuoteRequest,
  QuoteResponse,
} from '../models/quote-api.model';

@Injectable({ providedIn: 'root' })
export class QuoteApiService {
  private readonly http = inject(HttpClient);

  getCatalogue(): Observable<CatalogueResponse> {
    return this.http.get<CatalogueResponse>('/api/catalogue');
  }

  createQuote(request: QuoteRequest): Observable<QuoteResponse> {
    return this.http.post<QuoteResponse>('/api/quotes', request);
  }
}
