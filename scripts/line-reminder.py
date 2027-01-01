#!/usr/bin/env python3
"""One-event reminder pilot. No credentials or LINE messages are stored in Git."""
import argparse
import base64
import getpass
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import shlex
import subprocess
import sys
import time
from datetime import datetime, date, timezone, timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import uuid

JST = timezone(timedelta(hours=9))
EVENT_ID = "2027-01-10-torioi"
EVENT_DATE = "2027-01-10"
SEND_DATE = "2027-01-09"
SEND_HOUR = 18
DATA_URL = "https://tbktk.github.io/tatsuishi-suwakai/data/events.json"
SITE_URL = "https://tbktk.github.io/tatsuishi-suwakai/events/"
STATE = Path.home() / ".local/share/suwakai-reminder"
PAIR_PATH = "/windshift-line-validation"
PORT = 18731
TARGET = f"http://127.0.0.1:{PORT}/line-webhook"
MARK = "# suwakai-torioi-20270109"

def command(*args, input=None):
    result = subprocess.run(args, input=input, text=True, capture_output=True)
    if result.returncode:
        raise RuntimeError(f"{args[0]} failed (exit {result.returncode})")
    return result.stdout

def state_dir(profile):
    target = STATE / profile
    target.mkdir(parents=True, mode=0o700, exist_ok=True)
    target.chmod(0o700)
    return target

def private_write(path, data):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as out:
        json.dump(data, out, ensure_ascii=False)
        out.write("\n")
        out.flush()
        os.fsync(out.fileno())

def read_json(path):
    with path.open(encoding="utf-8") as f:
        return json.load(f)

def api(token, endpoint, payload=None, retry_key=None):
    headers = {"Authorization": "Bearer " + token}
    if payload is not None:
        headers["Content-Type"] = "application/json"
    if retry_key:
        headers["X-Line-Retry-Key"] = retry_key
    data = json.dumps(payload, ensure_ascii=False).encode() if payload is not None else None
    request = Request("https://api.line.me/v2/bot/" + endpoint, data=data, headers=headers)
    try:
        with urlopen(request, timeout=15) as response:
            body = response.read(100000)
            return json.loads(body) if body else {}, response.headers.get("x-line-request-id", "")
    except HTTPError as exc:
        raise RuntimeError(f"LINE {endpoint.split('/')[0]} HTTP {exc.code}") from None
    except OSError:
        raise RuntimeError("LINE connection failed; acceptance unknown") from None

def signature_valid(secret, body, signature):
    expected = base64.b64encode(hmac.new(secret.encode(), body, hashlib.sha256).digest()).decode()
    return hmac.compare_digest(expected, signature or "")

def pairing_group(secret, raw, signature, phrase):
    if not signature_valid(secret, raw, signature):
        raise ValueError("invalid signature")
    payload = json.loads(raw)
    result = set()
    for event in payload.get("events", []):
        source, message = event.get("source", {}), event.get("message", {})
        group = source.get("groupId", "")
        if (event.get("type") == "message" and source.get("type") == "group"
            and message.get("type") == "text" and message.get("text") == phrase
            and re.fullmatch(r"C[0-9a-fA-F]{32}", group)):
            result.add(group)
    if len(result) > 1:
        raise ValueError("ambiguous group")
    return next(iter(result), None)

def format_message(event, test=False):
    if event.get("id") != EVENT_ID or event.get("startDate") != EVENT_DATE or event.get("endDate") != EVENT_DATE:
        raise ValueError("target event/date changed; confirmation required")
    if event.get("name") != "鳥追い祭り・お炊き上げ":
        raise ValueError("target event name changed; confirmation required")
    # Never infer missing time, venue or notes. Do not publish an old cached event.
    d = date.fromisoformat(event["startDate"])
    weekday = "月火水木金土日"[d.weekday()]
    lines = ["【検証用・実グループ送信ではありません】"] if test else []
    lines += ["【行事のお知らせ】", f"明日は「{event['name']}」です。" if not test else f"「{event['name']}」の前日通知のテストです。",
              f"開催日：{d.month}月{d.day}日（{weekday}）"]
    start, end = event.get("startTime"), event.get("endTime")
    for value in (start, end):
        if value is not None and not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", value):
            raise ValueError("invalid time")
    if start and end and start >= end:
        raise ValueError("invalid time range")
    if start or end:
        lines.append("時間：" + ((start[1:] if start and start.startswith("0") else start or "") + "〜" + (end[1:] if end and end.startswith("0") else end or "")))
    if event.get("location"):
        lines.append("場所：" + event["location"])
    if event.get("notes"):
        lines.append("案内：" + event["notes"])
    lines += ["行事予定はこちら", SITE_URL]
    return "\n".join(lines)

