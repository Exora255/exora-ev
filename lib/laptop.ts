/** The laptop on the reception counter (Blender metres, Z up): the door from the 3D tour into the 2D site.
 *  It stands in the middle of the counter top, facing the visitor (towards -y), lid tilted back 15 degrees. */
export const SCREEN = { w: 0.322, h: 0.2 };            // visible screen (aspect 1.61)
export const SCREEN_ASPECT = SCREEN.w / SCREEN.h;

export const LAPTOP = {
  x: -4.2, y: -3.24, z: 1.2,      // base centre on the counter top (counter: y -3.48..-2.72, top at z 1.2)
  baseW: 0.34, baseD: 0.235, baseH: 0.014,
  lidH: 0.225, lidT: 0.006, tilt: 15,
  screenUp: 0.004,                // screen centre sits a little above the lid centre (thicker bottom bezel)
};

const T = (LAPTOP.tilt * Math.PI) / 180;
/** screen normal (towards the visitor) and centre, Blender coordinates */
export const SCREEN_N: [number, number, number] = [0, -Math.cos(T), Math.sin(T)];
const hingeY = LAPTOP.y + LAPTOP.baseD / 2, hingeZ = LAPTOP.z + LAPTOP.baseH;
const along = LAPTOP.lidH / 2 + LAPTOP.screenUp;
export const SCREEN_C: [number, number, number] = [
  LAPTOP.x,
  hingeY + Math.sin(T) * along + SCREEN_N[1] * 0.0005,
  hingeZ + Math.cos(T) * along + SCREEN_N[2] * 0.0005,
];

/** camera standing in front of the screen at distance d */
export const inFront = (d: number): [number, number, number] =>
  [SCREEN_C[0] + SCREEN_N[0] * d, SCREEN_C[1] + SCREEN_N[1] * d, SCREEN_C[2] + SCREEN_N[2] * d];

/** distance at which the screen height exactly fills a vertical field of view (degrees) */
export const fillDistance = (fov: number) => SCREEN.h / 2 / Math.tan(((fov / 2) * Math.PI) / 180);
