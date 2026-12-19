"""Tests for src/dv_data.py (DV_PLAN Task 3)."""

import json
import math

import numpy as np
import pytest

from src import dv_data as dv

N_ITEMS = 51
N_WEEKS = 58
N_CITIES = 17
N_ZERO_PRICES = 3 * N_WEEKS  # IRRI rice is never sold in Gujranwala, Sialkot, Lahore


@pytest.fixture(scope="module")
def loaded():
    return dv.load_data()


@pytest.fixture(scope="module")
def files(loaded):
    master, groups = loaded
    return dv.build_all(master, groups)


def test_master_shape(loaded):
    master, _ = loaded
    assert master.shape[0] == N_ITEMS * N_WEEKS


def test_zero_prices_become_nan(loaded):
    master, _ = loaded
    city_cols = [f"{c}_avg" for c in dv.CITIES]
    assert (master[city_cols] == 0).sum().sum() == 0
    assert master[city_cols].isna().sum().sum() == N_ZERO_PRICES


def test_all_files_present(files):
    assert set(files) == {"meta", "v1", "v2", "v3", "v4", "v5", "v6", "v7", "v8"}


def test_json_serialisable_without_nan(files):
    for payload in files.values():
        json.dumps(payload, allow_nan=False)


def test_meta(files):
    meta = files["meta"]
    assert len(meta["weeks"]) == N_WEEKS
    assert meta["weeks"] == sorted(meta["weeks"])
    assert len(meta["items"]) == N_ITEMS
    assert len(meta["cities"]) == N_CITIES
    assert len(meta["groups"]) == 4


def test_v1_shape(files):
    items = files["v1"]["items"]
    assert len(items) == N_ITEMS
    assert all(len(i["national_avg"]) == N_WEEKS for i in items)


def test_v3_nulls_for_not_sold(files):
    v3 = files["v3"]
    assert len(v3["cities"]) == N_CITIES
    n_null = 0
    for item in v3["items"]:
        assert len(item["prices"]) == N_WEEKS
        for week in item["prices"]:
            assert len(week) == N_CITIES
            n_null += sum(p is None for p in week)
            assert all(p is None or p > 0 for p in week)
    assert n_null == N_ZERO_PRICES


def test_v2_and_v7_centre_on_100(files):
    for row in files["v7"]["rows"]:
        assert len(row["relative"]) == N_WEEKS
    latest = [c["relative"][-1] for c in files["v2"]["cities"]]
    assert 90 < np.mean(latest) < 110


def test_v4_sorted_desc(files):
    vals = [i["mean_abs_weekly_pct"] for i in files["v4"]["items"]]
    assert len(vals) == N_ITEMS
    assert vals == sorted(vals, reverse=True)
    assert all(v >= 0 for v in vals)


def test_v5_index_starts_at_100(files):
    v5 = files["v5"]
    assert len(v5["national"]) == N_WEEKS
    assert v5["national"][0] == 100.0
    assert len(v5["cities"]) == N_CITIES
    assert all(math.isclose(s[0], 100.0) for s in v5["cities"].values())
    assert len(v5["notes"]) == dv.N_ANNOTATIONS


def test_v6_groups(files):
    groups = files["v6"]["groups"]
    assert len(groups) == 4
    assert sum(g["n_items"] for g in groups) == N_ITEMS
    assert all(g["index"][0] == 100.0 for g in groups)


def test_v8_gap(files):
    items = files["v8"]["items"]
    assert len(items) == N_ITEMS
    for i in items:
        assert i["cheapest_price"] <= i["dearest_price"]
        assert i["gap_pct"] >= 0
    gaps = [i["gap_pct"] for i in items]
    assert gaps == sorted(gaps, reverse=True)
