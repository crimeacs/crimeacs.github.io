#!/usr/bin/env python3
"""Re-derive the six sperm whale click groups from public data. Needs: pip install numpy pandas pyarrow

    python3 reproduce.py            about a minute on a laptop

It downloads two files next to itself: the letters table of the pinned OpenWhale release
and click_shapes.npz, the 23-band fingerprint of the same clicks. The random seeds are fixed.
"""
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd

REV = "9fd3c954a503c0ae083a45060957e471cc230f49"  # the public snapshot; the film uses a later, larger harvest
FILES = {
    "letters.parquet": f"https://huggingface.co/datasets/crimeacs/OpenWhale/resolve/{REV}/data/openwhale_sperm_coda_letters_v1.parquet",
    "click_shapes.npz": "https://crimeacs.github.io/assets/lab/whale-alphabet/click_shapes.npz",
}
HERE = Path(__file__).resolve().parent
OCEANS = ["ATLANTIC_GOM", "PACIFIC", "CARIBBEAN"]


def load():
    for name, url in FILES.items():
        if not (HERE / name).exists():
            print("downloading", name)
            urllib.request.urlretrieve(url, HERE / name)
    clicks = pd.read_parquet(HERE / "letters.parquet")
    z = np.load(HERE / "click_shapes.npz")
    row = pd.Series(np.arange(len(z["click_id"])), index=z["click_id"]).reindex(clicks.click_id)
    assert row.notna().all(), "the two files do not hold the same clicks"
    row = row.to_numpy().astype(int)
    return clicks, z["band_sum"][row] / 7.0, z["tail_sum"][row] / (23 * 14)


def features(bands, tail):
    """Shape of a 3 ms slice (1 ms before the loudest point to 2 ms after): loudness removed, slope added, one number for how fast it dies away."""
    mean = bands.mean(1, keepdims=True)
    shape = (bands - mean) / np.maximum(bands.std(1, keepdims=True), 5)
    level = np.maximum(mean[:, 0], 1)
    damping = np.clip((level - tail) / (level + 10), -1, 1)[:, None]
    x = np.concatenate([shape, np.diff(shape, axis=1) * 0.45, damping * 0.45], 1)
    return (x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-6)).astype(np.float32)


def nearest(x, c):
    return np.argmin((c**2).sum(1)[None] - 2 * x @ c.T, 1)


def kmeans(x, k, seed):
    rng = np.random.default_rng(seed)
    c = x[[rng.integers(len(x))]]
    while len(c) < k:  # k-means++ start
        d = np.maximum(((x**2).sum(1)[:, None] + (c**2).sum(1)[None] - 2 * x @ c.T).min(1), 0).astype(float)
        c = np.vstack([c, x[rng.choice(len(x), p=d / d.sum())]])
    for _ in range(60):
        lab = nearest(x, c)
        new = np.stack([x[lab == j].mean(0) if (lab == j).any() else c[j] for j in range(k)])
        done, c = np.abs(new - c).max() < 1e-5, new
        if done:
            break
    return c, float(((x - c[nearest(x, c)]) ** 2).sum())


def agreement(a, b):
    """Adjusted Rand index: 1 = same groups, 0 = no better than chance."""
    t = pd.crosstab(a, b).to_numpy().astype(float)
    pairs = lambda v: (v * (v - 1) / 2).sum()
    i, r, c, n = pairs(t), pairs(t.sum(1)), pairs(t.sum(0)), pairs(np.array([t.sum()]))
    return (i - r * c / n) / ((r + c) / 2 - r * c / n)


def balanced(ocean, mask, n, rng):
    """The same number of clicks from each region, so the biggest archive does not decide."""
    parts = [np.flatnonzero((ocean == o) & mask) for o in OCEANS]
    return np.concatenate([rng.choice(p, min(n, len(p)), replace=False) for p in parts])


def timing(c):
    """The seven rhythm marks, from the gaps between clicks (milliseconds)."""
    inner = c[(c.n_clicks_in_unit >= 4) & (c.click_idx < c.n_clicks_in_unit - 2)]
    pace = c.unit_uid.map(inner.groupby("unit_uid").dt_next_ms.median())
    last = c.click_idx == c.n_clicks_in_unit - 1
    gap = pd.cut(c.dt_next_ms.fillna(0), [-1, 75, 160, 290, 1e9], right=False, labels=list("bsml")).astype(str)
    out = np.where(last, np.where(c.dt_prev_ms >= np.maximum(1.6 * pace.fillna(1e9), 165), "+", "."), gap)
    return np.where(c.n_clicks_in_unit == 1, "!", out)