def fetch_message(test=False):
    with urlopen(DATA_URL, timeout=15) as r:
        if r.geturl() != DATA_URL:
            raise RuntimeError("unexpected event data URL")
        data = json.loads(r.read(200000))
    matching = [e for e in data if e.get("id") == EVENT_ID]
    if len(matching) != 1:
        raise ValueError("target event not uniquely present")
    return format_message(matching[0], test)

def funnel_status():
    return json.loads(command("tailscale", "serve", "status", "--json"))

def pairing_route(config):
    web = config.get("Web", {})
    active = [key for key in web if key.endswith(":8443") and config.get("AllowFunnel", {}).get(key) is True]
    if len(active) != 1:
        raise RuntimeError("existing public 8443 Funnel not confirmed")
    key = active[0]
    handlers = web[key]["Handlers"]
    # A route using the same prefix or a child prefix is unsafe to replace.
    if any(p == PAIR_PATH or p.startswith(PAIR_PATH + "/") for p in handlers):
        raise RuntimeError("validation route already exists; stop without changing Funnel")
    return key

def without_pairing_route(config, key):
    clone = json.loads(json.dumps(config))
    handler = clone["Web"][key]["Handlers"].pop(PAIR_PATH, None)
    if not handler or handler.get("Proxy") != TARGET:
        raise RuntimeError("validation path ownership not confirmed")
    return clone

def pair(profile):
    path = state_dir(profile) / "config.json"
    if path.exists():
        raise RuntimeError("profile already paired; don't overwrite")
    print("Use only the designated", profile, "LINE Official Account (free plan).")
    if input("Confirm group participation enabled and auto replies disabled [YES]: ") != "YES":
        raise RuntimeError("account setup not confirmed")
    token = getpass.getpass("LINE channel access token: ").strip()
    secret = getpass.getpass("LINE channel secret: ").strip()
    if not token or not secret:
        raise RuntimeError("missing local credentials")
    if profile == "production":
        test_cfg = read_json(state_dir("test") / "config.json")
        if token == test_cfg["token"]:
            raise RuntimeError("use a separate production LINE account")
    before = funnel_status()
    key = pairing_route(before)
    phrase = "連携 " + secrets.token_hex(8)
    found = []

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args):
            pass
        def do_POST(self):
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 65536:
                    raise ValueError("body size")
                body = self.rfile.read(size)
                group = pairing_group(secret, body, self.headers.get("X-Line-Signature"), phrase)
                if group and not found:
                    found.append(group)
                self.send_response(200)
            except (ValueError, TypeError, json.JSONDecodeError):
                self.send_response(400)
            self.end_headers()

    server = HTTPServer(("127.0.0.1", PORT), Handler)
    server.timeout = 2
    route_added = False
    args = ("tailscale", "funnel", "--bg", "--https=8443", "--set-path=" + PAIR_PATH, TARGET)
    try:
        command(*args)
        route_added = True
        if without_pairing_route(funnel_status(), key) != before:
            raise RuntimeError("existing Funnel routes changed; stop")
        print("Webhook URL:", "https://" + key + PAIR_PATH, flush=True)
        print("Set Webhook URL in LINE Developers; verify and enable it. Invite account to the designated group.")
        print("Send this exact pairing phrase in THAT group:", phrase, flush=True)
        deadline = time.monotonic() + 600
        while not found and time.monotonic() < deadline:
            server.handle_request()
        if not found:
            raise RuntimeError("pairing timeout")
        group = found[0]
        if profile == "production" and group == test_cfg["group"]:
            raise RuntimeError("production group must differ from test")
        summary, _ = api(token, "group/" + group + "/summary")
        print("Verified group name:", summary.get("groupName", "(unknown)"))
        print("Confirm that the displayed group is the intended", profile, "group.")
        if input("Enter YES to confirm: ") != "YES":
            raise RuntimeError("group not confirmed")
        private_write(path, {"token": token, "group": group, "profile": profile})
        print("PAIRING=PASS")
    finally:
        server.server_close()
        if route_added:
            current = funnel_status()
            # Never change another route; do not remove a route that changed ownership.
            without_pairing_route(current, key)
            command(*args, "off")
            if funnel_status() != before:
                raise RuntimeError("Funnel restore mismatch; inspect existing paths")
            print("EXISTING_ROUTES_RESTORED=PASS")
    print("Disable the pairing webhook for this LINE account; push does not require a webhook.")

def quota_check(cfg):
    token, group = cfg["token"], cfg["group"]
    quota, _ = api(token, "message/quota")
    usage, _ = api(token, "message/quota/consumption")
    members, _ = api(token, "group/" + group + "/members/count")
    value, used, count = quota.get("value"), usage.get("totalUsage"), members.get("count")
    if quota.get("type") != "limited" or not all(type(n) is int and n >= 0 for n in (value, used, count)):
        raise RuntimeError("free messaging allowance cannot be verified")
    if value > 200 or count == 0 or used + count > value:
        raise RuntimeError("free messaging allowance insufficient or not confirmed")
    print(f"QUOTA_CHECK=PASS (remaining={value-used}; group members={count})")

