"""Install optional local assets outside the repository. Run with --mri or --model."""

import argparse
import hashlib
import os
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(os.environ.get("LOCALAPPDATA", Path.home() / ".local/share")) / "GBMNexus"
CASE = "UPENN-GBM-00002_11"
DATASET = "https://huggingface.co/datasets/MedOtter/UPENN-GBM/resolve/662f85bd477f2f6306c0702d2e44301b716ae45c"
HASHES = {
    "FLAIR": "43317039045422dc9005c494dbce3ed8e2fc147fc5768521f7b0e879a4f301f1",
    "T1GD": "462062c55658b10cd28d50a8e09c76704ff6c3b33d69c234db4953c1ec6f87a0",
    "segm": "27c2ec785c9d483065502b870a0cc7aeedff4e2b0bba89974186b0a52cba4b4c",
}
MODEL = "https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf"
RUNTIME = "https://github.com/ggml-org/llama.cpp/releases/download/b13552/llama-b13552-bin-win-vulkan-x64.zip"


def checksum(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def download(url, name, digest):
    target = ROOT / name
    if target.exists() and checksum(target) == digest:
        return target
    print(f"Downloading {name} ...", flush=True)
    partial = target.with_suffix(target.suffix + ".part")
    with urlopen(url, timeout=120) as response, partial.open("wb") as output:
        shutil.copyfileobj(response, output, length=1024 * 1024)
    if checksum(partial) != digest:
        raise ValueError(f"{name} failed its checksum. Please retry.")
    partial.replace(target)
    return target


def setup_mri():
    for sequence, digest in HASHES.items():
        folder = "images_segm" if sequence == "segm" else f"images_structural/{CASE}"
        download(f"{DATASET}/{folder}/{CASE}_{sequence}.nii.gz", f"{sequence}.nii.gz", digest)
    environment = ROOT / "imaging-env"
    python = environment / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.exists():
        subprocess.run([sys.executable, "-m", "venv", str(environment)], check=True)
    subprocess.run([str(python), "-m", "pip", "install", "nibabel>=5.3,<6", "numpy>=2,<3"], check=True)
    subprocess.run([str(python), str(Path(__file__).with_name("prepare_mri.py"))], check=True)


def setup_runtime():
    if os.name != "nt":
        raise SystemExit("Automatic llama.cpp setup currently supports Windows x64.")
    archive = download(RUNTIME, "llama.zip", "4199ce0102030dc5deccb13be439fdea4c08631c5b8e8e43e40614714d947cf0")
    with ZipFile(archive) as package:
        package.extractall(ROOT / "llama")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mri", action="store_true")
    parser.add_argument("--model", action="store_true")
    args = parser.parse_args()
    ROOT.mkdir(parents=True, exist_ok=True)
    if args.mri:
        setup_mri()
    if args.model:
        setup_runtime()
        download(MODEL, "qwen.gguf", "3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597")
    if not (args.mri or args.model):
        parser.print_help()
