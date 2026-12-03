import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Roles } from './roles';

/**
 * Lets in only someone acting as a role poi-web serves; anyone else is told they hold none. Runs
 * after the identity guard, so the person is signed in.
 */
export const roleGuard: CanActivateFn = () =>
  inject(Roles).isServed() || inject(Router).parseUrl('/no-access');

/** Sends on to the app someone acting as a role poi-web serves, who has nothing to be told here. */
export const noRoleGuard: CanActivateFn = () =>
  !inject(Roles).isServed() || inject(Router).parseUrl('/');
