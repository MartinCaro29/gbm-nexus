// All coordinates are invented for teaching. No scan files or model weights are used.
const { abs, cos, sin, hypot, exp, sqrt } = Math;

function intensity(x, y, z) {
  const u = abs(x);
  const angle = Math.atan2(y, u);
  const radius = hypot(x / .81, y / .96);
  const edge = radius + .008 * sin(11 * angle + z) + .006 * cos(17 * angle);
  if (edge > 1) return 0;
  if (edge > .955) return 70 + 130 * sin((1 - edge) * 67);
  if (edge > .92) return 19;
  if (edge > .895) return 100 + 25 * sin(300 * edge);
  if (edge > .87) return 22;

  // Bend a few waves to give the outer region a folded texture.
  const a = u + .048 * sin(19 * y + 4 * sin(5 * x)) + .022 * cos(32 * u + z);
  const b = y + .041 * sin(17 * u + 7 * y) + .016 * sin(38 * y + z);
  const wave = sin(23 * a + 4 * b) + cos(24 * b - 7 * a + z) + .45 * cos(33 * (a + b));
  const fold = exp(-6 * wave * wave);
  const cortex = Math.min(1, Math.max(0, (edge - .41) * 3));
  let value = 157 - 36 * cortex - 82 * fold * cortex + 12 * wave;
  if (u < .009 + .006 * sin(y * 25) && abs(y) > .18) value *= .22;
  const horn = hypot((u - .095 - .78 * y * y) / .065, (y + .02) / .265);
  if (horn < 1) value = 15 + 30 * horn;
  else if (horn < 1.13) value += 26;
  return value;
}

export function initViewer() {
  const canvas = document.querySelector('#scan');
  const ctx = canvas.getContext('2d');
  const slider = document.querySelector('#slice');
  const overlay = document.querySelector('#overlay');
  const size = canvas.width;

  function draw() {
    const slice = Number(slider.value);
    const z = (slice - 16) / 16;
    const scale = size * .49 * sqrt(1 - z * z);
    const image = ctx.createImageData(size, size);
    let marked = 0;
    let seed = slice;
    for (let j = 0; j < size; j++) {
      const y = (j - size / 2) / scale;
      for (let i = 0; i < size; i++) {
        const x = (i - size / 2) / scale;
        const shade = intensity(x, y, z);
        if (!shade) continue;
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const noise = (seed / 4294967296 - .5) * 36;
        const radius = hypot((x - .39 + .02 * sin(y * 33)) / .157,
                             (y + .21 + .018 * sin(x * 35)) / .19, z * 2.65);
        const light = shade + noise + 42 * exp(-radius * radius);
        const offset = 4 * (j * size + i);
        if (radius < 1) marked++;
        const mix = overlay.checked && radius < 1 ? (radius > .935 ? 1 : .66) : 0;
        image.data[offset] = light * (1 - mix) + mix * (mix === 1 ? 220 : 131);
        image.data[offset + 1] = light * (1 - mix) + mix * (mix === 1 ? 205 : 82);
        image.data[offset + 2] = light * 1.04 * (1 - mix) + mix * 255;
        image.data[offset + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    document.querySelector('#index').textContent = slice + ' / 31';
    document.querySelector('.slice-number').textContent = 'Z ' + String(slice).padStart(2, '0');
    document.querySelector('#observation').textContent = marked
      ? 'Slice ' + slice + ' contains ' + marked.toLocaleString() + ' marked pixels. The overlay is ' +
        (overlay.checked ? 'visible.' : 'hidden.')
      : 'No marked pixels on this slice. Move back to slice 16 to find the region again.';
  }
  slider.oninput = draw;
  overlay.onchange = draw;
  document.querySelector('#reset').onclick = () => {
    slider.value = 16;
    overlay.checked = true;
    draw();
  };
  draw();
}
