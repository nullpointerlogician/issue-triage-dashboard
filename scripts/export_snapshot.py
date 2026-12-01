#!/usr/bin/env python3
"""Export a snapshot from the offline pipeline DB to dashboard_data.json
for the public triage-dashboard sub-project.

Reads from the sibling offline pipeline repo's SQLite DB
(writes nothing upstream — read-only mirror).
Writes to issue-triage-dashboard/dashboard_data.json relative to this script.
"""
import sqlite3
import json
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
DB_PATH = REPO_ROOT.parent / "gh-repo-issues-pipeline" / "hermes-issues.db"
OUT_PATH = REPO_ROOT / "dashboard_data.json"

FIX_RE = re.compile(r"\b(close|closes|closed|fix|fixes|fixed|resolve|resolves|resolved)\b", re.IGNORECASE)
TEST_RE = re.compile(r"\b(test|tests|testing|pytest|unittest|spec|specs)\b", re.IGNORECASE)
BUG_LABEL_RE = re.compile(r"\bbug\b", re.IGNORECASE)

def pr_compliance_score(pr: dict) -> dict:
    """Score a PR (0-100) on how close it is to being merge-ready.

    Hermes CONTRIBUTING.md priorities:
    1. Bug fixes are top priority
    2. PRs should be focused, well-tested, small diffs
    3. Maintainer review gates merging
    """
    score = 0
    factors = []

    state = (pr.get("state") or "").lower()
    if state == "open":
        score += 25
        factors.append("open")
    elif state == "merged":
        score += 20
        factors.append("merged")
    elif state == "closed":
        score += 5
        factors.append("closed")

    body = pr.get("body") or ""
    if FIX_RE.search(body):
        score += 15
        factors.append("references-issue")

    reviews = pr.get("reviews") or []
    if isinstance(reviews, str):
        try:
            reviews = json.loads(reviews)
        except Exception:
            reviews = []
    review_count = len(reviews)
    score += min(review_count * 10, 30)
    if review_count:
        factors.append(f"{review_count} review(s)")

    comments = pr.get("comments") or 0
    score += min(int(comments) * 5, 20)
    if comments:
        factors.append(f"{comments} comment(s)")

    additions = int(pr.get("additions") or 0)
    deletions = int(pr.get("deletions") or 0)
    total_lines = additions + deletions
    if total_lines < 100:
        score += 10
        factors.append("small diff")
    elif total_lines < 500:
        score += 5
        factors.append("medium diff")

    changed_files = int(pr.get("changed_files") or 0)
    if changed_files and changed_files < 5:
        score += 5
        factors.append("few files")

    updated_at = pr.get("updated_at")
    if updated_at:
        try:
            dt = datetime.fromisoformat(updated_at.replace("Z", "+00:00"))
            days = (datetime.now(timezone.utc) - dt).days
            if days < 7:
                score += 10
                factors.append(f"recent activity ({days}d)")
            elif days > 90:
                score -= 10
                factors.append(f"stale ({days}d)")
        except Exception:
            pass

    title = pr.get("title") or ""
    combined = f"{title} {body}"
    if TEST_RE.search(combined):
        score += 8
        factors.append("test-related")

    if additions > 0 and TEST_RE.search(combined) and total_lines >= 20:
        score += 7
        factors.append("likely includes tests")

    score = min(score, 100)
    return {"score": score, "factors": factors}


def issue_urgency(issue: dict) -> tuple[int, list[str]]:
    """Score an issue's urgency (0-45) — how important is it to fix?

    Hermes CONTRIBUTING.md priority #1: bug fixes are top priority.
    """
    score = 0
    factors = []

    if issue.get("state") == "open":
        score += 20
        factors.append("open")

    if not issue.get("assignee"):
        score += 10
        factors.append("unassigned")

    updated_at = issue.get("updated_at")
    if updated_at:
        try:
            dt = datetime.fromisoformat(updated_at.replace("Z", "+00:00"))
            days = (datetime.now(timezone.utc) - dt).days
            if days < 7:
                score += 5
                factors.append("recent activity")
            elif days > 90:
                score -= 5
                factors.append("stale")
        except Exception:
            pass

    comments = issue.get("comments") or 0
    if comments:
        score += min(comments * 1, 5)
        factors.append(f"{comments} comment(s)")

    labels = issue.get("labels") or []
    if isinstance(labels, str):
        try:
            labels = json.loads(labels)
        except Exception:
            labels = []
    if any("bug" in str(l).lower() for l in labels):
        score += 5
        factors.append("bug")

    return min(score, 45), factors


