import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch

import workspace


class SlugifyTests(unittest.TestCase):
    def test_removes_prompt_and_app_boilerplate(self):
        self.assertEqual(workspace.slugify("A to-do list application plan"), "to-do-list")
        self.assertEqual(workspace.slugify("Build me a simple budget tracker app with steps"), "budget-tracker")
        self.assertEqual(
            workspace.slugify("I want to build tic toc toe game I want"),
            "tic-toc-toe",
        )

    def test_keeps_the_core_name_and_limits_its_length(self):
        self.assertEqual(workspace.slugify("A tic-tac-toe game"), "tic-tac-toe")
        self.assertLessEqual(len(workspace.slugify("x" * 60)), 40)


class WorkspaceEntryTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.workspace_path = Path(self.temp_dir.name).resolve()
        patcher = patch.object(workspace, "WORKSPACE", self.workspace_path)
        patcher.start()
        self.addCleanup(patcher.stop)

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_create_rename_and_delete_entries(self):
        (self.workspace_path / "plans").mkdir()
        file_path = workspace.create_entry("plans", "first.md", "file")
        self.assertEqual(file_path, "plans/first.md")
        with self.assertRaises(FileExistsError):
            workspace.create_entry("plans", "first.md", "file")
        with self.assertRaises(ValueError):
            workspace.create_entry("plans", "../outside.md", "file")

        renamed_path = workspace.rename_entry(file_path, "second.md")
        self.assertEqual(renamed_path, "plans/second.md")
        self.assertTrue((self.workspace_path / renamed_path).is_file())

        workspace.delete_entry("plans")
        self.assertFalse((self.workspace_path / "plans").exists())

    def test_rejects_workspace_root_operations(self):
        with self.assertRaises(ValueError):
            workspace.delete_entry(".")
        with self.assertRaises(ValueError):
            workspace.rename_entry(".", "renamed")


if __name__ == "__main__":
    unittest.main()
