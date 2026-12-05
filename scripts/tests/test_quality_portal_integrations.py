"""The public portal must not present an old integration run as current."""

import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("quality_portal", ROOT / "scripts/build-quality-portal.py")
portal = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(portal)
MAIN_SHA = "a" * 40
OLD_SHA = "b" * 40


class IntegrationPortalTests(unittest.TestCase):
    def render_for(self, integration_sha):
        run = {
            "id": 42,
            "head_sha": integration_sha,
            "status": "completed",
            "conclusion": "success",
            "created_at": "2026-11-12T20:00:00Z",
            "run_started_at": "2026-11-12T20:00:01Z",
            "updated_at": "2026-11-12T20:00:12Z",
            "html_url": "https://github.com/VERA-GRC-IRM/VERA/actions/runs/42",
        }

        def response(path):
            if path.endswith("/commits/main"):
                return {"sha": MAIN_SHA}
            if "microsoft-integration-proof.yml/runs" in path:
                return {"workflow_runs": [run]}
            return {"workflow_runs": []}

        with tempfile.TemporaryDirectory() as directory, \
             patch.object(portal, "request_json", side_effect=response), \
             patch.object(portal, "latest_quality_release", return_value=None):
            output = Path(directory)
            portal.render(output)
            return (output / "index.html").read_text(encoding="utf-8"), \
                json.loads((output / "status.json").read_text(encoding="utf-8"))

    def test_current_run_has_visible_evidence_and_correct_scope(self):
        html, status = self.render_for(MAIN_SHA)
        entry = next(row for row in status["workflows"]
                     if row["workflow"] == "microsoft-integration-proof.yml")
        self.assertEqual(entry["status"], "Aprobada")
        self.assertEqual(entry["duration_seconds"], 11)
        self.assertIn('id="integraciones-microsoft"', html)
        self.assertIn('id="integration-run-link"', html)
        self.assertIn("datos sintéticos", html)
        self.assertIn("Power BI Service", html)

    def test_old_run_is_marked_historical(self):
        html, status = self.render_for(OLD_SHA)
        entry = next(row for row in status["workflows"]
                     if row["workflow"] == "microsoft-integration-proof.yml")
        self.assertEqual(entry["status"], "Histórica")
        self.assertIn('id="integration-status">Histórica</span>', html)


class CurrentQualityEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.run = {
            "id": 42, "run_attempt": 2, "head_sha": MAIN_SHA,
            "status": "completed", "conclusion": "success",
        }
        self.report = {
            "schemaVersion": 1, "commit": MAIN_SHA, "testedSha": MAIN_SHA,
            "status": "PASS", "durationSeconds": 18.5,
            "metrics": {
                "tests": {"total": 308, "passed": 308, "failed": 0},
                "frontendTests": {"total": 37, "passed": 37, "failed": 0},
                "backendCoverage": {"linesPercent": 92.38, "branchesPercent": 80.77, "functionsPercent": 94.76},
                "traceability": {"totalCases": 78, "casesWithRelatedSources": 69},
                "private_fixture_field": "do not publish this field",
            },
        }

    def evidence_for(self, artifacts):
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr("quality-report.json", json.dumps(self.report))
            archive.writestr("ai-evaluation.json", json.dumps({
                "commit": MAIN_SHA, "modelCalls": 0, "total": 26, "passed": 26, "failed": 0,
                "scenarios": [{"private": "do not publish"}],
            }))
        with patch.object(portal, "request_json", return_value={"artifacts": artifacts}), \
             patch.object(portal, "request_bytes", return_value=buffer.getvalue()) as download:
            evidence = portal.current_quality_evidence(self.run, MAIN_SHA)
            return evidence, download.call_args

    def test_exact_attempt_whitelists_public_aggregates(self):
        evidence, download = self.evidence_for([
            {"id": 1, "name": "vera-quality-report-42-1", "expired": False},
            {"id": 2, "name": "vera-quality-report-42-2", "expired": False},
        ])
        self.assertTrue(download.args[0].endswith("/artifacts/2/zip"))
        self.assertEqual(evidence["run_attempt"], 2)
        self.assertEqual(evidence["backend"]["total"], 308)
        self.assertEqual(evidence["frontend"]["total"], 37)
        self.assertEqual(evidence["ai_synthetic"]["passed"], 26)
        self.assertEqual(evidence["traceability"], {"planned": 78, "related": 69})
        self.assertNotIn("private", json.dumps(evidence))

    def test_expired_or_previous_attempt_is_unavailable(self):
        evidence, download = self.evidence_for([
            {"id": 1, "name": "vera-quality-report-42-1", "expired": False},
            {"id": 2, "name": "vera-quality-report-42-2", "expired": True},
        ])
        self.assertIsNone(evidence)
        self.assertIsNone(download)

    def test_report_sha_must_match_the_commit_actually_tested(self):
        self.report["testedSha"] = OLD_SHA
        evidence, _ = self.evidence_for(
            [{"id": 2, "name": "vera-quality-report-42-2", "expired": False}])
        self.assertIsNone(evidence)

    def test_failure_preserves_observed_results(self):
        self.run["conclusion"] = "failure"
        self.report["status"] = "FAIL"
        self.report["metrics"]["tests"] = {"total": 15, "passed": 13, "failed": 2}
        self.report["metrics"]["frontendTests"] = None
        evidence, _ = self.evidence_for(
            [{"id": 2, "name": "vera-quality-report-42-2", "expired": False}])
        self.assertEqual(evidence["report_status"], "FAIL")
        self.assertEqual(evidence["backend"]["failed"], 2)
        self.assertIsNone(evidence["frontend"])


if __name__ == "__main__":
    unittest.main()
