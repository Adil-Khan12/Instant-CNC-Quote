import { Component, input } from '@angular/core';

import { QuoteOption } from '../../../../core/models/quote-api.model';

@Component({
  selector: 'app-breakdown',
  standalone: true,
  templateUrl: './breakdown.component.html',
  styleUrl: './breakdown.component.scss',
})
export class BreakdownComponent {
  readonly quote = input.required<QuoteOption>();
}
