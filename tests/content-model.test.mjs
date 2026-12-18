import test from 'node:test';
import assert from 'node:assert/strict';
import { validateContent, validateSiteContent } from '../scripts/content-model.mjs';
import { pageMetadata } from '../scripts/page-metadata.mjs';
import { contentUrl, selectFeatured, validateStories } from '../scripts/work-gallery.mjs';
import { pageDependencies } from '../scripts/publication.mjs';

const image = { image: 'work/example/photo', alt: 'A forged sculpture', caption: 'Finished work.' };
const images = { [image.image]: { width: 1600, height: 1200, widths: [320, 640, 1600] } };
const project = { file: 'src/pieces/renamed.md', kind: 'project', data: { id: 'example', title: 'Example', summary: 'A sculpture', permalink: '/work/different-route/', order: 1, cover: image.image, gallery: [image] } };
const model = { images, featured: [{ project: 'example', image: image.image }], currentWork: { intro: 'On the bench', photos: [] } };

test('repository content passes preflight, including actual generated image files', () => {
  assert.doesNotThrow(() => validateSiteContent());
});

test('validation reports file and field for bad metadata, missing assets and broken relationships', () => {
  assert.doesNotThrow(() => validateContent([project], model));
  const invalid = structuredClone(project);
  invalid.data.gallery[0].altt = 'A misspelled field';
  invalid.data.gallery[0].alt = '';
  invalid.data.cover = 'missing';
  invalid.data.order = 'first';
  invalid.data.summmary = 'Typo';
  assert.throws(() => validateContent([invalid], model, () => false), error => {
    for (const text of ['renamed.md.gallery[0].altt', 'renamed.md.gallery[0].alt', 'renamed.md.cover', 'renamed.md.order', 'renamed.md.summmary']) assert.ok(error.message.includes(text), text);
    return true;
  });
  assert.throws(() => validateContent([project], model, () => false), /missing generated asset/);
  assert.throws(() => validateContent([project, { ...project, file: 'duplicate.md' }], model), /duplicates/);
  assert.throws(() => validateContent([project, { file: 'alias.njk', kind: 'page', data: { title: 'Alias', description: 'Alias', permalink: '/work/different-route/index.html' } }], model), /permalink: duplicates/);
  assert.throws(() => validateContent([project], { ...model, currentWork: { intro: 'On the bench', images: {} } }), /unknown field/);
  assert.throws(() => validateContent([project], { ...model, featured: [{ project: 'missing', image: image.image }] }), /unknown project/);
  assert.throws(() => validateContent([project], { ...model, currentWork: { intro: 'On the bench', photos: [{ image: image.image }] } }), /photos\[0\].alt/);
});

test('stable references survive filenames and route changes and enforce story ownership', () => {
  const item = { fileSlug: 'renamed-file', url: project.data.permalink, data: project.data };
  assert.equal(contentUrl('example', [item]), '/work/different-route/');
  assert.equal(selectFeatured(model.featured, [item], images)[0].url, '/work/different-route/');
  const story = { fileSlug: 'renamed-story', url: '/notes/sculpture/', data: { id: 'making-example', project: 'example', title: 'Making it', description: 'The process' } };
  const linked = structuredClone(item);
  linked.data.gallery[0].story = 'making-example';
  assert.equal(contentUrl('making-example', [story]), '/notes/sculpture/');
  assert.doesNotThrow(() => validateStories([linked], [story]));
  const other = { fileSlug: 'other', url: '/other/', data: { id: 'other', gallery: [] } };
  assert.throws(() => validateStories([linked, other], [{ ...story, data: { ...story.data, project: 'other' } }]), /does not belong/);
  const record = { file: 'story.md', kind: 'story', data: { ...story.data, permalink: story.url } };
  assert.doesNotThrow(() => validateContent([{ ...project, data: linked.data }, record], model));
  assert.throws(() => validateContent([{ ...project, data: linked.data }, { ...record, data: { ...record.data, project: 'unknown' } }], model), /story belongs to another project/);
});

test('metadata derives descriptions, browser titles and cover images with explicit overrides', () => {
  const site = { name: 'Three Paw Forge' };
  const defaults = pageMetadata(project.data, site, images);
  assert.equal(defaults.title, 'Example — Three Paw Forge');
  assert.equal(defaults.description, 'A sculpture');
  assert.equal(defaults.image.src, '/images/work/example/photo-1600.jpg');
  const overridden = pageMetadata({ ...project.data, browserTitle: 'Custom title', description: 'Search description', previewImage: { ...image, alt: 'A different context' } }, site, images);
  assert.equal(overridden.title, 'Custom title');
  assert.equal(overridden.description, 'Search description');
  assert.equal(overridden.image.alt, 'A different context');
  assert.equal(pageMetadata({ title: 'About Three Paw Forge', description: 'About' }, site, images).title, 'About Three Paw Forge');
});

test('Git publication dependencies follow extracted prose and contextual image data', async () => {
  const home = await pageDependencies('src/index.njk', '');
  for (const path of ['src/_data/editorial.js', 'src/_content/homeMaker.md', 'src/_content/homeIntro.md', 'src/_data/home.json', 'scripts/page-metadata.mjs']) assert.ok(home.includes(path), path);
  assert.ok(!home.includes('assets/source/work/wip'));
  assert.ok(!home.includes('src/_content/aboutIntro.md'));
  const about = await pageDependencies('src/about/index.njk', '');
  for (const path of ['src/_data/about.json', 'src/_content/aboutIntro.md', 'src/_content/aboutName.md', 'src/_content/aboutBackground.md', 'src/_content/aboutOrigins.md']) assert.ok(about.includes(path), path);
});
