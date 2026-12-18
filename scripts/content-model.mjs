import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';
import { imagePhoto, workPhoto } from './work-gallery.mjs';

const pageFields = ['id', 'layout', 'tags', 'permalink', 'title', 'browserTitle', 'description', 'summary', 'previewImage', 'cover', 'gallery', 'order', 'intro', 'introItalic', 'heading', 'subtitle', 'portrait', 'project', 'noindex', 'eleventyExcludeFromCollections'];
const photoFields = ['image', 'alt', 'caption', 'fit', 'focalPoint', 'story', 'storyLabel'];
const identifier = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const route = /^\/(?:[a-zA-Z0-9_-]+\/)*(?:[a-zA-Z0-9_-]+\.(?:html|xml))?$/;

export function validateContent(records, { images, featured, currentWork, site, home, about, notFoundImage }, assetExists = () => true) {
  const errors = [];
  const fail = (where, message) => errors.push(`${where}: ${message}`);
  const object = (value, where, fields) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) { fail(where, 'must be an object'); return false; }
    for (const key of Object.keys(value)) if (!fields.includes(key)) fail(`${where}.${key}`, 'unknown field');
    return true;
  };
  const text = (value, where) => { if (typeof value !== 'string' || !value.trim()) fail(where, 'must be non-empty text'); };
  const optionalText = (data, fields, where) => { for (const field of fields) if (data[field] !== undefined) text(data[field], `${where}.${field}`); };
  const photo = (value, where, caption = false) => {
    if (!object(value, where, photoFields)) return;
    text(value.image, `${where}.image`);
    text(value.alt, `${where}.alt`);
    if (caption) text(value.caption, `${where}.caption`);
    optionalText(value, ['caption', 'story', 'storyLabel'], where);
    if (value.storyLabel !== undefined && !value.story) fail(`${where}.storyLabel`, 'requires a story reference');
    try {
      const asset = images[value.image];
      if (!asset || !Number.isInteger(asset.width) || asset.width <= 0 || !Number.isInteger(asset.height) || asset.height <= 0 || !Array.isArray(asset.widths) || !asset.widths.length || asset.widths.some(width => !Number.isInteger(width) || width <= 0 || width > asset.width)) throw new Error('missing or invalid image manifest entry');
      (caption ? workPhoto : imagePhoto)(value, images);
      for (const width of asset.widths) for (const format of ['jpg', 'webp']) {
        const path = `public/images/${value.image}-${width}.${format}`;
        if (!assetExists(path)) fail(where, `missing generated asset ${path}`);
      }
    } catch (error) { fail(where, error.message); }
  };
  const gallery = (data, where, required = false) => {
    if (!required && data.gallery === undefined) return;
    if (!Array.isArray(data.gallery) || (required && !data.gallery.length)) { fail(`${where}.gallery`, required ? 'must be a non-empty array' : 'must be an array'); return; }
    const seen = new Set();
    data.gallery.forEach((entry, index) => {
      photo(entry, `${where}.gallery[${index}]`, true);
      if (seen.has(entry?.image)) fail(`${where}.gallery[${index}].image`, 'duplicate gallery image');
      seen.add(entry?.image);
    });
  };
  const projects = new Map(), stories = new Map(), routes = new Map();
  for (const { file, data, kind } of records) {
    if (!object(data, file, pageFields)) continue;
    if (typeof data.permalink !== 'string' || !route.test(data.permalink)) fail(`${file}.permalink`, 'must be an absolute site route ending in /, .html or .xml');
    else {
      const output = data.permalink.endsWith('/') ? `${data.permalink}index.html` : data.permalink;
      if (routes.has(output)) fail(`${file}.permalink`, `duplicates ${routes.get(output)}`);
      routes.set(output, file);
    }
    if (data.layout === false) continue; // e.g. the RSS endpoint
    text(data.title, `${file}.title`);
    optionalText(data, ['browserTitle', 'description', 'summary', 'intro', 'heading', 'subtitle'], file);
    if (data.description === undefined && data.summary === undefined) fail(`${file}.description`, 'provide description or summary');
    for (const key of ['noindex', 'introItalic', 'eleventyExcludeFromCollections']) if (data[key] !== undefined && typeof data[key] !== 'boolean') fail(`${file}.${key}`, 'must be boolean');
    if (data.previewImage !== undefined) photo(data.previewImage, `${file}.previewImage`);
    if (data.portrait !== undefined) photo(data.portrait, `${file}.portrait`, true);
    if (data.layout === 'layouts/patch.njk') {
      for (const field of ['heading', 'subtitle']) text(data[field], `${file}.${field}`);
      if (data.portrait === undefined) fail(`${file}.portrait`, 'is required for the Patch layout');
      if (data.gallery === undefined) fail(`${file}.gallery`, 'is required for the Patch layout');
    }
    const project = kind === 'project' && !data.eleventyExcludeFromCollections;
    gallery(data, file, project);
    if (project || kind === 'story') {
      if (typeof data.id !== 'string' || !identifier.test(data.id)) fail(`${file}.id`, 'must be a stable lowercase identifier');
      const group = project ? projects : stories;
      if (group.has(data.id)) fail(`${file}.id`, `duplicates ${group.get(data.id).file}`);
      group.set(data.id, { file, data });
    }
    if (project) {
      text(data.summary, `${file}.summary`);
      if (typeof data.order !== 'number' || !Number.isFinite(data.order)) fail(`${file}.order`, 'must be a finite number');
      if (!data.gallery?.some?.(entry => entry?.image === data.cover)) fail(`${file}.cover`, 'must reference a photograph in this gallery');
    }
    if (kind === 'story') text(data.project, `${file}.project`);
  }
  for (const { file, data } of stories.values()) if (!projects.has(data.project)) fail(`${file}.project`, `unknown project ${data.project}`);
  for (const { file, data } of records) {
    if (!Array.isArray(data?.gallery)) continue;
    for (const [index, entry] of data.gallery.entries()) {
      if (!entry?.story) continue;
      const story = stories.get(entry.story);
      if (!story) fail(`${file}.gallery[${index}].story`, `unknown story ${entry.story}`);
      else if (story.data.project !== (data.project ?? data.id)) fail(`${file}.gallery[${index}].story`, 'story belongs to another project');
    }
  }
  if (!Array.isArray(featured)) fail('featuredWork.json', 'must be an array');
  else featured.forEach((entry, index) => {
    const where = `featuredWork.json[${index}]`;
    if (!object(entry, where, ['project', 'image', 'title', 'caption', 'fit', 'focalPoint'])) return;
    optionalText(entry, ['title', 'caption'], where);
    const project = projects.get(entry.project);
    const image = project?.data.gallery?.find?.(photo => photo?.image === entry.image);
    if (!project) fail(`${where}.project`, `unknown project ${entry.project}`);
    else if (!image) fail(`${where}.image`, 'must belong to the selected project');
    else photo({ ...image, ...Object.fromEntries(['fit', 'focalPoint'].filter(key => entry[key] !== undefined).map(key => [key, entry[key]])) }, where, true);
  });
  if (object(currentWork, 'currentWork.json', ['intro', 'photos'])) {
    text(currentWork.intro, 'currentWork.json.intro');
    if (!Array.isArray(currentWork.photos)) fail('currentWork.json.photos', 'must be an ordered array');
    else currentWork.photos.forEach((entry, index) => photo(entry, `currentWork.json.photos[${index}]`, true));
  }
  if (site !== undefined && object(site, 'site.json', ['name', 'url', 'email', 'navigation'])) {
    text(site.name, 'site.json.name'); text(site.email, 'site.json.email');
    try { const url = new URL(site.url); if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error(); } catch { fail('site.json.url', 'must be a public HTTPS URL'); }
    if (!Array.isArray(site.navigation)) fail('site.json.navigation', 'must be an array');
    else site.navigation.forEach((entry, index) => {
      const where = `site.json.navigation[${index}]`;
      if (!object(entry, where, ['label', 'url'])) return;
      text(entry.label, `${where}.label`);
      const output = entry.url?.endsWith('/') ? `${entry.url}index.html` : entry.url;
      if (!routes.has(output)) fail(`${where}.url`, 'must reference a page');
    });
  }
  for (const [name, data, fields] of [['home', home, ['hero', 'maker']], ['about', about, ['portrait', 'patch']]]) {
    if (data !== undefined && object(data, `${name}.json`, fields)) for (const key of fields) photo(data[key], `${name}.json.${key}`);
  }
  if (notFoundImage !== undefined) photo(notFoundImage, 'notFoundImage.json');
  if (errors.length) throw new Error(`Content validation failed:\n${errors.map(error => `- ${error}`).join('\n')}`);
}