def pair_information(first, second, k=6):
    m = np.zeros((k, k))
    np.add.at(m, (first, second), 1)
    m /= m.sum()
    e = m.sum(1, keepdims=True) @ m.sum(0, keepdims=True)
    return float((m[m > 0] * np.log2(m[m > 0] / e[m > 0])).sum())


def main():
    c, bands, tail = load()
    x, ocean = features(bands, tail), c.ocean.to_numpy()
    published = c.spectral_letter.map("AOUEIY".index).to_numpy()
    everything = np.ones(len(c), bool)
    print(f"\n1. {len(c):,} clicks from {c.file.nunique():,} recordings\n   " + ", ".join(f"{o} {n:,}" for o, n in c.ocean.value_counts().items()))
    share = pd.crosstab(c.ocean, c.spectral_letter, normalize="index")[list("AOUEIY")]
    print((share * 100).round(1).to_string())

    print("\n2. Rebuild the six groups from scratch, without looking at the published letters")
    fit = balanced(ocean, everything, 10000, np.random.default_rng(0))
    runs = sorted((kmeans(x[fit], 6, s)[::-1] for s in range(8)), key=lambda r: r[0])
    for err, centres in runs:
        mine = nearest(x, centres)
        t = pd.crosstab(mine, published).to_numpy()
        print(f"   error {err:8.1f}   agreement with the published groups {agreement(mine, published):.2f}   same letter for {t.max(1).sum() / t.sum():.0%}")

    print("\n3. How many groups? Fit on 80% of recordings, test on the other 20%")
    files = c.file.unique()
    train = c.file.isin(np.random.default_rng(42).permutation(files)[: int(0.8 * len(files))]).to_numpy()
    test, tr = x[~train], x[balanced(ocean, train, 6000, np.random.default_rng(1))]
    total = ((test - test.mean(0)) ** 2).sum()
    for k in range(2, 11):
        fits = [kmeans(tr, k, 100 * k + s) for s in range(5)]
        labs = [nearest(test, f[0]) for f in fits]
        best = min(range(5), key=lambda i: fits[i][1])
        r2 = 1 - ((test - fits[best][0][labs[best]]) ** 2).sum() / total
        rep = np.mean([agreement(labs[i], labs[j]) for i in range(5) for j in range(i)])
        print(f"   {k:2d} groups   variation explained {r2:.0%}   two runs agree {rep:.2f}")

    print("\n4. Rhythm marks recomputed from the gaps")
    marks = timing(c)
    print(f"   {np.mean(marks == c.timing_letter):.1%} match; {len(set(zip(published, marks)))} of 42 symbols used")

    print("\n5. Does order inside a call matter? Shuffle clicks within each call of 3 or more")
    d = c.assign(s=published)[c.n_clicks_in_unit >= 3].sort_values(["unit_uid", "click_idx"])
    gaps = d.groupby("unit_uid").dt_next_ms.apply(lambda g: tuple(np.round(g.dropna().to_numpy() * 2)))
    info = d.drop_duplicates("unit_uid").set_index("unit_uid")
    twin = pd.DataFrame({"g": gaps, "src": info.source.reindex(gaps.index)}).duplicated()
    twin &= info.n_clicks_in_unit.reindex(gaps.index) >= 4
    print(f"   {int(twin.sum())} calls are second copies of the same call in another file; removed")
    d = d[~d.unit_uid.isin(twin.index[twin])]
    s, u = d.s.to_numpy(), pd.factorize(d.unit_uid)[0]
    pair = np.flatnonzero(u[:-1] == u[1:])
    real, rng = pair_information(s[pair], s[pair + 1]), np.random.default_rng(7)
    null = []
    for _ in range(1000):
        q = s[np.lexsort((rng.random(len(s)), u))]
        null.append(pair_information(q[pair], q[pair + 1]))
    print(f"   {u.max() + 1:,} calls: {real:.3f} bits against {np.mean(null):.3f} shuffled, a lift of {real - np.mean(null):.3f};"
          f" {sum(n >= real for n in null)} of 1,000 shuffles reach it")


if __name__ == "__main__":
    main()
