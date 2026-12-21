"""Use the imaging environment for these offline tests. All volumes are synthetic."""

import gzip
import json
import struct
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

try:
    import nibabel as nib
    import numpy as np
    import prepare_mri
except ModuleNotFoundError as error:
    if error.name not in ("nibabel", "numpy"):
        raise
    nib = None


@unittest.skipIf(nib is None, "Requires the optional imaging environment")
class VolumeTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.enterContext(patch.object(prepare_mri, "ROOT", self.root))
        self.mask = np.zeros((4, 5, 6), dtype=np.uint8)
        self.mask[1, 2, 3] = 4
        self.mask[1, 3, 3] = 2
        for name in ("FLAIR", "T1GD"):
            scan = nib.Nifti1Image(self.mask + 1, np.eye(4))
            nib.save(scan, self.root / f"{name}.nii.gz")

    def test_combined_mask_and_browser_axis_order(self):
        nib.save(nib.Nifti1Image(self.mask, np.eye(4)), self.root / "segm.nii.gz")
        prepare_mri.prepare()
        with gzip.open(self.root / "volume.gz") as stream:
            header_length, = struct.unpack("<I", stream.read(4))
            header = json.loads(stream.read(header_length))
            payload = stream.read()
        self.assertEqual(header["shape"], [4, 5, 6])
        self.assertEqual(header["centers"], [1, 2, 3])
        self.assertEqual(len(payload), self.mask.size * 3)
        mask = payload[2 * self.mask.size:]
        self.assertEqual(sum(mask), 2)
        for y in (2, 3):
            self.assertEqual(mask[1 + 4 * (y + 5 * 3)], 1)

    def test_shifted_mask_cannot_be_displayed(self):
        shifted = np.eye(4)
        shifted[0, 3] = 5
        nib.save(nib.Nifti1Image(self.mask, shifted), self.root / "segm.nii.gz")
        with self.assertRaisesRegex(ValueError, "coordinates differ"):
            prepare_mri.prepare()
        self.assertFalse((self.root / "volume.gz").exists())
