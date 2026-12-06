import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { App } from './app';
import { CatalogueResponse } from './core/models/quote-api.model';
import { QuoteApiService } from './core/services/quote-api.service';

const CATALOGUE: CatalogueResponse = {
  materials: [{ code: 'aluminium-6061', name: 'Aluminium 6061' }],
  maxSize: { length: 400, width: 400, height: 150 },
  leadTimes: [{ code: 'standard', label: 'Standard', days: 5 }],
  discountTiers: [
    { minQuantity: 1, maxQuantity: 9, discountPercent: '0' },
  ],
};

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: QuoteApiService,
          useValue: { getCatalogue: () => of(CATALOGUE) },
        },
      ],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Instant CNC Quote');
  });
});