def send(profile, now=None):
    now = now or datetime.now(JST)
    if profile == "production":
        if now.date().isoformat() != SEND_DATE or now.hour != SEND_HOUR or now.minute >= 15:
            print("Outside authorized send window; no transmission.")
            return
        if not (state_dir(profile) / "armed.json").exists():
            raise RuntimeError("production schedule not armed")
    d = state_dir(profile)
    cfg = read_json(d / "config.json")
    if cfg["profile"] != profile:
        raise RuntimeError("profile mismatch")
    message = fetch_message(test=profile == "test")
    quota_check(cfg)
    claim = d / "torioi-20270109.claim"
    retry_key = str(uuid.uuid4())
    # Claim before the request. No automatic retries even if acceptance is unknown.
    private_write(claim, {"retry_key": retry_key, "created": now.isoformat()})
    _, receipt = api(cfg["token"], "message/push",
        {"to": cfg["group"], "messages": [{"type": "text", "text": message}]}, retry_key)
    private_write(d / "receipt.json", {"accepted": True, "request_id": receipt, "at": datetime.now(JST).isoformat()})
    print("LINE_PUSH_ACCEPTED=PASS request_id=" + receipt)

def arm():
    d = state_dir("production")
    if not (state_dir("test") / "receipt.json").exists():
        raise RuntimeError("test API acceptance not recorded")
    if input("Confirm you actually saw the test message in the test LINE group [YES]: ") != "YES":
        raise RuntimeError("test delivery not confirmed")
    print("Schedule one notification on 2027-01-09 at 18:00 JST.")
    if input("Confirm production schedule and target [YES]: ") != "YES":
        raise RuntimeError("schedule not authorized")
    cfg = read_json(d / "config.json")
    quota_check(cfg)
    target = datetime(2027, 1, 9, SEND_HOUR, tzinfo=JST).astimezone()
    if target <= datetime.now().astimezone():
        raise RuntimeError("scheduled time has already passed")
    command("systemctl", "is-active", "cron")
    res = subprocess.run(["crontab", "-l"], text=True, capture_output=True, env={**os.environ, "LC_ALL": "C"})
    if res.returncode and not (res.returncode == 1 and "no crontab for" in res.stderr):
        raise RuntimeError("could not read existing user crontab")
    before = res.stdout if res.returncode == 0 else ""
    if any(re.match(r"\s*(?:CRON_TZ|TZ)\s*=", line) for line in before.splitlines()):
        raise RuntimeError("existing crontab timezone override; inspect manually")
    if MARK in before:
        raise RuntimeError("schedule already present")
    log = d / "run.log"
    fd = os.open(log, os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
    os.close(fd)
    job = " ".join(shlex.quote(s) for s in (sys.executable, str(Path(__file__).resolve()), "send-production"))
    job = job + " >>" + shlex.quote(str(log)) + " 2>&1"
    if "%" in job or "\n" in job:
        raise RuntimeError("unsupported cron path")
    line = f"{target.minute} {target.hour} {target.day} {target.month} * {job} {MARK}\n"
    private_write(d / "armed.json", {"date": SEND_DATE, "hour_jst": SEND_HOUR})
    try:
        command("crontab", "-", input=(before.rstrip("\n") + "\n" if before else "") + line)
    except Exception:
        (d / "armed.json").unlink()
        raise
    if line.strip() not in command("crontab", "-l"):
        raise RuntimeError("cron registration not confirmed; inspect before retrying")
    print("SCHEDULE_REGISTERED=PASS (2027-01-09 18:00 JST)")
    print("Only that date and time can send; this job refuses repeat sends.")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["preview", "test", "prepare-production", "arm", "send-production"])
    mode = parser.parse_args().mode
    if mode == "preview":
        print(fetch_message())
    elif mode == "test":
        pair("test")
        print("Automatic test notification in 30 seconds.", flush=True)
        time.sleep(30)
        send("test")
    elif mode == "prepare-production":
        if not (state_dir("test") / "receipt.json").exists():
            raise RuntimeError("complete test first")
        if input("Confirm the test was actually received [YES]: ") != "YES":
            raise RuntimeError("test receipt not confirmed")
        pair("production")
    elif mode == "arm":
        arm()
    else:
        send("production")

if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, ValueError, OSError, KeyError) as exc:
        # No tokens, group IDs, messages, or raw HTTP responses in logs.
        if isinstance(exc, FileExistsError):
            print("STOP: state already exists; no repeated transmission.", file=sys.stderr)
        elif isinstance(exc, (RuntimeError, ValueError)):
            print("STOP:", str(exc), file=sys.stderr)
        else:
            print("STOP: local configuration or I/O error", file=sys.stderr)
        sys.exit(1)
