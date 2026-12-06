import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';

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
    { code: 'standard', label: 'Standard', days: 5 },
  ],
  discountTiers: [
    { minQuantity: 1, maxQuantity: 9, discountPercent: '0' },
  ],
};

const EMPTY_QUOTE_RESPONSE: QuoteResponse = { currency: 'USD', quotes: [] };

describe('QuoteFormComponent', () => {
  let catalogueResponse$: Observable<CatalogueResponse>;
  let createQuoteCalls: number;
  let fixture: ComponentFixture<QuoteFormComponent>;
  let component: QuoteFormComponent;

  beforeEach(async () => {
    catalogueResponse$ = of(CATALOGUE);
    createQuoteCalls = 0;
    const serviceStub = {
      getCatalogue: () => catalogueResponse$,
      createQuote: (_request: QuoteRequest) => {
        createQuoteCalls += 1;
        return of(EMPTY_QUOTE_RESPONSE);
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

  it('loads material options from the catalogue response', () => {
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

  it('shows actionable required and positive-number validation messages', () => {
    createForm();
    component.validateInputs();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Material is required.');
    expect(fixture.nativeElement.textContent).toContain('Quantity is required.');

    component.form.controls.material.setValue('aluminium-6061');
    component.form.controls.quantity.setValue(0);
    component.form.controls.length.setValue(-1);
    component.form.controls.width.setValue(40);
    component.form.controls.height.setValue(20);
    component.validateInputs();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Quantity must be greater than 0.',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Length must be greater than 0.',
    );
  });

  it('requires an integer quantity', () => {
    createForm();
    component.form.setValue({
      material: 'aluminium-6061',
      quantity: 2.5,
      length: 50,
      width: 40,
      height: 20,
    });
    component.validateInputs();
    fixture.detectChanges();

    expect(component.form.controls.quantity.hasError('integer')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'Quantity must be a whole number.',
    );
  });

  it('accepts basic positive numbers without doing pricing or business validation', () => {
    createForm();
    component.form.setValue({
      material: 'aluminium-6061',
      quantity: 3,
      length: 401,
      width: 40,
      height: 151,
    });
    component.validateInputs();
    fixture.detectChanges();

    expect(component.form.valid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'Quote calculation will be available in the next milestone.',
    );
    expect(fixture.nativeElement.textContent).toContain(
      'Maximum part size: 400 x 400 x 150 mm.',
    );
    expect(createQuoteCalls).toBe(0);
  });
});
