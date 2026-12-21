"""Build an aligned, compact display volume once using the isolated imaging environment."""

import gzip
import json
import struct

import nibabel as nib
import numpy as np

from setup_local import ROOT


def prepare():
    scans = [nib.as_closest_canonical(nib.load(ROOT / f"{name}.nii.gz"))
             for name in ("FLAIR", "T1GD", "segm")]
    reference = scans[0]
    for scan in scans:
        if scan.shape != reference.shape or not np.allclose(scan.affine, reference.affine, atol=1e-4):
            raise ValueError("Scan and annotation coordinates differ")
        if len(scan.shape) != 3 or nib.aff2axcodes(scan.affine) != ("R", "A", "S"):
            raise ValueError("Expected a 3D volume in RAS orientation")
        if not np.allclose(scan.header.get_zooms(), (1, 1, 1)):
            raise ValueError("Expected 1 mm isotropic pixels")
    labels = scans[2].get_fdata(dtype=np.float32)
    if not np.isfinite(labels).all() or labels.min() < 0 or labels.max() == 0:
        raise ValueError("Invalid annotation")
    mask = (labels > 0).astype(np.uint8)
    # Start each viewing plane where the reference mask covers the most pixels.
    centers = [int(mask.sum(axis=axes).argmax()) for axes in ((1, 2), (0, 2), (0, 1))]
    header = json.dumps(dict(shape=reference.shape, centers=centers)).encode()
    temporary = ROOT / "volume.tmp"
    with gzip.open(temporary, "wb", compresslevel=3) as output:
        output.write(struct.pack("<I", len(header)))
        output.write(header)
        for scan in scans[:2]:
            pixels = scan.get_fdata(dtype=np.float32)
            if not np.isfinite(pixels).all() or pixels.max() <= 0:
                raise ValueError("Invalid image intensities")
            high = np.percentile(pixels[pixels > 0], 99.8)
            display = np.clip(pixels * (255 / high), 0, 255).astype(np.uint8)
            output.write(display.tobytes(order="F"))
        output.write(mask.tobytes(order="F"))
    temporary.replace(ROOT / "volume.gz")
    print("Validated MRI grid", reference.shape, "center indices", centers, "labels", np.unique(labels))


if __name__ == "__main__":
    prepare()
