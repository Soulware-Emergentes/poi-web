import { describe, expect, it } from 'vitest';
import { type Cell, type WorkbookSheet, planTemplate, readPlanWorkbook } from './plan-workbook';

const HEADER: Cell[] = [
  '#',
  'Objective',
  'Objective description',
  'Activity',
  'Activity description',
  'Unit',
  'Target',
];

function workbook(
  activities: Cell[][],
  plan: Cell[][] = [
    ['Code', '2025-2030'],
    ['Name', 'Plan 2025-2030'],
    ['Description', 'Plan operativo institucional'],
  ],
): WorkbookSheet[] {
  return [
    { sheet: 'Plan', data: plan },
    { sheet: 'Activities', data: [HEADER, ...activities] },
  ];
}

describe('readPlanWorkbook', () => {
  it('reads objectives by number and their activities in row order', () => {
    const reading = readPlanWorkbook(
      workbook([
        [
          2,
          'Fortalecimiento',
          'Organizaciones',
          'Talleres',
          'Talleres con productores',
          'Taller',
          12,
        ],
        [1, 'Monitoreo', 'Beneficiarios', 'Seguimiento', 'Visitas', 'Visita', 120],
        [1, null, null, 'Insumos', 'Entrega de insumos', 'Kit', '300'],
      ]),
    );

    expect(reading).toEqual({
      plan: {
        code: '2025-2030',
        name: 'Plan 2025-2030',
        description: 'Plan operativo institucional',
        objectives: [
          {
            name: 'Monitoreo',
            description: 'Beneficiarios',
            activities: [
              {
                name: 'Seguimiento',
                description: 'Visitas',
                measurementUnit: 'Visita',
                target: 120,
              },
              {
                name: 'Insumos',
                description: 'Entrega de insumos',
                measurementUnit: 'Kit',
                target: 300,
              },
            ],
          },
          {
            name: 'Fortalecimiento',
            description: 'Organizaciones',
            activities: [
              {
                name: 'Talleres',
                description: 'Talleres con productores',
                measurementUnit: 'Taller',
                target: 12,
              },
            ],
          },
        ],
      },
    });
  });

  it('skips empty rows', () => {
    const reading = readPlanWorkbook(
      workbook([[null, '', null], [1, 'O', 'D', 'A', 'D', 'U', 1], []]),
    );

    expect('plan' in reading).toBe(true);
  });

  it('reports every problem with the row it is on', () => {
    const reading = readPlanWorkbook(
      workbook(
        [
          [1, 'Monitoreo', 'Beneficiarios', '', 'Visitas', 'Visita', 0],
          [1, 'Otro nombre', '', 'Insumos', 'Entrega', '', 2.5],
          [3, '', '', 'Talleres', 'Talleres', 'Taller', 4],
          ['uno', 'X', 'Y', 'Z', 'W', 'V', 1],
        ],
        [
          ['Code', '2030-2025'],
          ['Name', ''],
          ['Description', 'Plan'],
        ],
      ),
    );

    expect(reading).toEqual({
      problems: [
        { key: 'planCode', sheet: 'plan', row: 1, params: { value: '2030-2025' } },
        { key: 'planName', sheet: 'plan', row: 2 },
        { key: 'activityName', sheet: 'activities', row: 2 },
        { key: 'target', sheet: 'activities', row: 2, params: { value: '0' } },
        {
          key: 'objectiveMismatch',
          sheet: 'activities',
          row: 3,
          params: { number: 1, firstRow: 2 },
        },
        { key: 'measurementUnit', sheet: 'activities', row: 3 },
        { key: 'target', sheet: 'activities', row: 3, params: { value: '2.5' } },
        { key: 'objectiveName', sheet: 'activities', row: 4, params: { number: 3 } },
        { key: 'objectiveDescription', sheet: 'activities', row: 4, params: { number: 3 } },
        { key: 'objectiveNumber', sheet: 'activities', row: 5, params: { value: 'uno' } },
        { key: 'objectiveGap', sheet: 'activities', params: { number: 2 } },
      ],
    });
  });

  it('needs at least one activity', () => {
    expect(readPlanWorkbook(workbook([]))).toEqual({
      problems: [{ key: 'noActivities', sheet: 'activities' }],
    });
  });

  it('needs both sheets', () => {
    expect(readPlanWorkbook([{ sheet: 'Plan', data: [] }])).toEqual({
      problems: [{ key: 'missingSheets' }],
    });
  });

  it('reads its own template', () => {
    const template = planTemplate({
      planSheet: 'Plan',
      activitiesSheet: 'Activities',
      code: 'Code',
      name: 'Name',
      description: 'Description',
      columns: HEADER as string[],
      sample: {
        plan: ['2027-2027', 'POI 2027', 'Plan operativo institucional 2027'],
        activities: [[1, 'Objetivo', 'Descripción', 'Actividad', 'Descripción', 'Visita', 10]],
      },
    });

    expect('plan' in readPlanWorkbook(template)).toBe(true);
  });
});
