import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

/** An activity of a plan, as poi answers with it. */
export interface Activity {
  id: string;
  code: string;
  name: string;
  description: string;
  measurementUnit: string;
  target: number;
  completed: boolean;
}

/** An objective of a plan, with the activities it is pursued through. */
export interface Objective {
  id: string;
  code: string;
  name: string;
  description: string;
  completed: boolean;
  activities: Activity[];
}

/** An operational plan, whole. */
export interface Plan {
  id: string;
  code: string;
  name: string;
  description: string;
  completed: boolean;
  objectives: Objective[];
}

/** An approved plan to register, whole: poi numbers its objectives and activities in this order. */
export interface PlanRegistration {
  code: string;
  name: string;
  description: string;
  objectives: {
    name: string;
    description: string;
    activities: { name: string; description: string; measurementUnit: string; target: number }[];
  }[];
}

/** poi's plans, through the BFF. */
@Service()
export class PlansApi {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/poi/plans';

  /** @returns every plan, whole, each level by code */
  plans(): Observable<Plan[]> {
    return this.http.get<{ plans: Plan[] }>(this.api).pipe(map((response) => response.plans));
  }

  /** @returns the registered plan, as poi stored it */
  register(plan: PlanRegistration): Observable<Plan> {
    return this.http.post<Plan>(this.api, plan);
  }
}
