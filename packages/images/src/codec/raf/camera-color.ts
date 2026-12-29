/**
 * How each camera's sensor sees color: XYZ under daylight (D65) to camera red,
 * green and blue, times 10000, row by row. Read from LibRaw 0.22.2.
 */
const xyzToCamera: ReadonlyArray<readonly [string, readonly number[]]> = [
  [
    "X-Pro1,X-E1,X-M1",
    [10413, -3996, -993, -3721, 11640, 2361, -733, 1540, 6011],
  ],
  [
    "X-Pro2,X-E3,X-T2,X-T20,X-H1,X100F",
    [11434, -4948, -1210, -3746, 12042, 1903, -666, 1479, 5235],
  ],
  [
    "X-Pro3,X-E4,X-S10,X-T3,X-T4,X-T30,X-T30 II,X-T30 III",
    [13426, -6334, -1177, -4244, 12136, 2371, -580, 1303, 5980],
  ],
  [
    "X-E2,X-T1,X-T10",
    [8458, -2451, -855, -4597, 12447, 2407, -1475, 2482, 6526],
  ],
  ["X-E2S", [11562, -5118, -961, -3022, 11007, 2311, -525, 1569, 6097]],
  [
    "X-M5,X-S20,X-H2S",
    [12836, -5909, -1032, -3087, 11132, 2236, -35, 872, 5330],
  ],
  ["X-S1,X10,XF1", [13509, -6199, -1254, -4430, 12733, 1865, -331, 1441, 5022]],
  [
    "X-T5,X-T50,X-H2,X100VI",
    [11809, -5358, -1141, -4248, 12164, 2343, -514, 1097, 5848],
  ],
  ["FinePix X100", [12161, -4457, -1069, -5034, 12874, 2400, -795, 1724, 6904]],
  ["X100S,X100T", [10592, -4262, -1008, -3514, 11355, 2465, -870, 2025, 6386]],
  ["X100V", [13717, -6490, -1154, -4348, 12266, 2335, -690, 1286, 6134]],
  ["X20", [11768, -4971, -1133, -4904, 12927, 2183, -480, 1723, 4605]],
  ["X30", [12328, -5256, -1144, -4469, 12927, 1675, -87, 1291, 4351]],
  ["X70", [10450, -4329, -878, -3217, 11105, 2421, -752, 1758, 6519]],
  ["XQ1,XQ2", [9252, -2704, -1064, -5893, 14265, 1717, -1101, 2341, 4349]],
  ["FinePix S1", [12297, -4882, -1202, -2106, 10691, 1623, -88, 1312, 4790]],
  [
    "FinePix SL1000",
    [11705, -4262, -1107, -2282, 10791, 1709, -555, 1713, 4945],
  ],
  [
    "FinePix HS50EXR",
    [12085, -4727, -953, -3257, 11489, 2002, -511, 2046, 4592],
  ],
  [
    "FinePix F550EXR,FinePix F770EXR,FinePix HS30EXR",
    [13690, -5358, -1474, -3369, 11600, 1998, -132, 1554, 4395],
  ],
  ["X-A1", [11086, -4555, -839, -3512, 11310, 2517, -815, 1341, 5940]],
  ["X-A2", [10763, -4560, -917, -3346, 11311, 2322, -475, 1135, 5843]],
  ["X-A3", [12407, -5222, -1086, -2971, 11116, 2120, -294, 1029, 5284]],
  [
    "X-A5,X-T100,XF10",
    [11673, -4760, -1041, -3988, 12058, 2166, -771, 1417, 5569],
  ],
  ["X-A7,X-T200", [15055, -7391, -1274, -4062, 12071, 2238, -610, 1217, 6147]],
  ["X-A10", [11540, -4999, -991, -2949, 10963, 2278, -382, 1049, 5605]],
  [
    "GFX 50S,GFX50S II,GFX 50R",
    [11756, -4754, -874, -3056, 11045, 2305, -381, 1457, 6006],
  ],
  [
    "GFX 100,GFX100S",
    [16212, -8423, -1583, -4336, 12583, 1937, -195, 726, 6199],
  ],
  [
    "GFX100 II,GFX100S II",
    [12806, -5779, -1110, -3546, 11507, 2318, -177, 996, 5715],
  ],
];

const byModel = new Map(
  xyzToCamera.flatMap(([models, matrix]) =>
    models.split(",").map((model) => [model, matrix] as const),
  ),
);

/** Fujifilm sensors are alike: a camera that is not listed gets this one's. */
const Fallback = "X-T4";

const srgbToXyz = [
  ...[0.4124564, 0.3575761, 0.1804375],
  ...[0.2126729, 0.7151522, 0.072175],
  ...[0.0193339, 0.119192, 0.9503041],
];

/** `a` times `b`, both 3 by 3 and row by row. */
const multiply = (a: readonly number[], b: readonly number[]): number[] =>
  Array.from({ length: 9 }, (_, i) => {
    const row = i - (i % 3);
    const column = i % 3;
    return (
      a[row]! * b[column]! +
      a[row + 1]! * b[column + 3]! +
      a[row + 2]! * b[column + 6]!
    );
  });

function invert(m: readonly number[]): number[] {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, i = 0] = m;
  const determinant =
    a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [
    ...[e * i - f * h, c * h - b * i, b * f - c * e],
    ...[f * g - d * i, a * i - c * g, c * d - a * f],
    ...[d * h - e * g, b * g - a * h, a * e - b * d],
  ].map((value) => value / determinant);
}

/**
 * White-balanced camera colors to linear sRGB, row by row. Each row adds up to
 * 1, so what the white balance made gray stays gray.
 */
export function cameraToSrgb(model: string): number[] {
  const matrix = byModel.get(model) ?? byModel.get(Fallback)!;
  const srgbToCamera = multiply(matrix, srgbToXyz);
  const balanced = srgbToCamera.map((value, i) => {
    const row = i - (i % 3);
    const sum =
      srgbToCamera[row]! + srgbToCamera[row + 1]! + srgbToCamera[row + 2]!;
    return value / sum;
  });
  return invert(balanced);
}
