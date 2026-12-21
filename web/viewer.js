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

async function loadVolume() {
  const response = await fetch('/volume');
  if (!response.ok) throw Error('Volume unavailable');
  const bytes = await response.arrayBuffer();
  const offset = new DataView(bytes).getUint32(0, true) + 4;
  const { shape, centers } = JSON.parse(new TextDecoder().decode(bytes.slice(4, offset)));
  const length = shape[0] * shape[1] * shape[2];
  if (shape.join() !== '240,240,155' || bytes.byteLength !== offset + 3 * length) {
    throw Error('Unexpected MRI size');
  }
  const volumes = [0, 1, 2].map(i => new Uint8Array(bytes, offset + i * length, length));
  return {shape, centers, volumes};
}

// The file stores x fastest, then y, then z. Draw with anterior or superior at the top.
function paintMRI(ctx, data, axis, slice, sequence, showMask) {
  const [nx, ny, nz] = data.shape;
  const width = axis === 0 ? ny : nx;
  const height = axis === 2 ? ny : nz;
  ctx.canvas.width = width;
  ctx.canvas.height = height;
  const frame = ctx.createImageData(width, height);
  let marked = 0;
  for (let row = 0; row < height; row++) {
    const vertical = height - 1 - row;
    for (let col = 0; col < width; col++) {
      const x = axis === 0 ? slice : col;
      const y = axis === 0 ? ny - 1 - col : (axis === 1 ? slice : vertical);
      const z = axis === 2 ? slice : vertical;
      const index = x + nx * (y + ny * z);
      const gray = data.volumes[sequence][index];
      const label = data.volumes[2][index];
      marked += label;
      const mix = showMask && label ? 0.57 : 0;
      const pixel = (row * width + col) * 4;
      frame.data[pixel] = gray * (1 - mix) + 152 * mix;
      frame.data[pixel + 1] = gray * (1 - mix) + 86 * mix;
      frame.data[pixel + 2] = gray * (1 - mix) + 255 * mix;
      frame.data[pixel + 3] = 255;
    }
  }
  ctx.putImageData(frame, 0, 0);
  return marked;
}

export async function initViewer() {
  const canvas = document.querySelector('#scan');
  const ctx = canvas.getContext('2d');
  const slider = document.querySelector('#slice');
  const overlay = document.querySelector('#overlay');
  const dataset = document.querySelector('#dataset');
  const sequence = document.querySelector('#sequence');
  const plane = document.querySelector('#plane');
  const status = document.querySelector('#image-status');
  const size = 480;
  let data;

  function synthetic(slice) {
    canvas.width = canvas.height = size;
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
    return marked;
  }

  function draw() {
    const slice = Number(slider.value);
    const real = dataset.value === 'real';
    const axis = Number(plane.value);
    const marked = real
      ? paintMRI(ctx, data, axis, slice - 1, Number(sequence.value), overlay.checked)
      : synthetic(slice);
    const view = real ? plane.selectedOptions[0].text : 'Axial';
    sequence.dataset.help = sequence.value === '0'
      ? 'FLAIR is an MRI setting that darkens fluid in the brain’s cavities. Some surrounding tissue changes look bright.'
      : 'T1 + contrast is an MRI taken after a contrast agent. It can make certain regions stand out.';
    plane.dataset.help = [
      'Sagittal slices divide the head into left and right portions.',
      'Coronal slices divide the head into front and back portions.',
      'Axial slices divide the head into upper and lower portions.'
    ][axis];
    document.querySelector('.plane').textContent = view.toUpperCase();
    document.querySelector('#index').textContent = slice + ' / ' + slider.max;
    document.querySelector('.slice-number').textContent = (real ? 'XYZ'[axis] : 'Z') + ' ' + slice;
    canvas.setAttribute('aria-label', (real ? sequence.selectedOptions[0].text + ' MRI' : 'Synthetic image')
      + ', ' + view + ', slice ' + slice + ', ' + marked + ' marked pixels');
    const center = real ? data.centers[axis] + 1 : 16;
    document.querySelector('#observation').textContent = marked
      ? 'Slice ' + slice + ' contains ' + marked.toLocaleString() + ' marked pixels. The overlay is ' +
        (overlay.checked ? 'visible.' : 'hidden.')
      : 'No marked pixels on this slice. Move to slice ' + center + ' to find the region again.';
  }

  function centerView() {
    const real = dataset.value === 'real';
    const axis = Number(plane.value);
    slider.max = real ? data.shape[axis] : 31;
    slider.value = real ? data.centers[axis] + 1 : 16;
    document.querySelector('#mri-options').hidden = !real;
    document.querySelector('#credits').hidden = !real;
    document.querySelector('#real-lesson').hidden = !real;
    document.querySelector('#demo-lesson').hidden = real;
    draw();
  }
  const controls = [dataset, slider, plane, sequence, overlay, document.querySelector('#reset')];
  controls.forEach(control => control.disabled = true);
  try {
    data = await loadVolume();
    status.hidden = true;
  } catch {
    status.textContent = 'MRI unavailable. Run setup_local.py --mri and reload. Showing the synthetic example.';
    dataset.value = 'demo';
    dataset.options[0].disabled = true;
  }
  controls.forEach(control => control.disabled = false);
  dataset.onchange = centerView;
  plane.onchange = centerView;
  sequence.onchange = draw;
  slider.oninput = draw;
  overlay.onchange = draw;
  document.querySelector('#reset').onclick = () => {
    plane.value = '2';
    sequence.value = '0';
    overlay.checked = true;
    centerView();
  };
  centerView();
}
