import { MAP_WIDTH, clampAxis, zoomAround, zoomScales } from '../src/render/camera';

describe('camera', () => {
  it('picks whole-number zoom scales for common phones', () => {
    expect(zoomScales(1920, 1080)).toEqual([1, 4, 8]); // 16:9, 1080p
    expect(zoomScales(2400, 1080)).toEqual([1, 4, 8]); // 20:9, most phones
    expect(zoomScales(1600, 720)).toEqual([1, 2, 4]); // budget phone
    expect(zoomScales(3200, 1440)).toEqual([2, 5, 10]); // high-end
  });

  it('keeps the camera inside the map', () => {
    expect(clampAxis(-50, 600, MAP_WIDTH)).toBe(0); // dragged past the left edge
    expect(clampAxis(900, 600, MAP_WIDTH)).toBe(MAP_WIDTH - 600); // past the right edge
    expect(clampAxis(300, 600, MAP_WIDTH)).toBe(300); // inside: unchanged
  });

  it('centres an axis that fits completely on screen (Overview)', () => {
    expect(clampAxis(123, 2400, MAP_WIDTH)).toBe((MAP_WIDTH - 2400) / 2); // equal margins
  });

  it('zooms around the fingers: the map point under them does not move', () => {
    const camera = 200;
    const focal = 800; // device px from the left of the screen
    const before = camera + focal / 4; // map px under the fingers at scale 4
    const after = zoomAround(camera, focal, 4, 8);
    expect(after + focal / 8).toBeCloseTo(before);
  });
});
