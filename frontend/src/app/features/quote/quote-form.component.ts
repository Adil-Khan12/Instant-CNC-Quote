import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  EMPTY,
  filter,
  map,
  merge,
  Observable,
  of,
  share,
  Subject,
  switchMap,
  tap,
} from 'rxjs';

import {
  ApiErrorField,
  CatalogueResponse,
  QuoteOption,
  QuoteRequest,
  QuoteResponse,
} from '../../core/models/quote-api.model';
import { QuoteApiService } from '../../core/services/quote-api.service';
import { BreakdownComponent } from './components/breakdown/breakdown.component';
import { LeadTimeCardsComponent } from './components/lead-time-cards/lead-time-cards.component';

type QuoteControlName = 'material' | 'quantity' | 'length' | 'width' | 'height';

type QuoteState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; response: QuoteResponse }
  | { status: 'error'; message: string; retryable: boolean };

type QuoteCommand = {
  source: 'form' | 'retry';
  request: QuoteRequest;
} | null;

const API_FIELD_CONTROLS: Readonly<Record<string, QuoteControlName>> = {
  material: 'material',
  quantity: 'quantity',
  'dimensionsMm.length': 'length',
  'dimensionsMm.width': 'width',
  'dimensionsMm.height': 'height',
};

const positiveNumberValidator: ValidatorFn = (control: AbstractControl) => {
  const value: unknown = control.value;
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? null
    : { positiveNumber: true };
};

