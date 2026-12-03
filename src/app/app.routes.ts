import { Routes } from '@angular/router';
import { identityGuard } from './identity/identity.guard';
import { noRoleGuard, plannerGuard, roleGuard } from './identity/role.guard';

export const routes: Routes = [
  {
    path: 'welcome',
    canActivate: [identityGuard({ whenSignedIn: 'leave' })],
    loadComponent: () => import('./identity/welcome').then((m) => m.Welcome),
  },
  {
    path: 'signing-in',
    loadComponent: () => import('./identity/signing-in').then((m) => m.SigningIn),
  },
  {
    path: 'signing-out',
    loadComponent: () => import('./identity/signing-out').then((m) => m.SigningOut),
  },
  {
    path: 'sign-in-failed',
    loadComponent: () => import('./identity/sign-in-failed').then((m) => m.SignInFailed),
  },
  {
    path: 'no-access',
    canActivate: [identityGuard({ whenSignedIn: 'pass' }), noRoleGuard],
    loadComponent: () => import('./identity/no-access').then((m) => m.NoAccess),
  },
  {
    path: '',
    canActivate: [identityGuard({ whenSignedIn: 'pass' }), roleGuard],
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'plans',
        loadComponent: () => import('./plans/plan-tree').then((m) => m.PlanTree),
      },
      {
        path: 'plans/register',
        canActivate: [plannerGuard],
        loadComponent: () => import('./plans/register-plan').then((m) => m.RegisterPlan),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
