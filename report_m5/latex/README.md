# M5 report in LaTeX — sections 2.3.2 and 2.4.2

Report sections of M5 (Dang Vo Minh Nhut), in the same template as the team's
Assignment 1 report (HCMUT header and footer, English, Computer Modern).

| File | Content |
| --- | --- |
| `sections/2_3_2_sp_report_job_applications.tex` | 2.3.2 — Procedure 2, `sp_report_job_applications` |
| `sections/2_4_2_fn_employer_recruitment_budget.tex` | 2.4.2 — Function 2, `fn_employer_recruitment_budget` |
| `m5_preamble.tex` | Packages and the `m5sql` code style used by both sections |
| `images/` | BK logo, two screenshots of the 3.3 screen |
| `main.tex` | Stand-alone document (title page, contents, both sections) |
| `../M5_report_2.3.2_2.4.2.pdf` | Compiled preview of `main.tex` |

All numbers in the tables were taken from real runs on MySQL 8.4 with the seed data
and the M5 test scripts (`database/tests/m5_*.sql`).

## Open it on Overleaf

1. Overleaf → **New Project → Upload Project** → choose `report_m5/m5_overleaf.zip`
   (or zip this `latex/` folder).
2. Compiler: **pdfLaTeX** (Overleaf default), XeLaTeX or LuaLaTeX. All three were
   tested: 14 pages, no errors, no missing Vietnamese characters. With XeLaTeX or
   LuaLaTeX, Vietnamese text can also be copied correctly out of the PDF.
3. Main document: `main.tex`.

## Merge into the team's report

1. Copy `m5_preamble.tex`, `sections/` and the two `images/ui_*.png` files into the
   team project.
2. In the team's preamble, after `\documentclass`, add:

   ```latex
   \usepackage{iftex}
   \ifPDFTeX
     \usepackage[utf8]{inputenc}
     \usepackage[T5]{fontenc}            % pdfLaTeX: Vietnamese glyphs (vntex)
   \else
     \usepackage{fontspec}               % XeLaTeX / LuaLaTeX: Unicode font
   \fi
   \usepackage[vietnamese,english]{babel}% English captions, Vietnamese glyphs
   \input{m5_preamble}
   ```

   The code listings contain Vietnamese error messages, so the document needs one of
   these two set-ups. If the team template already loads `vietnam`/`babel` with
   Vietnamese, keep its own lines and only add `\input{m5_preamble}`.
   With pdfLaTeX, do not load `lmodern`: it has no T5 (Vietnamese) fonts and the
   compilation stops with "TeX capacity exceeded".
3. Where the sections belong:

   ```latex
   % inside 2.3 (after 2.3.1, Procedure 1)
   \input{sections/2_3_2_sp_report_job_applications}
   % inside 2.4 (after 2.4.1, Function 1)
   \input{sections/2_4_2_fn_employer_recruitment_budget}
   ```

   Each file starts with `\subsubsection{...}`, so it becomes 2.3.2 / 2.4.2 when it
   follows 2.3.1 / 2.4.1.

`m5_preamble.tex` lets long identifiers break after `_` and keeps tables and figures
where they are written (`[H]`, package `float`). Labels are prefixed with `m5-` to
avoid clashes with other sections.

## Compile locally

```bash
cd report_m5/latex
latexmk -pdf main.tex
```
