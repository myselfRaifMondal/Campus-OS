# StudyFlow — Syllabus-to-Study-Plan Generator

A polished client-side MVP that turns uploaded or pasted syllabi into:

- a daily study schedule,
- built-in learning, active recall, practice, and revision cycles,
- an interactive topic checklist,
- locally saved progress,
- and a Markdown plan export.

## Run locally

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite.

## Supported syllabus files

- PDF with selectable text
- DOCX
- TXT / MD / CSV
- Pasted text

For cleanest topic extraction, place each major topic on a new line and use headings such as `UNIT 1`, `MODULE 2`, or `CHAPTER 3`.

## MVP notes

This version intentionally uses a fully client-side architecture: the syllabus and study plan remain in the browser, and the saved plan is stored in `localStorage`. For production, replace this layer with authentication, server-side file processing, a database, and calendar/email notifications.