const integerValidator: ValidatorFn = (control: AbstractControl) => {
  const value: unknown = control.value;
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return typeof value === 'number' && Number.isInteger(value)
    ? null
    : { integer: true };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function areQuoteRequestsEqual(
  first: QuoteRequest,
  second: QuoteRequest,
): boolean {
  return (
    first.material === second.material &&
    first.quantity === second.quantity &&
    first.dimensionsMm.length === second.dimensionsMm.length &&
    first.dimensionsMm.width === second.dimensionsMm.width &&
    first.dimensionsMm.height === second.dimensionsMm.height
  );
}

function areCommandsEqual(
  previous: QuoteCommand,
  current: QuoteCommand,
): boolean {
  if (previous === null || current === null) {
    return previous === current;
  }
  if (previous.source === 'retry' || current.source === 'retry') {
    return false;
  }
  return areQuoteRequestsEqual(previous.request, current.request);
}

@Component({
  selector: 'app-quote-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    BreakdownComponent,
    LeadTimeCardsComponent,
  ],
  templateUrl: './quote-form.component.html',
  styleUrl: './quote-form.component.scss',
})
export class QuoteFormComponent {
  private readonly quoteApi = inject(QuoteApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly retryRequests = new Subject<QuoteRequest>();

  readonly catalogue = signal<CatalogueResponse | null>(null);
  readonly loading = signal(false);
  readonly catalogueError = signal<string | null>(null);
  readonly quoteState = signal<QuoteState>({ status: 'idle' });
  readonly selectedLeadTimeCode = signal('standard');
  readonly serverFieldErrors =
    signal<Partial<Record<QuoteControlName, string[]>>>({});

  readonly selectedQuote = computed(() => {
    const state = this.quoteState();
    if (state.status !== 'success') {
      return null;
    }
    return (
      state.response.quotes.find(
        (option) => option.leadTime.code === this.selectedLeadTimeCode(),
      ) ?? null
    );
  });

  readonly form = new FormGroup({
    material: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    quantity: new FormControl<number | null>(null, {
      validators: [
        Validators.required,
        positiveNumberValidator,
        integerValidator,
      ],
    }),
    length: new FormControl<number | null>(null, {
      validators: [Validators.required, positiveNumberValidator],
    }),
    width: new FormControl<number | null>(null, {
      validators: [Validators.required, positiveNumberValidator],
    }),
    height: new FormControl<number | null>(null, {
      validators: [Validators.required, positiveNumberValidator],
    }),
  });

  ngOnInit(): void {
    this.loadCatalogue();
    this.connectQuotePipeline();
  }

  loadCatalogue(): void {
    this.loading.set(true);
    this.catalogueError.set(null);

    this.quoteApi
      .getCatalogue()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (catalogue) => {
          this.catalogue.set(catalogue);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.catalogueError.set(
            'Could not load quote options. Check your connection and try again.',
          );
        },
      });
  }

  retryQuote(): void {
    const request = this.toQuoteRequest();
    if (request) {
      this.retryRequests.next(request);
    }
  }

  selectLeadTime(code: string): void {
    this.selectedLeadTimeCode.set(code);
  }

  fieldError(
    controlName: QuoteControlName,
    label: string,
  ): string | null {
    const serverMessages = this.serverFieldErrors()[controlName];
    if (serverMessages?.length) {
      return serverMessages.join(' ');
    }

    const control = this.form.controls[controlName];
    if (!control.touched && !control.dirty) {
      return null;
    }
    if (control.hasError('required')) {
      return `${label} is required.`;
    }
    if (control.hasError('positiveNumber')) {
      return `${label} must be greater than 0.`;
    }
    if (control.hasError('integer')) {
      return `${label} must be a whole number.`;
    }
    return null;
  }

  private connectQuotePipeline(): void {
    const formChanges$ = this.form.valueChanges.pipe(
      tap(() => {
        this.serverFieldErrors.set({});
        this.quoteState.set({ status: 'idle' });
      }),
      share(),
    );

    const invalidations$ = formChanges$.pipe(map(() => null));
    const debouncedRequests$ = formChanges$.pipe(
      debounceTime(300),
      filter(() => this.form.valid),
      map(() => this.toQuoteRequest()),
      filter((request): request is QuoteRequest => request !== null),
      map((request): QuoteCommand => ({ source: 'form', request })),
    );
    const retries$ = this.retryRequests.pipe(
      map((request): QuoteCommand => ({ source: 'retry', request })),
    );

    merge(invalidations$, debouncedRequests$, retries$)
      .pipe(
        distinctUntilChanged(areCommandsEqual),
        // switchMap cancels the previous HTTP observable so stale prices cannot win a race.
        switchMap((command) =>
          command ? this.requestQuote(command.request) : EMPTY,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) => this.quoteState.set(state));
  }

  private toQuoteRequest(): QuoteRequest | null {
    if (!this.form.valid) {
      return null;
    }

    const { material, quantity, length, width, height } =
      this.form.getRawValue();
    if (
      quantity === null ||
      length === null ||
      width === null ||
      height === null
    ) {
      return null;
    }

    return {
      material,
      quantity,
      dimensionsMm: { length, width, height },
    };
  }

  private requestQuote(request: QuoteRequest): Observable<QuoteState> {
    this.quoteState.set({ status: 'loading' });
    return this.quoteApi.createQuote(request).pipe(
      map((response) => {
        this.ensureSelectedLeadTime(response);
        return { status: 'success', response } as const;
      }),
      catchError((error: unknown) => of(this.handleQuoteError(error))),
    );
  }

  private ensureSelectedLeadTime(response: QuoteResponse): void {
    const availableOptions = response.quotes;
    if (
      availableOptions.some(
        (option) => option.leadTime.code === this.selectedLeadTimeCode(),
      )
    ) {
      return;
    }

    const fallback =
      availableOptions.find((option) => option.leadTime.code === 'standard') ??
      availableOptions[0];
    if (fallback) {
      this.selectedLeadTimeCode.set(fallback.leadTime.code);
    }
  }

  private handleQuoteError(error: unknown): QuoteState {
    const apiError = this.readApiError(error);
    if (error instanceof HttpErrorResponse && error.status === 422 && apiError) {
      const fieldErrors: Partial<Record<QuoteControlName, string[]>> = {};
      let hasUnmappedField = false;

      for (const field of apiError.fields) {
        const controlName = API_FIELD_CONTROLS[field.field];
        if (!controlName) {
          hasUnmappedField = true;
          continue;
        }
        fieldErrors[controlName] ??= [];
        fieldErrors[controlName]?.push(field.message);
      }

      this.serverFieldErrors.set(fieldErrors);
      if (!hasUnmappedField && Object.keys(fieldErrors).length > 0) {
        return { status: 'idle' };
      }
    }

    return {
      status: 'error',
      message: apiError?.message ?? this.fallbackErrorMessage(error),
      retryable: true,
    };
  }

  private readApiError(
    error: unknown,
  ): { message: string; fields: ApiErrorField[] } | null {
    if (!(error instanceof HttpErrorResponse)) {
      return null;
    }

    const body: unknown = error.error;
    if (!isRecord(body) || !isRecord(body['error'])) {
      return null;
    }

    const envelope = body['error'];
    const message = envelope['message'];
    const fields = envelope['fields'];
    if (typeof message !== 'string' || !Array.isArray(fields)) {
      return null;
    }

    const validFields: ApiErrorField[] = [];
    for (const field of fields) {
      if (
        !isRecord(field) ||
        typeof field['field'] !== 'string' ||
        typeof field['code'] !== 'string' ||
        typeof field['message'] !== 'string'
      ) {
        return null;
      }
      validFields.push({
        field: field['field'],
        code: field['code'],
        message: field['message'],
      });
    }

    return { message, fields: validFields };
  }

  private fallbackErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 0) {
      return 'Could not reach the quote service. Check your connection and retry.';
    }
    return 'Could not calculate a quote. Please retry.';
  }
}
