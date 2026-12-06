import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  ComponentFixture,
  fakeAsync,
  TestBed,
  tick,
} from '@angular/core/testing';

import {
  CatalogueResponse,
  QuoteResponse,
} from '../../core/models/quote-api.model';
import { QuoteFormComponent } from './quote-form.component';

const CATALOGUE: CatalogueResponse = {
  materials: [
    { code: 'aluminium-6061', name: 'Aluminium 6061' },
    { code: 'stainless-304', name: 'Stainless Steel 304' },
  ],
  maxSize: { length: 400, width: 400, height: 150 },
  leadTimes: [
    { code: 'economy', label: 'Economy', days: 10 },
    { code: 'standard', label: 'Standard', days: 5 },
    { code: 'expedited', label: 'Expedited', days: 2 },
  ],
  discountTiers: [
    { minQuantity: 1, maxQuantity: 9, discountPercent: '0' },
  ],
};

const QUOTE_RESPONSE: QuoteResponse = {
  currency: 'USD',
  quotes: [
    {
      leadTime: { code: 'economy', label: 'Economy', days: 10 },
      estimatedDelivery: '2026-12-16',
      lines: [
        { code: 'volume', label: 'Volume', amount: '40 cm³', kind: 'info' },
        {
          code: 'per_part_cost',
          label: 'Per-part cost',
          amount: '12.80',
          kind: 'info',
        },
        {
          code: 'parts_subtotal',
          label: 'Parts subtotal',
          amount: '320.00',
          kind: 'charge',
        },
        {
          code: 'quantity_discount',
          label: 'Quantity discount',
          amount: '-32.00',
          kind: 'charge',
        },
        {
          code: 'setup_fee',
          label: 'Setup fee',
          amount: '50.00',
          kind: 'charge',
        },
        {
          code: 'lead_time_adjustment',
          label: 'Lead time adjustment',
          amount: '-33.80',
          kind: 'charge',
        },
      ],
      total: '304.20',
      unitPrice: '12.17',
    },
    {
      leadTime: { code: 'standard', label: 'Standard', days: 5 },
      estimatedDelivery: '2026-12-11',
      lines: [
        { code: 'volume', label: 'Volume', amount: '40 cm³', kind: 'info' },
        {
          code: 'per_part_cost',
          label: 'Per-part cost',
          amount: '12.80',
          kind: 'info',
        },
        {
          code: 'parts_subtotal',
          label: 'Parts subtotal',
          amount: '320.00',
          kind: 'charge',
        },
        {
          code: 'quantity_discount',
          label: 'Quantity discount',
          amount: '-32.00',
          kind: 'charge',
        },
        {
          code: 'setup_fee',
          label: 'Setup fee',
          amount: '50.00',
          kind: 'charge',
        },
        {
          code: 'lead_time_adjustment',
          label: 'Lead time adjustment',
          amount: '0.00',
          kind: 'charge',
        },
      ],
      total: '338.00',
      unitPrice: '13.52',
    },
    {
      leadTime: { code: 'expedited', label: 'Expedited', days: 2 },
      estimatedDelivery: '2026-12-08',
      lines: [
        { code: 'volume', label: 'Volume', amount: '40 cm³', kind: 'info' },
        {
          code: 'per_part_cost',
          label: 'Per-part cost',
          amount: '12.80',
          kind: 'info',
        },
        {
          code: 'parts_subtotal',
          label: 'Parts subtotal',
          amount: '320.00',
          kind: 'charge',
        },
        {
          code: 'quantity_discount',
          label: 'Quantity discount',
          amount: '-32.00',
          kind: 'charge',
        },
        {
          code: 'setup_fee',
          label: 'Setup fee',
          amount: '50.00',
          kind: 'charge',
        },
        {
          code: 'lead_time_adjustment',
          label: 'Lead time adjustment',
          amount: '169.00',
          kind: 'charge',
        },
      ],
      total: '507.00',
      unitPrice: '20.28',
    },
  ],
};

