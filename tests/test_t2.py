import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts", "t2"))
import pandas as pd
import adjust


def test_no_correction_within_20_percent():
    dev, f = adjust.month_factor(110.0, 100.0, 0.0)
    assert f is None and abs(dev - 0.1) < 1e-9


def test_correction_rescales_non_planned_part_only():
    dev, f = adjust.month_factor(150.0, 100.0, 20.0)  # non-planned 130 -> 80
    assert abs(f - 80 / 130) < 1e-9
    day = pd.Series([10.0, 10.0])
    pm = pd.Series([0.0, 4.0])
    out = adjust.apply_month(day, pm, 0.5)
    assert out.tolist() == [5.0, 4.0 + 3.0]
