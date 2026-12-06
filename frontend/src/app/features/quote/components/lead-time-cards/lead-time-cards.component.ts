import { Component, input, output } from '@angular/core';

import { QuoteOption } from '../../../../core/models/quote-api.model';

@Component({
  selector: 'app-lead-time-cards',
  standalone: true,
  templateUrl: './lead-time-cards.component.html',
  styleUrl: './lead-time-cards.component.scss',
})
export class LeadTimeCardsComponent {
  readonly options = input.required<QuoteOption[]>();
  readonly selectedCode = input.required<string>();
  readonly selectedCodeChange = output<string>();
}