def issue_feasibility(issue: dict, issue_prs: list[dict]) -> tuple[int, list[str]]:
    """Score an issue's feasibility (0-55) — how close is a fix?

    Hermes CONTRIBUTING.md: maintainer reviews gate merging.
    Only OPEN PRs count — closed PRs are assumed merged or abandoned.
    An issue with an open PR that has maintainer review/comments is closest to being resolved.
    """
    score = 0
    factors = []

    open_prs = [p for p in issue_prs if p.get("state") == "open"]

    if open_prs:
        best_open_pr = max(open_prs, key=lambda p: p.get("compliance", {}).get("score", 0))
        pr_score = best_open_pr.get("compliance", {}).get("score", 0)
        reviews = best_open_pr.get("reviews", [])
        review_count = len(reviews) if isinstance(reviews, list) else 0

        if review_count > 0:
            # Maintainer review = strong signal this PR is being considered for merge
            score += 40 + min(int(pr_score / 7), 10)
            factors.append(f"open PR w/ reviews (compliance {pr_score})")
        else:
            score += 25 + min(int(pr_score / 8), 8)
            factors.append(f"open PR (compliance {pr_score})")
    elif issue_prs:
        # Only closed PRs exist — assumed abandoned
        score += 2
        factors.append("closed PR only")

    return min(score, 55), factors


def issue_merge_proximity(issue: dict, issue_prs: list[dict]) -> dict:
    """Score an issue (0-100) on how close it is to being resolved/merged.

    Uses additive urgency + feasibility model:
      - Urgency (max 45): open, unassigned, recency, comment volume, bug label
      - Feasibility (max 55): open PR w/ reviews (+40+), open PR (+25+),
        closed PR only (+2), any linked PR (+2)

    Scores >=80 indicate an issue with an open PR that has maintainer review
    — the PR is actively being considered for merge.
    Scores 60-79 indicate an issue with an open PR awaiting review.
    Scores <60 indicate an issue without an active PR path.
    """
    urgency_score, urgency_factors = issue_urgency(issue)
    feasibility_score, feasibility_factors = issue_feasibility(issue, issue_prs)

    raw = urgency_score + feasibility_score
    factors = urgency_factors + feasibility_factors

    score = max(0, min(raw, 100))
    return {"score": score, "factors": factors}


def main():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row

    # Issues
    issues = []
    for row in conn.execute("SELECT * FROM issues").fetchall():
        issues.append({
            "number": row["number"],
            "title": row["title"],
            "state": row["state"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "author": row["author"],
            "assignee": row["assignee"],
            "labels": json.loads(row["labels"] or "[]"),
            "url": row["url"],
            "html_url": row["html_url"],
            "body": row["body"] or "",
            "body_fetched": row["body_fetched"],
            "comments": row["comments"] if "comments" in row.keys() else 0,
        })

    # PRs (all states)
    prs_by_number = {}
    for row in conn.execute("SELECT * FROM prs").fetchall():
        prs_by_number[row["number"]] = {
            "number": row["number"],
            "title": row["title"],
            "state": row["state"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "merged_at": row["merged_at"],
            "author": row["author"],
            "reviews": json.loads(row["reviews"] or "[]"),
            "comments": row["comments"],
            "additions": row["additions"],
            "deletions": row["deletions"],
            "changed_files": row["changed_files"],
            "body": row["body"] or "",
            "url": row["url"],
            "html_url": row["html_url"],
        }

    # Issue-PR links — attach PR details + compliance
    links = []
    for row in conn.execute("SELECT * FROM issue_pr_links").fetchall():
        pr = prs_by_number.get(row["pr_number"])
        if not pr:
            continue
        pr["compliance"] = pr_compliance_score(pr)
        links.append({
            "issue_number": row["issue_number"],
            "pr_number": row["pr_number"],
            "pr_title": pr["title"],
            "pr_html_url": pr["html_url"],
            "pr_url": pr["url"],
            "state": pr["state"],
            "html_url": pr["html_url"],
            "link_type": row["link_type"],
            "compliance": pr["compliance"],
        })

    # Triage decisions
    triage = {}
    for row in conn.execute("SELECT * FROM triage_decisions").fetchall():
        triage[row["issue_number"]] = {
            "verdict": row["verdict"],
            "reason": row["reason"],
            "confidence": row["confidence"],
            "estimated_hours": row["estimated_hours"],
            "complexity": row["complexity"],
            "prerequisites": json.loads(row["prerequisites"] or "[]"),
            "decided_at": row["decided_at"],
        }

    # Build issue → linked PRs mapping from links table
    prs_by_issue = {}
    for link in links:
        prs_by_issue.setdefault(link["issue_number"], []).append(link)

    # Score each issue for merge proximity
    for issue in issues:
        issue["merge_proximity"] = issue_merge_proximity(issue, prs_by_issue.get(issue["number"], []))

    # Sort issues by merge proximity desc, then by number asc
    issues.sort(key=lambda i: (-i["merge_proximity"]["score"], i["number"]))

    data = {
        "issues": issues,
        "links": links,
        "triage": triage,
        "exported_at": datetime.now(timezone.utc).isoformat(),
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(data, indent=2))
    print(f"Exported {len(issues)} issues, {len(links)} links")
    print(f"Output: {OUT_PATH}")
    conn.close()


if __name__ == "__main__":
    main()
