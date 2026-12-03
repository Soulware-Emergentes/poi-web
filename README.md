# poi-web

poi's web application: planners register the approved operational plans, and planners, analysts and
administrators read them. A person signs in through poi-bff, its backend for frontend, and calls poi's
API through it; the browser holds only the BFF's session cookie.

| View | Who | What |
| --- | --- | --- |
| `/plans` | planner, analyst, admin | Every plan, whole: its objectives and their activities, with each activity's unit and target, and what is complete. |
| `/plans/register` | planner, admin | Registers an approved plan from a workbook. The template is downloaded here; the filled-in file is read in the browser and shown as the plan poi will store, or as every problem found by row, before anything is sent. |
| `/choose-role` | anyone holding several roles | Picks the role to act as, or switches it, signing in again as it. |

## The plan workbook

An `.xlsx` with two sheets, found by position, so a translated template reads the same:

1. **Plan**: labels in column A, values in column B: the code (the years the plan spans, such as
   `2025-2030`), the name and the description.
2. **Activities**: a header row, then one row per activity: objective number, objective name,
   objective description, activity name, activity description, measurement unit, target.

Rows with the same objective number belong to one objective; its name and description go on its first
row and may be left blank, or repeated unchanged, on the rest. Objectives are numbered from 1 without
gaps, and activities keep the order of their rows: poi gives the codes in that order. Targets are whole
numbers greater than 0.

## Running it

Staff, poi and poi-bff run first (8082, 8083, 8091). Then:

```bash
bun install
bun run start
```

and open `http://localhost:4201/`. `ng serve` proxies `/bff` and `/api` to poi-bff (`proxy.conf.json`),
so the session cookie belongs to the SPA's own origin.

## Tests

```bash
bun run test --watch=false
```