describe('QuoteFormComponent', () => {
  let httpTestingController: HttpTestingController;
  let fixture: ComponentFixture<QuoteFormComponent>;
  let component: QuoteFormComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuoteFormComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify({ ignoreCancelled: true });
  });

  function createForm(flushCatalogue = true): void {
    fixture = TestBed.createComponent(QuoteFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    if (flushCatalogue) {
      httpTestingController.expectOne('/api/catalogue').flush(CATALOGUE);
      fixture.detectChanges();
    }
  }

  function itFakeAsync(name: string, testBody: () => void): void {
    it(name, () => {
      const zone = (
        globalThis as typeof globalThis & {
          Zone: {
            current: {
              fork(spec: object): { run(callback: () => void): void };
            };
            ProxyZoneSpec: new () => object;
          };
        }
      ).Zone;
      zone.current
        .fork(new zone.ProxyZoneSpec())
        .run(fakeAsync(testBody));
    });
  }

  function setValidForm(quantity = 25, length = 50): void {
    component.form.setValue({
      material: 'aluminium-6061',
      quantity,
      length,
      width: 40,
      height: 20,
    });
    fixture.detectChanges();
  }

  it('loads material options and the max-size hint from the catalogue', () => {
    createForm();

    const select = fixture.nativeElement.querySelector(
      '#material',
    ) as HTMLSelectElement;
    const values = Array.from(select.options).map((option) => option.value);

    expect(values).toEqual([
      '',
      'aluminium-6061',
      'stainless-304',
    ]);
    expect(fixture.nativeElement.textContent).toContain(
      'Maximum part size: 400 x 400 x 150 mm.',
    );
  });

  it('shows and clears the catalogue loading state', () => {
    createForm(false);

    expect(fixture.nativeElement.textContent).toContain(
      'Loading quote options...',
    );

    httpTestingController.expectOne('/api/catalogue').flush(CATALOGUE);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#material')).toBeTruthy();
  });

  it('shows an actionable error and can retry a failed catalogue request', () => {
    createForm(false);
    httpTestingController.expectOne('/api/catalogue').flush(
      { error: { code: 'internal_error', message: 'Unavailable', fields: [] } },
      { status: 500, statusText: 'Server Error' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Check your connection and try again.',
    );

    const retry = fixture.nativeElement.querySelector(
      'button[type="button"]',
    ) as HTMLButtonElement;
    retry.click();
    httpTestingController.expectOne('/api/catalogue').flush(CATALOGUE);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#material')).toBeTruthy();
  });

  itFakeAsync('shows required and non-positive validation messages without requesting an invalid quote', () => {
    createForm();
    component.form.markAllAsTouched();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Material is required.');
    expect(fixture.nativeElement.textContent).toContain('Quantity is required.');

    component.form.setValue({
      material: 'aluminium-6061',
      quantity: 0,
      length: -1,
      width: 40,
      height: 20,
    });
    component.form.markAllAsTouched();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Quantity must be greater than 0.',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Length must be greater than 0.',
    );
    tick(300);
    httpTestingController.expectNone('/api/quotes');
  });

  itFakeAsync('debounces rapid valid edits into exactly one request', () => {
    createForm();
    setValidForm(10);
    tick(100);
    component.form.controls.quantity.setValue(20);
    tick(100);
    component.form.controls.quantity.setValue(25);
    fixture.detectChanges();
    tick(299);
    httpTestingController.expectNone('/api/quotes');
    tick(1);

    const quoteRequest = httpTestingController.expectOne('/api/quotes');
    expect(quoteRequest.request.method).toBe('POST');
    expect(quoteRequest.request.body).toEqual({
      material: 'aluminium-6061',
      quantity: 25,
      dimensionsMm: { length: 50, width: 40, height: 20 },
    });
    quoteRequest.flush(QUOTE_RESPONSE);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Total: USD 338.00');
    httpTestingController.expectNone('/api/quotes');
  });

  itFakeAsync('cancels the older request so a later response cannot overwrite current prices', () => {
    createForm();
    setValidForm(25);
    tick(300);
    const requestA = httpTestingController.expectOne('/api/quotes');

    component.form.controls.quantity.setValue(26);
    fixture.detectChanges();
    expect(requestA.cancelled).toBe(true);
    tick(300);
    const requestB = httpTestingController.expectOne('/api/quotes');
    expect(requestB.request.body).toEqual({
      material: 'aluminium-6061',
      quantity: 26,
      dimensionsMm: { length: 50, width: 40, height: 20 },
    });

    const latestResponse: QuoteResponse = {
      ...QUOTE_RESPONSE,
      quotes: QUOTE_RESPONSE.quotes.map((option) =>
        option.leadTime.code === 'standard'
          ? { ...option, total: '399.99', unitPrice: '16.00' }
          : option,
      ),
    };
    requestB.flush(latestResponse);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Total: USD 399.99');

    expect(() => requestA.flush(QUOTE_RESPONSE)).toThrow();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Total: USD 399.99');
    expect(fixture.nativeElement.textContent).not.toContain('Total: USD 338.00');
  });

  itFakeAsync('renders three lead-time cards and changes the breakdown when selected', () => {
    createForm();
    setValidForm();
    tick(300);
    httpTestingController.expectOne('/api/quotes').flush(QUOTE_RESPONSE);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelectorAll('.lead-time-card').length,
    ).toBe(3);
    const expedited = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.lead-time-card',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Expedited'));
    expedited?.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Expedited breakdown',
    );
    expect(fixture.nativeElement.textContent).toContain('169.00');

    component.form.controls.quantity.setValue(26);
    tick(300);
    httpTestingController.expectOne('/api/quotes').flush(QUOTE_RESPONSE);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Expedited breakdown',
    );
  });

  itFakeAsync('maps 422 field messages to their corresponding controls', () => {
    createForm();
    setValidForm(25, 401);
    tick(300);
    httpTestingController.expectOne('/api/quotes').flush(
      {
        error: {
          code: 'validation_error',
          message: 'Part dimensions exceed the maximum size',
          fields: [
            {
              field: 'dimensionsMm.length',
              code: 'exceeds_max',
              message: 'Length must be at most 400 mm',
            },
            {
              field: 'dimensionsMm.height',
              code: 'exceeds_max',
              message: 'Height must be at most 150 mm',
            },
          ],
        },
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('#length + .field-error').textContent,
    ).toContain('Length must be at most 400 mm');
    expect(
      fixture.nativeElement.querySelector('#height + .field-error').textContent,
    ).toContain('Height must be at most 150 mm');
    expect(fixture.nativeElement.querySelector('.quote-error')).toBeNull();
  });

  itFakeAsync('shows a 500 banner with Retry and retries successfully', () => {
    createForm();
    setValidForm();
    tick(300);
    httpTestingController.expectOne('/api/quotes').flush(
      {
        error: {
          code: 'internal_error',
          message: 'Unexpected server error',
          fields: [],
        },
      },
      { status: 500, statusText: 'Server Error' },
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Unexpected server error',
    );

    (fixture.nativeElement.querySelector(
      '.quote-error button',
    ) as HTMLButtonElement).click();
    const retryRequest = httpTestingController.expectOne('/api/quotes');
    retryRequest.flush(QUOTE_RESPONSE);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Total: USD 338.00');
  });

  itFakeAsync('shows a retry banner for network errors', () => {
    createForm();
    setValidForm();
    tick(300);
    httpTestingController
      .expectOne('/api/quotes')
      .error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Could not reach the quote service.',
    );
    expect(
      fixture.nativeElement.querySelector('.quote-error button'),
    ).toBeTruthy();
  });

  itFakeAsync('shows loading while the quote request is pending', () => {
    createForm();
    setValidForm();
    tick(300);
    const quoteRequest = httpTestingController.expectOne('/api/quotes');
    fixture.detectChanges();

    expect(component.quoteState().status).toBe('loading');
    expect(fixture.nativeElement.textContent).toContain(
      'Calculating your quote...',
    );
    expect(fixture.nativeElement.querySelector('.lead-time-card')).toBeNull();

    quoteRequest.flush(QUOTE_RESPONSE);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Total: USD 338.00');
  });
});
