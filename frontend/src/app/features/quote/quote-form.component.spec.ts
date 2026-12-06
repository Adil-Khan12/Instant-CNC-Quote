import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { finalize, Observable, of, Subject, throwError } from 'rxjs';

import {
  CatalogueResponse,
  QuoteRequest,
  QuoteResponse,
} from '../../core/models/quote-api.model';
import { QuoteApiService } from '../../core/services/quote-api.service';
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
  let catalogueResponse$: Observable<CatalogueResponse>;
  let createQuoteHandler: (request: QuoteRequest) => Observable<QuoteResponse>;
  let quoteRequests: QuoteRequest[];
  let fixture: ComponentFixture<QuoteFormComponent>;
  let component: QuoteFormComponent;

  beforeEach(async () => {
    catalogueResponse$ = of(CATALOGUE);
    createQuoteHandler = () => of(QUOTE_RESPONSE);
    quoteRequests = [];
    const serviceStub = {
      getCatalogue: () => catalogueResponse$,
      createQuote: (request: QuoteRequest) => {
        quoteRequests.push(request);
        return createQuoteHandler(request);
      },
    };

    await TestBed.configureTestingModule({
      imports: [QuoteFormComponent],
      providers: [{ provide: QuoteApiService, useValue: serviceStub }],
    }).compileComponents();
  });

  function createForm(): void {
    fixture = TestBed.createComponent(QuoteFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function setValidForm(quantity = 25): void {
    component.form.setValue({
      material: 'aluminium-6061',
      quantity,
      length: 50,
      width: 40,
      height: 20,
    });
    fixture.detectChanges();
  }

  async function waitForDebounce(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 350));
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

  it('shows a loading state while the catalogue request is pending', () => {
    const subject = new Subject<CatalogueResponse>();
    catalogueResponse$ = subject;
    createForm();

    expect(fixture.nativeElement.textContent).toContain(
      'Loading quote options...',
    );

    subject.next(CATALOGUE);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#material')).toBeTruthy();
  });

  it('shows an actionable error and can retry a failed catalogue request', () => {
    catalogueResponse$ = throwError(() => new Error('API unavailable'));
    createForm();

    expect(fixture.nativeElement.textContent).toContain(
      'Check your connection and try again.',
    );

    catalogueResponse$ = of(CATALOGUE);
    const retry = fixture.nativeElement.querySelector(
      'button[type="button"]',
    ) as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#material')).toBeTruthy();
  });

  it('requests pricing after valid changes and renders API amounts unchanged', async () => {
    createForm();
    setValidForm();

    expect(component.quoteState().status).toBe('idle');
    expect(fixture.nativeElement.textContent).not.toContain('338.00');
    await waitForDebounce();

    expect(quoteRequests).toEqual([
      {
        material: 'aluminium-6061',
        quantity: 25,
        dimensionsMm: { length: 50, width: 40, height: 20 },
      },
    ]);
    expect(component.quoteState().status).toBe('success');
    expect(fixture.nativeElement.textContent).toContain('Total: USD 338.00');
    expect(fixture.nativeElement.textContent).toContain(
      'Unit price: USD 13.52',
    );
    expect(fixture.nativeElement.textContent).toContain('2026-12-11');
    expect(fixture.nativeElement.textContent).toContain('Parts subtotal');
    expect(fixture.nativeElement.textContent).toContain('-32.00');
    expect(
      fixture.nativeElement.querySelectorAll('.lead-time-card').length,
    ).toBe(3);
    expect(
      fixture.nativeElement.querySelector(
        '.lead-time-card[aria-pressed="true"]',
      ).textContent,
    ).toContain('Standard');
  });

  it('does not request a debounced quote if the form becomes invalid', async () => {
    createForm();
    setValidForm();
    await new Promise((resolve) => setTimeout(resolve, 100));
    component.form.controls.quantity.setValue(null);
    fixture.detectChanges();
    await waitForDebounce();

    expect(quoteRequests).toEqual([]);
    expect(component.quoteState().status).toBe('idle');
  });

  it('hides and cancels an in-flight quote as soon as the form becomes invalid', async () => {
    const responseSubject = new Subject<QuoteResponse>();
    let cancelled = false;
    createQuoteHandler = () =>
      responseSubject.pipe(finalize(() => (cancelled = true)));
    createForm();
    setValidForm();
    await waitForDebounce();

    expect(component.quoteState().status).toBe('loading');
    component.form.controls.quantity.setValue(null);
    fixture.detectChanges();

    expect(component.quoteState().status).toBe('idle');
    expect(cancelled).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('338.00');

    responseSubject.next(QUOTE_RESPONSE);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('338.00');
  });

  it('does not let an older response replace the price for newer inputs', async () => {
    const olderResponse = new Subject<QuoteResponse>();
    const newerResponse = new Subject<QuoteResponse>();
    let attempts = 0;
    createQuoteHandler = () => {
      attempts += 1;
      return attempts === 1 ? olderResponse : newerResponse;
    };
    createForm();
    setValidForm();
    await waitForDebounce();
    expect(attempts).toBe(1);

    component.form.controls.quantity.setValue(26);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('338.00');
    await waitForDebounce();
    expect(attempts).toBe(2);

    const latestResponse: QuoteResponse = {
      ...QUOTE_RESPONSE,
      quotes: QUOTE_RESPONSE.quotes.map((option) =>
        option.leadTime.code === 'standard'
          ? { ...option, total: '399.99', unitPrice: '16.00' }
          : option,
      ),
    };
    newerResponse.next(latestResponse);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Total: USD 399.99');

    olderResponse.next(QUOTE_RESPONSE);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Total: USD 399.99');
    expect(fixture.nativeElement.textContent).not.toContain('Total: USD 338.00');
  });

  it('maps API field errors to controls and clears them on edit', async () => {
    createQuoteHandler = () =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: {
              error: {
                code: 'validation_error',
                message: 'Length must be at most 400 mm',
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
          }),
      );
    createForm();
    component.form.setValue({
      material: 'aluminium-6061',
      quantity: 25,
      length: 401,
      width: 40,
      height: 20,
    });
    fixture.detectChanges();
    await waitForDebounce();

    expect(fixture.nativeElement.textContent).toContain(
      'Length must be at most 400 mm',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Height must be at most 150 mm',
    );
    expect(
      fixture.nativeElement.querySelector('.quote-error'),
    ).toBeNull();

    component.form.controls.length.setValue(402);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(
      'Length must be at most 400 mm',
    );
  });

  it('shows a retry banner for network errors and retries immediately', async () => {
    let attempts = 0;
    createQuoteHandler = () => {
      attempts += 1;
      return attempts === 1
        ? throwError(() => new HttpErrorResponse({ status: 0 }))
        : of(QUOTE_RESPONSE);
    };
    createForm();
    setValidForm();
    await waitForDebounce();

    expect(fixture.nativeElement.textContent).toContain(
      'Could not reach the quote service.',
    );
    const retry = fixture.nativeElement.querySelector(
      '.quote-error button',
    ) as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();

    expect(attempts).toBe(2);
    expect(component.quoteState().status).toBe('success');
  });

  it('shows a retry banner for server errors and clears it on edit', async () => {
    createQuoteHandler = () =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: {
              error: {
                code: 'internal_error',
                message: 'Unexpected server error',
                fields: [],
              },
            },
          }),
      );
    createForm();
    setValidForm();
    await waitForDebounce();

    expect(fixture.nativeElement.textContent).toContain(
      'Unexpected server error',
    );
    expect(
      fixture.nativeElement.querySelector('.quote-error button'),
    ).toBeTruthy();

    component.form.controls.quantity.setValue(26);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(
      'Unexpected server error',
    );
  });

  it('shows a retry banner when a validation field is unmapped', async () => {
    createQuoteHandler = () =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: {
              error: {
                code: 'validation_error',
                message: 'A new validation rule failed',
                fields: [
                  {
                    field: 'dimensionsMm.diagonal',
                    code: 'invalid',
                    message: 'The diagonal is invalid',
                  },
                ],
              },
            },
          }),
      );
    createForm();
    setValidForm();
    await waitForDebounce();

    expect(fixture.nativeElement.textContent).toContain(
      'A new validation rule failed',
    );
    expect(
      fixture.nativeElement.querySelector('.quote-error button'),
    ).toBeTruthy();
  });

  it('keeps the selected lead time across repricing', async () => {
    createForm();
    setValidForm();
    await waitForDebounce();

    const expedited = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.lead-time-card',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Expedited'));
    expect(expedited).toBeTruthy();
    expedited?.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Expedited breakdown',
    );

    component.form.controls.quantity.setValue(26);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('507.00');
    await waitForDebounce();

    const selectedCard = fixture.nativeElement.querySelector(
      '.lead-time-card[aria-pressed="true"]',
    ) as HTMLButtonElement;
    expect(selectedCard.textContent).toContain('Expedited');
    expect(fixture.nativeElement.textContent).toContain(
      'Expedited breakdown',
    );
  });

  it('keeps size validation on the API while enforcing basic input rules', () => {
    createForm();
    component.form.setValue({
      material: 'aluminium-6061',
      quantity: 3,
      length: 401,
      width: 40,
      height: 151,
    });
    fixture.detectChanges();

    expect(component.form.valid).toBe(true);
    expect(quoteRequests).toEqual([]);
  });

  it('shows actionable required, positive-number, and integer validation messages', () => {
    createForm();
    component.form.markAllAsTouched();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Material is required.');
    expect(fixture.nativeElement.textContent).toContain('Quantity is required.');

    component.form.controls.material.setValue('aluminium-6061');
    component.form.controls.quantity.setValue(0);
    component.form.controls.length.setValue(-1);
    component.form.controls.width.setValue(40);
    component.form.controls.height.setValue(20);
    component.form.markAllAsTouched();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Quantity must be greater than 0.',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Length must be greater than 0.',
    );

    component.form.controls.quantity.setValue(2.5);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Quantity must be a whole number.',
    );
  });
});
