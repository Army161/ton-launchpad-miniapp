import { createElement } from 'react';

export type Scene =
  | 'sapphire'
  | 'racer'
  | 'panther'
  | 'rocket'
  | 'compass'
  | 'vault'
  | 'wolf'
  | 'helmet'
  | 'falcon'
  | 'watch'
  | 'headphones'
  | 'turbo'
  | 'bike'
  | 'paint'
  | 'seal'
  | 'lock'
  | 'gear'
  | 'links'
  | 'plane'
  | 'moon'
  | 'trophy'
  | 'manta'
  | 'shield'
  | 'lens'
  | 'mixer'
  | 'pen'
  | 'hourglass';

export function Artwork({ scene, inset = false }: { scene: Scene; inset?: boolean }) {
  return createElement('img', {
    alt: '',
    className: inset ? 'art inset' : 'art',
    'data-scene': scene,
    loading: inset ? 'lazy' : 'eager',
    src: `/royal/${scene}.webp`,
  });
}
