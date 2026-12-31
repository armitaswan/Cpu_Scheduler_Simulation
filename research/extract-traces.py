"""Recreate trace_jobs.csv from the two pinned SWF files (see provenance.json)."""
import csv, json, math, sys
from pathlib import Path
base = Path(__file__).parent
meta = json.loads((base / "data/provenance.json").read_text())
source = Path(sys.argv[1])
with (base / "data/trace_jobs.csv").open("w", newline="") as out:
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow("dataset window line job submit runtime allocated cpu status".split())
    for w in meta["windows"]:
        count = parsed = 0
        with (source / w["sourceFile"]).open() as raw:
            for line, s in enumerate(raw, 1):
                if line < w["startLine"]:
                    continue
                if line > w["endLine"]:
                    break
                if s.lstrip().startswith(";"):
                    continue
                try:
                    p = [float(v) for v in s.split()]
                except ValueError:
                    continue
                if len(p) != 18 or not all(math.isfinite(v) for v in p):
                    continue
                parsed += 1
                if not (p[1] >= 0 and p[3] > 0 and p[4] == 1 and p[10] == 1):
                    continue
                if w["dataset"] == "CTC-SP2" and not (0 < p[5] <= p[3]):
                    continue
                def clean(v):
                    return int(v) if v.is_integer() else v
                writer.writerow([w["dataset"], w["startLine"], line, *map(clean, [p[i] for i in [0,1,3,4,5,10]])])
                count += 1
        assert parsed == w["parsed"] and count == w["selected"], (w, parsed, count)
