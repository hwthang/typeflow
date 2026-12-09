import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/typing/pages/typing-page/typing-page.component').then(
        (m) => m.TypingPageComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