export function validateSiteContent(root = '.') {
  const readJson = path => JSON.parse(readFileSync(join(root, path), 'utf8'));
  const records = [];
  function walk(directory) {
    for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
      if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory()) walk(file);
      else if (/\.(md|njk)$/.test(file)) {
        const source = readFileSync(join(root, file), 'utf8');
        const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
        if (!frontmatter) throw new Error(`${file}: missing YAML front matter`);
        let data;
        try { data = yaml.load(frontmatter[1]); } catch (error) { throw new Error(`${file}: ${error.message}`); }
        records.push({ file, data, kind: file.startsWith('src/pieces/') ? 'project' : file.startsWith('src/stories/') ? 'story' : 'page' });
      }
    }
  }
  walk('src');
  validateContent(records, {
    images: readJson('assets/images.json'), featured: readJson('src/_data/featuredWork.json'),
    currentWork: readJson('src/_data/currentWork.json'), site: readJson('src/_data/site.json'),
    home: readJson('src/_data/home.json'), about: readJson('src/_data/about.json'), notFoundImage: readJson('src/_data/notFoundImage.json'),
  }, path => existsSync(join(root, path)));
  // Keep missing or accidentally emptied prose from silently becoming blank sections.
  for (const key of ['aboutIntro', 'aboutName', 'aboutBackground', 'aboutOrigins', 'homeIntro', 'homeMaker']) {
    const file = `src/_content/${key}.md`;
    if (!readFileSync(join(root, file), 'utf8').trim()) throw new Error(`${file}: prose must not be empty`);
  }
  const faq = readJson('src/_data/faq.json');
  if (!Array.isArray(faq)) throw new Error('faq.json: must be an array');
  faq.forEach((entry, index) => {
    const where = `faq.json[${index}]`;
    if (!entry || Object.keys(entry).some(key => !['question', 'answer', 'url', 'linkLabel'].includes(key)) || ['question', 'answer'].some(key => typeof entry[key] !== 'string' || !entry[key].trim())) throw new Error(`${where}: expected question and answer text with optional url and linkLabel`);
    if ((entry.url === undefined) !== (entry.linkLabel === undefined) || (entry.url !== undefined && (!route.test(entry.url) || !entry.linkLabel?.trim() || !records.some(record => record.data.permalink === entry.url)))) throw new Error(`${where}: link requires a known page URL and non-empty linkLabel`);
  });
}
