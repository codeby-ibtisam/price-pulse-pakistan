"""Bring the dashboard up to the latest PBS SPI release, with no manual steps.

Run by hand (``python scripts/update_week.py``) or by the Windows scheduled
task that ``scripts/install_auto_update.ps1`` sets up. Each run:

1. looks for PBS releases newer than the last week in the master CSV
   (``scripts/fetch_pbs_annex.py`` downloads, checks and appends them);
2. if a new week arrived: updates the week counts in code, tests and docs,
   rebuilds the processed files and the dashboard chart files;
3. runs pytest; if any test fails, every changed file is put back as it was;
4. commits as codeby-ibtisam and pushes to GitHub;
5. redeploys the live dashboard on Vercel (price-pulse-pakistan.vercel.app).

Nothing new -> nothing changes. Each run is logged to ``logs/update_week.log``.
"""

from __future__ import annotations

import datetime as dt
import logging
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
MASTER_CSV = ROOT / "data" / "spi_master_commodities.csv"
LOG_FILE = ROOT / "logs" / "update_week.log"
DATE_FMT_CSV = "%d-%m-%Y"
N_ITEMS = 51
N_CITIES = 17
WEEK_DAYS = 7
GIT_NAME = "codeby-ibtisam"
GIT_EMAIL = "ibtisamimtiaz5911@gmail.com"
DASHBOARD = ROOT / "dashboard"
# Vercel project link written by `vercel link`; without it there is nothing to deploy
VERCEL_LINK = DASHBOARD / ".vercel" / "project.json"
VERCEL_CLI = "vercel@latest"

DATA_LOADER = ROOT / "src" / "data_loader.py"
TEST_DV = ROOT / "tests" / "test_dv_data.py"
DOCS = [ROOT / "CLAUDE.md", ROOT / "README.md", ROOT / "docs" / "DV_PLAN.md"]
# Every file a run may change; a run never starts if one has unsaved edits.
TOUCHED = [
    "data/spi_master_commodities.csv",
    "data/processed/spi_weekly_index.csv",
    "data/processed/spi_metadata.json",
    "dashboard/public/data/dv",
    "src/data_loader.py",
    "tests/test_dv_data.py",
    "CLAUDE.md",
    "README.md",
    "docs/DV_PLAN.md",
]
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)  # no console flash under pythonw

log = logging.getLogger("update_week")


def run(*cmd: str, check: bool = True, cwd: Path = ROOT) -> subprocess.CompletedProcess:
    """Run *cmd* (in the project root by default), log its output, return the result."""
    res = subprocess.run(
        cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8",
        errors="replace", creationflags=NO_WINDOW,
    )
    out = (res.stdout + res.stderr).strip()
    if out:
        log.info("%s\n%s", " ".join(cmd[:3]), out[-3000:])
    if check and res.returncode != 0:
        raise RuntimeError(f"{' '.join(cmd)} failed ({res.returncode})")
    return res


def facts(master: pd.DataFrame) -> dict[str, object]:
    """Numbers the docs quote: weeks, rows, city prices, zeros, last date."""
    cities = [c for c in master.columns if c.endswith("_avg") and c != "national_avg"]
    weeks = pd.to_datetime(master["week_ending"], format=DATE_FMT_CSV)
    last = weeks.max().date()
    return {
        "weeks": master["week_ending"].nunique(),
        "rows": len(master),
        "prices": int(master[cities].size),
        "zeros": int((master[cities] == 0).sum().sum()),
        "last": last,
        "last_txt": f"{last.day} {last:%b %Y}",
    }


def replace_in(path: Path, pairs: list[tuple[str, str]]) -> None:
    """Swap each old text for the new one in *path* (text not found is skipped)."""
    text = path.read_text(encoding="utf-8")
    new = text
    for old, rep in pairs:
        new = new.replace(old, rep)
    if new != text:
        path.write_text(new, encoding="utf-8")


