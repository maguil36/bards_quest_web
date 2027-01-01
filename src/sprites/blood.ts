export type GristType =
  | 'Build'
  | 'Amber'
  | 'Amethyst'
  | 'Artifact'
  | 'Caulk'
  | 'Chalk'
  | 'Cobalt'
  | 'Diamond'
  | 'Garnet'
  | 'Gold'
  | 'Iodine'
  | 'Marble'
  | 'Mercury'
  | 'Quartz'
  | 'Ruby'
  | 'Rust'
  | 'Shale'
  | 'Sulfur'
  | 'Tar'
  | 'Uranium'
  | 'Zillium';

export const gristOrder: GristType[] = [
  'Build',
  'Amber',
  'Amethyst',
  'Artifact',
  'Caulk',
  'Chalk',
  'Cobalt',
  'Diamond',
  'Garnet',
  'Gold',
  'Iodine',
  'Marble',
  'Mercury',
  'Quartz',
  'Ruby',
  'Rust',
  'Shale',
  'Sulfur',
  'Tar',
  'Uranium',
  'Zillium'
];

export const gristIconPaths: Record<GristType, string> = {
  'Build': '/images/blood/Build.webp',
  'Amber': '/images/blood/Amber.webp',
  'Amethyst': '/images/blood/Amethyst.webp',
  'Artifact': '/images/blood/Artifact.webp',
  'Caulk': '/images/blood/Caulk.webp',
  'Chalk': '/images/blood/Chalk.webp',
  'Cobalt': '/images/blood/Cobalt.webp',
  'Diamond': '/images/blood/Diamond.PNG.webp',
  'Garnet': '/images/blood/Garnet.webp',
  'Gold': '/images/blood/Gold.webp',
  'Iodine': '/images/blood/Iodine.webp',
  'Marble': '/images/blood/Marble.webp',
  'Mercury': '/images/blood/Mercury.webp',
  'Quartz': '/images/blood/Quartz.webp',
  'Ruby': '/images/blood/Ruby.webp',
  'Rust': '/images/blood/Rust.webp',
  'Shale': '/images/blood/Shale.webp',
  'Sulfur': '/images/blood/Sulfur.webp',
  'Tar': '/images/blood/Tar.webp',
  'Uranium': '/images/blood/Uranium.webp',
  'Zillium': '/images/blood/Zillium.webp'
};

export interface GristDelta {
  [gristType: string]: number;
}

export interface BloodGristConfig {
  type: 'grist';
  character: string;
  pageNumber: number;
  deltas: GristDelta;
}

export function createBloodConfig(
  pageNumber: number,
  deltas: GristDelta,
  character?: string
): BloodGristConfig {
  return {
    type: 'grist',
    character: character || '',
    pageNumber,
    deltas
  };
}
