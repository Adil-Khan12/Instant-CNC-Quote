import { Component, DestroyRef, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CatalogueResponse } from '../../core/models/quote-api.model';
import { QuoteApiService } from '../../core/services/quote-api.service';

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

@Component({
  selector: 'app-quote-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './quote-form.component.html',
  styleUrl: './quote-form.component.scss',
})
export class QuoteFormComponent {
  private readonly quoteApi = inject(QuoteApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly catalogue = signal<CatalogueResponse | null>(null);
  readonly loading = signal(false);
  readonly catalogueError = signal<string | null>(null);
  readonly inputsAreValid = signal(false);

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

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.inputsAreValid.set(false));
  }

  ngOnInit(): void {
    this.loadCatalogue();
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

  validateInputs(): void {
    this.form.markAllAsTouched();
    this.inputsAreValid.set(this.form.valid);
  }

  fieldError(control: AbstractControl, label: string): string | null {
    if (!control.touched) {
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
}
