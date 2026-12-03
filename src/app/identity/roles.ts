import { Service, computed, inject } from '@angular/core';
import { Session } from './session';

/**
 * The roles poi-web serves. A member, the role every person
 * holds in poi, only has tasks planned for them, which they see in sgt's app instead.
 */
export const POI_ROLES: readonly string[] = ['planner', 'analyst', 'admin'];

/**
 * The signed-in person's roles in poi, as staff put them in the access token. {@link active} is the
 * role they act as, the widest they hold, which the BFF asks staff for; {@link eligible} is every
 * role their groups hold here.
 */
@Service()
export class Roles {
  private readonly session = inject(Session);
  private readonly claims = computed(() => this.session.accessTokenClaims() ?? {});

  readonly active = computed(() => strings(this.claims()['roles'])[0] ?? null);
  readonly eligible = computed(() => strings(this.claims()['eligible_roles']));
  /** Whether the person acts as a role poi-web serves. */
  readonly isServed = computed(() => POI_ROLES.includes(this.active() ?? ''));
  /** A planner registers plans; an admin does anything in poi. */
  readonly canRegisterPlans = computed(() => ['planner', 'admin'].includes(this.active() ?? ''));
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}
