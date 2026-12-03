import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, expand, map, reduce, takeWhile } from 'rxjs';

/** Where a task stands: planned, delivered and waiting for its review, or confirmed. */
export type TaskStatus = 'PENDING' | 'DELIVERED' | 'COMPLETED';

/** A task, as poi answers with it. Its code is its activity's, followed by its number. */
export interface Task {
  code: string;
  description: string;
  kind: string;
  status: TaskStatus;
  responsibleId: string | null;
  submissionId: string | null;
  /** The day its delivery was carried out, ISO; null while pending. */
  executionDate: string | null;
}

interface TasksPage {
  content: Task[];
  totalPages: number;
  actualPage: number;
}

/** The largest page poi answers with. */
const PAGE_SIZE = 100;

/** poi's tasks, through the BFF. */
@Service()
export class TasksApi {
  private readonly http = inject(HttpClient);

  /** @returns every task, page after page until poi has none left */
  all(): Observable<Task[]> {
    return this.page(0).pipe(
      expand((page) => this.page(page.actualPage + 1)),
      takeWhile((page) => page.actualPage < page.totalPages - 1, true),
      map((page) => page.content),
      reduce((tasks, content) => tasks.concat(content), [] as Task[]),
    );
  }

  private page(page: number): Observable<TasksPage> {
    const params = new HttpParams()
      .set('page', page)
      .set('size', PAGE_SIZE)
      .set('sort', 'code')
      .set('direction', 'asc');
    return this.http.get<TasksPage>('/api/poi/tasks', { params });
  }
}
