# Editing content

The site remains a static Eleventy site. Edit content and selections, then run
`npm test` and `npm run build` using the Node version in `.nvmrc`. The build
validates content before rendering, reporting the source file and field for
invalid records, references, routes or missing generated images.

## Projects

Each gallery lives in `src/pieces/<filename>.md`:

```yaml
---
id: example
permalink: /work/example/
title: Example
summary: A short description for project cards and RSS.
# Optional: defaults to summary in search and social metadata.
description: A different description for search results.
order: 3
cover: work/example/finished
gallery:
  - image: work/example/finished
    alt: Describe what the photograph shows.
    caption: Tell the reader something about it.
    fit: contain
---
The story of the work, in Markdown.
```

Keep `id` stable when renaming files or changing routes: homepage selections and
stories reference this ID. Existing public URLs should normally remain stable.
`order` sorts the work index; ties sort by ID. Gallery array order controls the
sequence of photographs. A cover must be one of the gallery images.

Optional `intro` and `introItalic` control the introductory line. The visible title
is separate from the browser title: the latter adds the site name unless already
present. `browserTitle` overrides it. Social previews use the cover by default;
an optional `previewImage: { image: ..., alt: ... }` selects a different photograph.

## Photographs

Originals live under `assets/source/`. Generate responsive JPEG and WebP assets
with `python3 scripts/optimise-images.py --group work` (or `patch` / `all`). This
requires Pillow and, for HEIC originals, `heif-convert`. The command updates
`assets/images.json` and `public/images/`; review those changes together.

Reference images by manifest key, without an extension or size. Work images use
namespaced keys such as `work/solringen/IMG_4664`; existing portraits and Patch
images retain their original keys such as `patch-portrait` and `IMG_0464`.

Do not hand-maintain URLs, dimensions, formats or srcsets in content. These come
from the generated manifest. Alt text and captions describe this particular use
of the photograph; they belong with the content, not in the generated manifest.
Gallery entries require both. Standalone portraits and social previews require
alt text; a displayed portrait caption is also required on Patch's page.

`fit` defaults to `cover`; use `contain` to show the entire photograph.
`focalPoint` optionally sets two percentages, such as `"45% 30%"`. Layouts own
responsive sizes and loading priority.

## Homepage selections

`src/_data/featuredWork.json` is an ordered list of project IDs and gallery images.
Optional `title`, `caption`, `fit` and `focalPoint` override the gallery presentation
on the homepage only. Multiple photographs from the same project are supported.

`src/_data/currentWork.json` contains an introduction and an ordered `photos`
array. Each photo has `image`, `alt`, `caption`, and optional framing fields.
Importing an image, including into `work/wip/`, does **not** publish it. Add it to
this array to display it; remove it to stop displaying it. Use `photos: []` to hide
the workbench section. Existing project photographs can be selected here too.

## Pages and prose

Longer homepage and About copy is in `src/_content/*.md`, rendered through the
`editorial` data module. Those files are content fragments, not standalone pages.
Their filenames are referenced by the layouts; retain them when editing prose.
They support Markdown links and paragraphs; raw HTML is escaped.

Contextual image selections are in `src/_data/home.json`, `about.json` and
`notFoundImage.json`. Patch's biography and gallery remain together in
`src/about/patch/index.md`. FAQs live in `src/_data/faq.json`: each has `question`
and Markdown `answer`, plus an optional paired `url` and `linkLabel` for an
existing page. Site name, production URL, email and navigation are in `site.json`.

## Optional stories

There are currently no standalone story entries. To add one, create a Markdown
file under `src/stories/` with a stable `id`, an explicit `permalink`, `title`,
`description` (or `summary`) and `project` containing its parent project ID.
The directory supplies its layout. The body is Markdown; `gallery` is optional.

To link a gallery photograph to a story, set its `story` to the story's ID and
optionally add `storyLabel`. The build checks that the story belongs to the same
project. Links and the story's back link resolve from records' actual permalinks,
so they do not depend on filenames or an assumed URL pattern.

## Publication dates and compatibility pages

Dates remain derived entirely from Git. First publication follows the page file's
history, including detected renames and the existing legacy HTML fallback. Last
update includes changes to the page and its relevant templates, prose, data,
images and build dependencies, regardless of whether a change was editorial or
technical. Local uncommitted edits do not invent new dates; uncommitted new pages
have no publication date. No dedicated content timestamps are maintained.

The RSS feed continues to identify galleries by URL and use their latest Git
update. The sitemap uses the generated public pages. Existing compatibility pages,
such as `/work/bells/`, retain their URLs and are excluded from project collections.
