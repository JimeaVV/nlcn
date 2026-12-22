/** Scanned models used in the opening that must be credited (CC BY 4.0). Also shown in Settings; keep three.js out of this file. */
export interface Credit {
  title: string
  author: string
  url: string
  licence: string
  licenceUrl: string
  changes: { vi: string; en: string }
}

export const credits: Credit[] = [
  {
    title: 'Scan 2023-05-16T18:17:43.338Z',
    author: 'EGFoodScans',
    url: 'https://sketchfab.com/3d-models/scan-2023-05-16t181743338z-669181a7d4554068ba4e43bfee948e1e',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    changes: { vi: 'đã cắt và chỉnh màu', en: 'cut and recoloured' },
  },
]
