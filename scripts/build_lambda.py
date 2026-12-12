"""Build a Linux arm64 Lambda deployment zip for CloudTwin without tests, venv, or .db files."""
from __future__ import annotations

import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT / "backend"
BUILD_DIR = BACKEND_DIR / "dist" / "lambda_build"
DIST_ZIP = BACKEND_DIR / "dist" / "lambda-package.zip"
REQUIREMENTS = BACKEND_DIR / "requirements.txt"


def main() -> int:
    if BUILD_DIR.exists():
        shutil.rmtree(BUILD_DIR)
    if DIST_ZIP.exists():
        DIST_ZIP.unlink()
    BUILD_DIR.mkdir(parents=True, exist_ok=True)

    # Note: boto3 is already provided in the AWS Lambda Python 3.12 runtime,
    # or can be bundled. Keeping requirements.txt packages ensures version parity.
    cmd = [
        sys.executable,
        "-m",
        "pip",
        "install",
        "--platform",
        "manylinux2014_aarch64",
        "--implementation",
        "cp",
        "--python-version",
        "3.12",
        "--only-binary=:all:",
        "--target",
        str(BUILD_DIR),
        "-r",
        str(REQUIREMENTS),
    ]
    subprocess.run(cmd, check=True)

    app_dest = BUILD_DIR / "app"
    shutil.copytree(
        BACKEND_DIR / "app",
        app_dest,
        ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.pyo"),
    )

    for cache_dir in BUILD_DIR.rglob("__pycache__"):
        shutil.rmtree(cache_dir, ignore_errors=True)

    with zipfile.ZipFile(DIST_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file_path in BUILD_DIR.rglob("*"):
            if file_path.is_file():
                zf.write(file_path, file_path.relative_to(BUILD_DIR))

    size_mb = DIST_ZIP.stat().st_size / (1024 * 1024)
    print(f"Built Lambda package: {DIST_ZIP} ({size_mb:.2f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
