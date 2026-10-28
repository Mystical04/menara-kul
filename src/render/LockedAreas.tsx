import { FilterMode, Image, MipmapMode, useImage } from '@shopify/react-native-skia';

import { MAP_HEIGHT, MAP_WIDTH } from './camera';

/**
 * One overlay per unlock: the dither that dims that area of the map while it's still locked.
 * Made by tools/map/generate-map.mjs; transparent everywhere else.
 */
const OVERLAYS: Record<string, number> = {
  gates_ets: require('../../assets/map/locks/gates_ets.png'),
  runway_b: require('../../assets/map/locks/runway_b.png'),
  satellite: require('../../assets/map/locks/satellite.png'),
  cargo: require('../../assets/map/locks/cargo.png'),
  terminal_2: require('../../assets/map/locks/terminal_2.png'),
};

/** Dims every area that isn't open yet. Draw it inside the camera group, over the map. */
export function LockedAreas({ unlocked }: { unlocked: ReadonlySet<string> }) {
  return Object.entries(OVERLAYS)
    .filter(([id]) => !unlocked.has(id))
    .map(([id, source]) => <Overlay key={id} source={source} />);
}

function Overlay({ source }: { source: number }) {
  const image = useImage(source);
  if (!image) return null;
  return (
    <Image
      image={image}
      x={0}
      y={0}
      width={MAP_WIDTH}
      height={MAP_HEIGHT}
      fit="fill"
      sampling={{ filter: FilterMode.Nearest, mipmap: MipmapMode.None }}
    />
  );
}
