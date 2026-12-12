"""Check the same ID, outcome and inventory references the Unity player reads."""

import csv
import re
import unittest
from pathlib import Path


TABLES = Path(__file__).resolve().parents[1] / "Project-T/Assets/Resources/Table"


class StoryTablesTest(unittest.TestCase):
    def table(self, folder, name):
        with (folder / f"{name}.csv").open(encoding="utf-8-sig", newline="") as stream:
            header, _, _, *rows = csv.reader(stream)
        for row in rows:
            self.assertEqual(len(row), len(header), (folder.name, name, row[0]))
        indexed = {r[0]: dict(zip(header, r)) for r in rows}
        self.assertEqual(len(indexed), len(rows), f"Duplicate ID in {folder}/{name}")
        return indexed

    def check_pack(self, folder):
        stories, loads, choices, items, resources, endings = [
            self.table(folder, name) for name in
            ("Story", "Story_load", "Choice", "Item_Definition", "Resource", "Ending")
        ]
        self.assertEqual(stories.keys(), loads.keys())
        self.assertEqual(stories.keys(), resources.keys())
        edges = {}
        used_choices = set()
        for story, row in loads.items():
            self.assertTrue(stories[story]["story"].strip(), story)
            image = resources[story]["Illustration"]
            if image:
                self.assertTrue((TABLES.parent / "Art" / image).is_file(), image)
            for slot in ("Target1", "Target2"):
                item = row[slot + "_type"]
                if item != "Null":
                    self.assertIn(item, items)
                    int(row[slot + "_change_value"])

            group = row["choice_group_ID"]
            targets = set()
            for n in range(1, 5):
                key = group + str(n)
                if key not in choices:
                    continue
                used_choices.add(key)
                choice = choices[key]
                self.assertEqual(choice["choice_group_ID"], group)
                self.assertTrue(choice["choice_text_ID"].strip(), key)
                for field in ("hidden_Choice_condition_type", "condition1_type", "condition2_type"):
                    if choice[field] != "Null":
                        self.assertIn(choice[field], items)
                first = choice["condition1_type"] != "Null"
                second = choice["condition2_type"] != "Null"
                for field, required in (("fail_result", True), ("Condition1_result", first),
                                        ("Condition2_result", second), ("And_result", first and second)):
                    result = choice[field]
                    if not result and not required:
                        continue
                    self.assertRegex(result, r"^[RE]\d+_P\d+(?:_[RE]\d+_P\d+)*$", key)
                    pairs = re.findall(r"([RE])(\d+)_P(\d+)", result)
                    self.assertEqual(sum(int(weight) for _, _, weight in pairs), 100, key)
                    for kind, number, weight in pairs:
                        dest = ("Story_" if kind == "R" else "Ending_") + number
                        self.assertIn(dest, stories if kind == "R" else endings, key)
                        if int(weight) > 0:
                            targets.add(dest)
            self.assertTrue(targets, story)
            edges[story] = targets

        self.assertEqual(used_choices, choices.keys())
        reached = set()
        pending = ["Story_0000"]
        while pending:
            node = pending.pop()
            if node not in reached:
                reached.add(node)
                pending.extend(edges.get(node, ()))
        self.assertEqual(reached, stories.keys() | endings.keys())

    def test_ryta(self):
        self.check_pack(TABLES / "RYTA")

    def test_lab(self):
        self.check_pack(TABLES / "theLAB")

    def test_lab_questions_can_be_asked_once(self):
        folder = TABLES / "theLAB"
        choices = self.table(folder, "Choice")
        loads = self.table(folder, "Story_load")
        for row in choices.values():
            flag = row["hidden_Choice_condition_type"]
            if not flag.startswith(("Item_c0c", "Item_c1c")):
                continue
            with self.subTest(choice=row["choice_text_ID"]):
                self.assertEqual(row["hidden_Choice_condition_Standard"], "Equal")
                self.assertEqual(row["hidden_Choice_condition_value"], "0")
                target = "Story_" + row["fail_result"].split("_")[0][1:]
                self.assertEqual(loads[target]["Target1_type"], flag)
                self.assertEqual(loads[target]["Target1_change_value"], "1")


if __name__ == "__main__":
    unittest.main()
