import { Component } from '@angular/core';

import { QuoteFormComponent } from './features/quote/quote-form.component';

@Component({
  selector: 'app-root',
  imports: [QuoteFormComponent],
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
}
