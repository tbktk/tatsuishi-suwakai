"""Synthetic acceptance tests; no network, LINE credentials or real group."""
import base64
import hashlib
import hmac
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from datetime import datetime

spec = importlib.util.spec_from_file_location("reminder", Path(__file__).with_name("line-reminder.py"))
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)
GROUP = "C" + "1"*32
EVENT = {
    "id": r.EVENT_ID, "name": "鳥追い祭り・お炊き上げ", "startDate": r.EVENT_DATE,
    "endDate": r.EVENT_DATE, "startTime": "09:00", "endTime": "12:00",
    "location": "諏訪神社および各戸", "notes": None,
}

class Tests(unittest.TestCase):
    def test_pairing(self):
        data = {"events": [{"type": "message", "source": {"type": "group", "groupId": GROUP},
            "message": {"type": "text", "text": "連携 sample"}}]}
        raw = json.dumps(data, ensure_ascii=False).encode()
        sig = base64.b64encode(hmac.new(b"synthetic", raw, hashlib.sha256).digest()).decode()
        self.assertEqual(r.pairing_group("synthetic", raw, sig, "連携 sample"), GROUP)
        self.assertIsNone(r.pairing_group("synthetic", raw, sig, "wrong"))
        with self.assertRaises(ValueError):
            r.pairing_group("synthetic", raw, "invalid", "連携 sample")
        data["events"][0]["source"]["type"] = "user"
        raw = json.dumps(data, ensure_ascii=False).encode()
        sig = base64.b64encode(hmac.new(b"synthetic", raw, hashlib.sha256).digest()).decode()
        self.assertIsNone(r.pairing_group("synthetic", raw, sig, "連携 sample"))

    def test_message(self):
        message = r.format_message(EVENT)
        self.assertIn("1月10日（日）", message)
        self.assertIn("9:00〜12:00", message)
        self.assertIn("諏訪神社および各戸", message)
        self.assertNotIn("主催", message)
        self.assertIn("検証用", r.format_message(EVENT, True))
        missing = r.format_message({**EVENT, "startTime": None, "endTime": None, "location": None})
        self.assertNotIn("時間：", missing)
        self.assertNotIn("場所：", missing)
        with self.assertRaises(ValueError):
            r.format_message({**EVENT, "startDate": "2027-01-11"})

    def test_routes(self):
        key = "example.ts.net:8443"
        before = {"Web": {key: {"Handlers": {"/api/webhooks/line": {"Proxy": "http://127.0.0.1:3008/api/webhooks/line"}, "/api/webhooks/stripe-connect": {"Proxy": "http://127.0.0.1:3008/api/webhooks/stripe-connect"}}}}, "AllowFunnel": {key: True}}
        self.assertEqual(r.pairing_route(before), key)
        after = json.loads(json.dumps(before))
        after["Web"][key]["Handlers"][r.PAIR_PATH] = {"Proxy": r.TARGET}
        self.assertEqual(r.without_pairing_route(after, key), before)
        with self.assertRaises(RuntimeError):
            r.pairing_route(after)
        after["Web"][key]["Handlers"][r.PAIR_PATH]["Proxy"] = "other"
        with self.assertRaises(RuntimeError):
            r.without_pairing_route(after, key)

    def test_send_guard_and_duplicate(self):
        with tempfile.TemporaryDirectory() as td, patch.object(r, "STATE", Path(td)):
            d = r.state_dir("production")
            r.private_write(d/"config.json", {"token":"synthetic", "group":GROUP, "profile":"production"})
            r.private_write(d/"armed.json", {"date":r.SEND_DATE})
            counter = []
            def fake_api(token, endpoint, payload=None, retry_key=None):
                if endpoint == "message/push":
                    counter.append(payload)
                    return {}, "fake-id"
                if endpoint == "message/quota": return {"type":"limited","value":200}, ""
                if endpoint == "message/quota/consumption": return {"totalUsage":1}, ""
                return {"count":2}, ""
            with patch.object(r, "fetch_message", return_value=r.format_message(EVENT)), patch.object(r, "api", side_effect=fake_api):
                r.send("production", datetime(2027,1,8,18,tzinfo=r.JST))
                self.assertEqual(counter, [])
                r.send("production", datetime(2027,1,9,18,tzinfo=r.JST))
                self.assertEqual(len(counter), 1)
                self.assertEqual(counter[0]["to"], GROUP)
                with self.assertRaises(FileExistsError):
                    r.send("production", datetime(2027,1,9,18,tzinfo=r.JST))
                self.assertEqual(len(counter), 1)
                self.assertTrue(r.read_json(d/"receipt.json")["accepted"])

    def test_quota_no_push(self):
        with patch.object(r, "api", side_effect=[({"type":"limited","value":200},""),({"totalUsage":199},""),({"count":2},"")]):
            with self.assertRaises(RuntimeError):
                r.quota_check({"token":"synthetic","group":GROUP})

if __name__ == "__main__":
    unittest.main()
