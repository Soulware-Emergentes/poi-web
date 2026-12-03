import type { PlanRegistration } from './plans-api';

/** A cell as read from a spreadsheet. */
export type Cell = string | number | boolean | Date | null | undefined;

/** A sheet as read from a spreadsheet: its name and its rows, top first. */
export interface WorkbookSheet {
  sheet: string;
  data: Cell[][];
}

/** Why a workbook is not a plan, by translation key, where it was found and what to say about it. */
export interface WorkbookProblem {
  key: string;
  /** The spreadsheet row it is on, counted as the spreadsheet counts them; absent for the whole file. */
  row?: number;
  sheet?: 'plan' | 'activities';
  params?: Record<string, string | number>;
}

export type WorkbookReading = { plan: PlanRegistration } | { problems: WorkbookProblem[] };

/** The first sheet: labels in column A, values in column B, one row each, in this order. */
const PLAN_ROWS = { code: 0, name: 1, description: 2 } as const;

/** The second sheet: one row per activity under a header row, in these columns. */
const COLUMN = {
  objectiveNumber: 0,
  objectiveName: 1,
  objectiveDescription: 2,
  activityName: 3,
  activityDescription: 4,
  measurementUnit: 5,
  target: 6,
} as const;

const PLAN_CODE = /^(\d{4})-(\d{4})$/;

/**
 * Reads an approved plan from the workbook management fills in from the template: the plan on the
 * first sheet, its activities on the second, each naming the objective it pursues by number.
 *
 * Rows with the same objective number belong to one objective, numbered in that order, and its
 * activities keep the order of their rows. An objective's name and description go on its first row,
 * and later rows may leave them blank or repeat them unchanged. Sheets are found by position, so a
 * translated template reads the same.
 *
 * @returns the plan to register, or every problem found, by row, so all can be fixed at once
 */
export function readPlanWorkbook(sheets: WorkbookSheet[]): WorkbookReading {
  const [planSheet, activitiesSheet] = sheets;
  if (!planSheet || !activitiesSheet) {
    return { problems: [{ key: 'missingSheets' }] };
  }
  const problems: WorkbookProblem[] = [];

  const planValue = (row: number): string => text(planSheet.data[row]?.[1]);
  const code = planValue(PLAN_ROWS.code);
  const codeMatch = PLAN_CODE.exec(code);
  if (!codeMatch || Number(codeMatch[2]) < Number(codeMatch[1])) {
    problems.push({
      key: 'planCode',
      sheet: 'plan',
      row: PLAN_ROWS.code + 1,
      params: { value: code },
    });
  }
  const name = planValue(PLAN_ROWS.name);
  if (!name) {
    problems.push({ key: 'planName', sheet: 'plan', row: PLAN_ROWS.name + 1 });
  }
  const description = planValue(PLAN_ROWS.description);
  if (!description) {
    problems.push({ key: 'planDescription', sheet: 'plan', row: PLAN_ROWS.description + 1 });
  }

  const objectives = new Map<
    number,
    PlanRegistration['objectives'][number] & { firstRow: number }
  >();
  activitiesSheet.data.slice(1).forEach((cells, index) => {
    const row = index + 2;
    if (cells.every((cell) => text(cell) === '')) {
      return;
    }
    const problem = (key: string, params?: WorkbookProblem['params']): void => {
      problems.push({ key, sheet: 'activities', row, ...(params ? { params } : {}) });
    };

    const number = wholeNumber(cells[COLUMN.objectiveNumber]);
    if (number === null || number < 1) {
      problem('objectiveNumber', { value: text(cells[COLUMN.objectiveNumber]) });
      return;
    }
    const objectiveName = text(cells[COLUMN.objectiveName]);
    const objectiveDescription = text(cells[COLUMN.objectiveDescription]);
    let objective = objectives.get(number);
    if (!objective) {
      if (!objectiveName) {
        problem('objectiveName', { number });
      }
      if (!objectiveDescription) {
        problem('objectiveDescription', { number });
      }
      objective = {
        name: objectiveName,
        description: objectiveDescription,
        activities: [],
        firstRow: row,
      };
      objectives.set(number, objective);
    } else {
      const differs =
        (objectiveName !== '' && objectiveName !== objective.name) ||
        (objectiveDescription !== '' && objectiveDescription !== objective.description);
      if (differs) {
        problem('objectiveMismatch', { number, firstRow: objective.firstRow });
      }
    }

    const activityName = text(cells[COLUMN.activityName]);
    const activityDescription = text(cells[COLUMN.activityDescription]);
    const measurementUnit = text(cells[COLUMN.measurementUnit]);
    const target = wholeNumber(cells[COLUMN.target]);
    if (!activityName) {
      problem('activityName');
    }
    if (!activityDescription) {
      problem('activityDescription');
    }
    if (!measurementUnit) {
      problem('measurementUnit');
    }
    if (target === null || target < 1) {
      problem('target', { value: text(cells[COLUMN.target]) });
    }
    objective.activities.push({
      name: activityName,
      description: activityDescription,
      measurementUnit,
      target: target ?? 0,
    });
  });

  if (objectives.size === 0) {
    problems.push({ key: 'noActivities', sheet: 'activities' });
  }
  for (let number = 1; number <= Math.max(0, ...objectives.keys()); number++) {
    if (!objectives.has(number)) {
      problems.push({ key: 'objectiveGap', sheet: 'activities', params: { number } });
    }
  }

  if (problems.length) {
    return { problems };
  }
  return {
    plan: {
      code,
      name,
      description,
      objectives: [...objectives.entries()]
        .sort(([left], [right]) => left - right)
        .map(([, { name, description, activities }]) => ({ name, description, activities })),
    },
  };
}

/** What a template's labels say, in the language it is downloaded in. */
export interface TemplateLabels {
  planSheet: string;
  activitiesSheet: string;
  code: string;
  name: string;
  description: string;
  columns: string[];
  sample: { plan: [string, string, string]; activities: Cell[][] };
}

/** @returns the template's sheets: the plan's three labelled rows, and the activities' header and samples */
export function planTemplate(labels: TemplateLabels): WorkbookSheet[] {
  return [
    {
      sheet: labels.planSheet,
      data: [
        [labels.code, labels.sample.plan[0]],
        [labels.name, labels.sample.plan[1]],
        [labels.description, labels.sample.plan[2]],
      ],
    },
    { sheet: labels.activitiesSheet, data: [labels.columns, ...labels.sample.activities] },
  ];
}

function text(cell: Cell): string {
  if (cell === null || cell === undefined) {
    return '';
  }
  return (cell instanceof Date ? cell.toISOString() : String(cell)).trim();
}

/** @returns the cell as a whole number, null when it holds anything else */
function wholeNumber(cell: Cell): number | null {
  const value = typeof cell === 'number' ? cell : Number(text(cell).replace(/\s/g, ''));
  return text(cell) !== '' && Number.isInteger(value) ? value : null;
}
