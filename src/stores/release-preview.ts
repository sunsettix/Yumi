/** Что известно о тайтле до загрузки страницы: название и постер с карточки, по которой нажали. */

export interface ReleasePreview {
  id: number;
  title: string;
  poster: string;
}

let preview: ReleasePreview | null = null;

export function setReleasePreview(p: ReleasePreview): void {
  preview = p;
}

/** Превью, только если оно про этот тайтл */
export function peekReleasePreview(id: number): ReleasePreview | null {
  return preview && preview.id === id ? preview : null;
}
