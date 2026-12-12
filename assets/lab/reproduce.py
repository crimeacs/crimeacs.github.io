#!/usr/bin/env python3
"""Reproduce all seven Ridgecrest channel combinations in the browser exhibit.

Run in a clean Python 3.11 environment. These are the tested CPU versions.
    python -m pip install numpy==2.3.5 scipy==1.15.2 torch==2.10.0 obspy==1.5.0 pandas==2.3.1 tqdm==4.67.1
    curl -fL https://raw.githubusercontent.com/crimeacs/PhaseHunter/e4639aff45f2ed37766d2be9fe9ded80dbf01ccc/phasehunter/model.py -o model.py
    curl -fL https://huggingface.co/crimeacs/PhaseHunter/resolve/main/ckpts/30s_STEAD_decay-epoch%3D196.ckpt -o stead.ckpt
    curl -fL https://crimeacs.github.io/assets/ridgecrest-ci-wbs.json -o ridgecrest-ci-wbs.json
    python reproduce.py > estimates.json

Compare estimates.json with https://crimeacs.github.io/assets/lab/phasehunter-estimates.json
Minor floating-point differences are possible across CPUs and libraries.
The 128 mask outputs show model spread on one record. They are not 128 events
or calibrated confidence intervals. Only ENZ uses all measured channels.

Model and notebook by Artemii Novoselov, PhaseHunter v0.2 (2023).
https://github.com/crimeacs/PhaseHunter/tree/e4639aff45f2ed37766d2be9fe9ded80dbf01ccc
Data from the Southern California Seismic Network (Caltech/USGS, 10.7914/SN/CI)
via the Southern California Earthquake Data Center (10.7909/C3WD3xH1).
"""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import torch
from obspy import Trace
from scipy.stats import gaussian_kde

MODEL = "68bfb52e12ee16b8593d6c510471ae4259e41ee92eaa81ecbabf26224547d7fb"
WEIGHTS = "e6832ae1b3bc33ccfb02b60b79a0228973905f99b4bceff69b0bba80555049a1"
RECORD = "37de0975ac095e4eba82f8198b128857eb8ddd473bc9249ce460ace3cd969bf5"


def verify(stream, expected):
    if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
        raise ValueError(f"Unexpected SHA-256 for {stream.name}. Check the source version.")
    stream.seek(0)


def load_model():
    with Path("model.py").open("rb") as f:
        verify(f, MODEL)
        source = f.read().decode()
    with Path("stead.ckpt").open("rb") as f:
        verify(f, WEIGHTS)
        state = torch.load(f, map_location="cpu", weights_only=True)["state_dict"]

    # Adapt the pinned source in memory for CPU inference. Strict loading
    # replaces every placeholder mask with its original saved value.
    for line in ("from lightning import seed_everything", "import lightning as pl",
                 "from masksembles import common", "from torchmetrics import MeanAbsoluteError",
                 "self.mae = MeanAbsoluteError()", "self.save_hyperparameters(ignore=['picker'])"):
        source = source.replace(line, "")
    source = source.replace("pl.LightningModule", "nn.Module")
    source = source.replace("seed_everything(42, workers=False)", "torch.manual_seed(42)")
    source = source.replace("common.generation_wrapper(channels, n, scale)",
                            "np.zeros((n, channels), dtype=np.float32)")
    namespace = {"__name__": "phasehunter_inference"}
    exec(compile(source, "model.py", "exec"), namespace)
    model = namespace["PhaseHunter"]()
    model.load_state_dict(state, strict=True)
    return model.eval().float()


def prepare(record):
    # The JSON carries the original integer counts in the tutorial window.
    rows = []
    for channel in ("BHE", "BHN", "BHZ"):
        counts = np.array(record["channels"][channel], dtype=np.int32)
        tr = Trace(data=counts, header={"sampling_rate": record["sampleRateHz"]})
        rows.append(tr.resample(100).data)
    data = np.vstack(rows)
    data -= data.mean(axis=1, keepdims=True)
    # Normalize across all 3002 resampled points before taking the 30 s window.
    return (data / np.abs(data).max())[:, :3000]


def summarize(values):
    # PhaseHunter.get_likely_val uses a 512-point grid in normalized time.
    density = gaussian_kde(values)
    grid = np.linspace(values.min() - 0.001, values.max() + 0.001, 512)
    peak = float(grid[np.argmax(density(grid))])
    return {"peak": round(30 * peak, 5), "samples": [round(30 * float(v), 5) for v in values]}


@torch.inference_mode()
def evaluate(model, data):
    results = {}
    for keep in ("ENZ", "EN", "EZ", "NZ", "Z", "E", "N"):
        x = data.copy()
        for i, component in enumerate("ENZ"):
            if component not in keep:
                x[i] = 0
        batch = torch.tensor(x, dtype=torch.float32).repeat(128, 1, 1)
        predictions, _ = model(batch)
        results[keep] = {phase: summarize(predictions[:, i].numpy()) for i, phase in enumerate("PS")}
    return results


if __name__ == "__main__":
    torch.set_num_threads(4)
    with Path("ridgecrest-ci-wbs.json").open("rb") as f:
        verify(f, RECORD)
        record = json.load(f)
    output = {
        "checkpoint": "30s_STEAD_decay-epoch=196.ckpt",
        "sha256": WEIGHTS,
        "notebook": record["provenance"]["notebook"],
        "input": ("CI.WBS 3 components, E N Z. ObsPy resample to 100 Hz, remove per-channel means, "
                  "divide by global absolute peak, take first 3000 samples. "
                  "For ablations set omitted channels to zero after normalization."),
        "summary": ("KDE peak as in PhaseHunter.get_likely_val. Predictions are ensemble members, "
                    "in seconds from the start of this recording."),
        "results": evaluate(load_model(), prepare(record))
    }
    print(json.dumps(output, separators=(",", ":")), file=sys.stdout)
