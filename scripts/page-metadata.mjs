import { imagePhoto } from './work-gallery.mjs';

export function pageMetadata(data, site, images) {
  const cover = data.gallery?.find(entry => entry.image === data.cover);
  const image = data.previewImage ?? cover;
  return {
    title: data.browserTitle ?? (data.title.includes(site.name) ? data.title : `${data.title} — ${site.name}`),
    description: data.description ?? data.summary,
    image: image ? imagePhoto(image, images) : null,
  };
}
