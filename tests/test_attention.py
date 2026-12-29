import json
import math
from pathlib import Path
import unittest

from attention import K, Q, TOKENS, V, attention, example


class AttentionTests(unittest.TestCase):
    def test_scaled_dot_product_and_value_mix(self):
        # The logits differ by one after both scaling and temperature.
        result = attention([[0, 0], [2, 0]], [[0, 0], [1, 0]], [[2], [6]],
                           temperature=math.sqrt(2))
        p = math.e / (1 + math.e)
        self.assertAlmostEqual(result["weights"][1][1], p)
        self.assertAlmostEqual(result["outputs"][1][0], 2 + 4 * p)

    def test_normalization_and_mask(self):
        for causal in (True, False):
            for temperature in (0.1, 1, 10):
                result = attention(Q, K, V, causal=causal, temperature=temperature)
                for i, row in enumerate(result["weights"]):
                    self.assertEqual(len(row), len(TOKENS))
                    self.assertAlmostEqual(sum(row), 1)
                    self.assertTrue(all(0 <= p <= 1 for p in row))
                    if causal:
                        self.assertTrue(all(p == 0 for p in row[i + 1:]))
                        self.assertGreater(row[i], 0)

    def test_future_changes_cannot_affect_prefix(self):
        original = attention(Q, K, V)
        changed = attention(Q, K[:3] + [[500, 300]] * 2, V[:3] + [[-80, 90]] * 2)
        self.assertEqual(original["outputs"][:3], changed["outputs"][:3])
        self.assertEqual(original["weights"][:3], changed["weights"][:3])

    def test_reached_changes_focus(self):
        masked = attention(Q, K, V)["weights"][2]
        opened = attention(Q, K, V, causal=False)["weights"][2]
        self.assertGreater(masked[1], 0.88)
        self.assertEqual(masked[4], 0)
        self.assertGreater(opened[4], 0.87)

    def test_lower_temperature_sharpens_the_peak(self):
        peak = [attention(Q, K, V, temperature=t)["weights"][2][1]
                for t in (0.25, 1, 5)]
        self.assertGreater(peak[0], peak[1])
        self.assertGreater(peak[1], peak[2])

    def test_large_logits_are_stable(self):
        result = attention([[1], [1]], [[10000], [10000]], [[2], [4]])
        self.assertEqual(result["weights"][1], [0.5, 0.5])
        self.assertEqual(result["outputs"][1], [3])

    def test_invalid_inputs(self):
        for t in (0, -1, math.nan, math.inf, False, "cold"):
            with self.subTest(temperature=t), self.assertRaises(ValueError):
                attention(Q, K, V, temperature=t)
        for args in (([], K, V), (Q, K[:-1], V), (Q, [[1]] * 5, V),
                     (Q, K, [[1], [1, 2]] + V[2:]), (Q, K, [[]] * 5),
                     (Q, K, [[math.nan, 0]] * 5), (Q, [[math.inf, 1]] * 5, V)):
            with self.subTest(args=args), self.assertRaises(ValueError):
                attention(*args)
        with self.assertRaises(ValueError):
            attention(Q, K, V, causal="no")

    def test_browser_fixture_matches_reference(self):
        path = Path(__file__).resolve().parents[1] / "docs" / "example.js"
        js = path.read_text(encoding="utf-8").strip()
        self.assertTrue(js.startswith("window.EXAMPLE = ") and js.endswith(";"))
        actual = json.loads(js.split(" = ", 1)[1][:-1])
        reference = example()
        for key in ("tokens", "q", "k", "v"):
            self.assertEqual(actual[key], reference[key])
        # exp() can differ by one rounding step across platforms.
        for mode in ("masked", "open"):
            for field in ("weights", "outputs"):
                rows = actual[mode][field]
                self.assertEqual(len(rows), len(TOKENS))
                for row, expected in zip(rows, reference[mode][field]):
                    self.assertEqual(len(row), len(expected))
                    for value, target in zip(row, expected):
                        self.assertAlmostEqual(value, target, places=12)


if __name__ == "__main__":
    unittest.main()