def update_counts(old: dict, new: dict) -> None:
    """Write the new week count into code, tests and docs."""
    n, o = new["weeks"], old["weeks"]
    src = DATA_LOADER.read_text(encoding="utf-8")
    src = re.sub(
        r"^EXPECTED_WEEKS = \d+  # 23 Oct 2025 - [^;]+;",
        f"EXPECTED_WEEKS = {n}  # 23 Oct 2025 - {new['last_txt']};",
        src, flags=re.M,
    )
    DATA_LOADER.write_text(src, encoding="utf-8")
    replace_in(TEST_DV, [(f"N_WEEKS = {o}\n", f"N_WEEKS = {n}\n")])
    pairs = [
        (f"– {old['last_txt']}", f"– {new['last_txt']}"),
        (f"{o} weekly releases", f"{n} weekly releases"),
        (f"{o} releases available", f"{n} releases available"),
        (f"× {o} weeks", f"× {n} weeks"),
        (f"{old['rows']:,} rows", f"{new['rows']:,} rows"),
        (f"{old['prices']:,} city prices", f"{new['prices']:,} city prices"),
        (f"{old['zeros']} of them are zero", f"{new['zeros']} of them are zero"),
    ]
    for doc in DOCS:
        replace_in(doc, pairs)


def rebuild() -> None:
    """Rebuild processed files and dashboard chart files from the master CSV."""
    py = sys.executable.replace("pythonw.exe", "python.exe")
    run(py, "-c", (
        "from src.data_loader import load_master_csv, load_weekly_index, load_metadata;"
        "m = load_master_csv(); load_weekly_index(m, rebuild=True); load_metadata(m, rebuild=True)"
    ))
    run(py, "-m", "src.dv_data")


def git_dirty(paths: list[str]) -> bool:
    """True if any of *paths* has edits that are not committed."""
    return bool(run("git", "status", "--porcelain", "--", *paths).stdout.strip())


def push() -> None:
    """Pull other changes in, then push local commits (if any) and redeploy."""
    run("git", "pull", "--rebase", "--autostash", check=False)
    ahead = run("git", "rev-list", "--count", "@{u}..HEAD", check=False).stdout.strip()
    if ahead and ahead != "0":
        run("git", "push")
        log.info("pushed %s commit(s)", ahead)
        deploy()


def deploy() -> None:
    """Publish the dashboard to Vercel production; a failure is logged, never fatal."""
    npx = shutil.which("npx")
    if not VERCEL_LINK.exists() or npx is None:
        log.info("Vercel deploy skipped (no project link or no npx)")
        return
    res = run(npx, "-y", VERCEL_CLI, "deploy", "--prod", "--yes", check=False, cwd=DASHBOARD)
    log.info("Vercel deploy %s", "done" if res.returncode == 0 else f"FAILED ({res.returncode})")


def main() -> int:
    """Fetch new PBS weeks and publish them; return 0 when all went well."""
    LOG_FILE.parent.mkdir(exist_ok=True)
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(message)s",
        handlers=[logging.FileHandler(LOG_FILE, encoding="utf-8"), logging.StreamHandler()],
    )
    py = sys.executable.replace("pythonw.exe", "python.exe")
    try:
        if git_dirty(TOUCHED):
            log.info("skipped: data or doc files have unsaved edits; commit them first")
            return 1
        old = facts(pd.read_csv(MASTER_CSV, dtype={"week_ending": str}))
        start = old["last"] + dt.timedelta(days=WEEK_DAYS)
        today = dt.date.today()
        if start > today:
            log.info("up to date (last release %s)", old["last_txt"])
            push()
            return 0

        run(py, str(ROOT / "scripts" / "fetch_pbs_annex.py"),
            "--start", start.isoformat(), "--end", today.isoformat())
        new = facts(pd.read_csv(MASTER_CSV, dtype={"week_ending": str}))
        if new["weeks"] == old["weeks"]:
            log.info("no new PBS release yet (last %s)", old["last_txt"])
            push()
            return 0

        update_counts(old, new)
        rebuild()
        tests = run(py, "-m", "pytest", "-q", "-p", "no:cacheprovider", check=False)
        if tests.returncode != 0:
            run("git", "checkout", "--", *TOUCHED)
            log.info("tests failed: new data NOT kept; everything put back")
            return 1

        run("git", "add", "--", *TOUCHED)
        run("git", "-c", f"user.name={GIT_NAME}", "-c", f"user.email={GIT_EMAIL}",
            "commit", "-m",
            f"Add PBS release of {new['last_txt']} ({new['weeks']} weeks), auto-update")
        push()
        log.info("updated: %s -> %s weeks, last release %s",
                 old["weeks"], new["weeks"], new["last_txt"])
        return 0
    except Exception:  # keep the log useful for any failure
        log.exception("update failed")
        return 1


if __name__ == "__main__":
    sys.exit(main())
