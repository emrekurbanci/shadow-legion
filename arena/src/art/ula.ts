import { blob, draw, glow, limb, line, oval, poly, type Ctx } from './pen';

/** Ula: ejder başlı kabza, altın balçak, rünlü namlu. Sağa uzanır; (0,0) tutan el (dönme noktası). */
export function ula(ctx: Ctx): void {
  // Ejder kabza ucu
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-9, -2],
            [-14, -5],
            [-19, -3],
            [-20, 2],
            [-16, 5],
            [-12, 3],
            [-14, 0],
            [-10, 2],
          ],
          0.9,
        ),
        base: '#e9b64f',
        shade: '#94631f',
        light: '#fff0b4',
      },
      { path: limb(-9, 0, 8, 0, 2.4, 2.4), base: '#7a4a2c', shade: '#40240f' },
    ],
    1.8,
  );
  for (let i = -7; i < 7; i += 3.4)
    line(
      ctx,
      [
        [i, -2.2],
        [i + 1.8, 2.2],
      ],
      0.9,
      '#d09a5e',
    );
  glow(ctx, oval(-16.4, -1, 1.5), '#ffd9d0', '#ff3d4f', 5);
  // Namlu
  const blade = poly([
    [10, -4.4],
    [52, -3.6],
    [66, 0],
    [52, 3.6],
    [10, 4.4],
  ]);
  ctx.save();
  ctx.shadowColor = '#22c8ff';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#22c8ff';
  ctx.fill(blade);
  ctx.restore();
  draw(ctx, [{ path: blade, base: '#e9f8ff', shade: '#7fb4e4', off: [0, -4.2] }], 1.7);
  line(
    ctx,
    [
      [13, 0],
      [58, 0],
    ],
    1,
    '#5f93cf',
  );
  for (let i = 0; i < 6; i++) {
    const x = 16 + i * 6.6;
    glow(
      ctx,
      poly([
        [x, -1.9],
        [x + 2, 0],
        [x, 1.9],
        [x - 1.2, 0],
      ]),
      '#aef6ff',
      '#10c8ff',
      4,
    );
  }
  // Balçak: iki kanat ve taş
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [7, -3],
            [10, -9],
            [7, -15],
            [13, -12],
            [14.5, -5],
            [14.5, 5],
            [13, 12],
            [7, 15],
            [10, 9],
            [7, 3],
          ],
          0.7,
        ),
        base: '#e9b64f',
        shade: '#94631f',
        light: '#fff0b4',
      },
    ],
    1.8,
  );
  glow(ctx, oval(11, 0, 2.5), '#ffe0dc', '#ff3048', 7);
  // Zırhlı el
  draw(ctx, [{ path: oval(0.5, 0, 4.6, 4.2), base: '#6f83ad', shade: '#36425f', light: '#c9d8f2' }], 1.8);
  line(
    ctx,
    [
      [-1.5, -3.6],
      [-1, 3.6],
    ],
    1,
    '#e9b64f',
  );
}
