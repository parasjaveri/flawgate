# Verify a FlawGate rollout

A release can be available on npm while an older version is still served elsewhere. Describe it as **fully rolled out** only when the current audit shows **COMPLETE**. Share the date and source revision. The report covers the 12 checks below. It does not certify individual installations, adoption, AI quality or every integration listed by a third party.

## Run the checks

Use a clean clone of the public main branch with release tags, Python 3.10+ on PATH as `python`, Git and npm. No third-party Python packages, API keys or sign-ins are needed for automated checks.

```sh
git fetch origin --tags
npm run test:distribution
npm run release:audit
```

Run `npm run release:audit -- --expected v5.0.0` to also require that precise stable tag. Use the current tag for later releases. The audit checks the live stable channels, so a historical tag cannot reproduce a past report. It sends two fictional examples to the hosted MCP endpoint. It never reads chats or end-user preferences. It checks archive data without executing downloaded code.

The Markdown and JSON reports are in `dist/distribution/`. Exit 0 means all required checks passed. Exit 2 means incomplete. A setup error or missing report also stops a completion claim. Use the latest successful execution for the intended revision. Do not rely on a previous green report after changing the release.

## Release procedure

1. Before a stable release, update `channels.json`. Use the package version for `release` and the intended full Chrome build for `chrome.target`. Use the separately versioned ChatGPT plugin for `chatgpt.target`. Check that the installation page links to the exact ZIP under `docs/assets/`. Run the normal engineering, install and rollback checks.
2. After npm accepts a normal publish from this checkout, the postpublish hook prints the audit and writes both files. Incomplete distribution produces a warning without making npm report an upload failure. A tarball upload or a publish with scripts disabled may skip the hook. Run the audit explicitly in that case.
3. Publishing a stable GitHub release triggers [FlawGate distribution audit](https://github.com/parasjaveri/flawgate/actions/workflows/distribution.yml) on the public main branch. It checks the event tag against the package and the channel plan. It retains the report even if a channel is pending. Prereleases are excluded. Run the workflow manually if automation published the release without emitting a release event.
4. Check the publisher dashboards. Preserve the review queue. Record only the observed status, package version, UTC calendar date and public listing if available. Keep account identifiers, screenshots of private dashboards and submission links out of this file. A Chrome submission is not proof of public availability. Clear its pending field once it is no longer pending.
5. For ChatGPT use `in_review`, `published`, or the actual non-published status. Mark `tested` true only after selecting the published plugin from a separate eligible account, running the sample renewal and confirming the intended version with the publisher. Set `listing` to the public ChatGPT app or plugin URL. The audit requires matching versions, publisher evidence from the past seven days, a positive account test and a reachable listing naming FlawGate. A hosted MCP response cannot stand in for a ChatGPT review. A blocked listing stays unknown.
6. Commit updated evidence and rerun from Actions or locally after reviews, propagation or fixes. If an upload already succeeded, retry verification only. When anything is missing, list which destinations are live and which are pending, mismatched or unverified.

## Coverage

| Check | Evidence |
| --- | --- |
| Release targets | Package, release event or requested tag, and per-channel plan |
| GitHub | Public latest stable release and remote commit compared with the local tag |
| npm | Registry latest, SHA-512, package identity and tagged runtime and skill source files |
| Skills | Main checkout compared with npm for all three SKILL.md files and their bundled copies |
| GitHub Pages | Main public pages, key scripts, social card and films compared with this checkout |
| Published checks | Directory, public files and version labels for the individual protocols |
| Personal site | Local checker anchor and links to GitHub Pages and setup |
| Hosted service | Health, advertised server identity and OpenAPI version |
| MCP tools | Initialize, list tools, call preflight and grade_draft, verify the USD 11,760 calculation |
| Manual Chrome build | Download, byte comparison, ZIP integrity, manifest and core files |
| Chrome Web Store | Version displayed on the English public listing, independently of the review queue |
| ChatGPT | Public listing plus dated publisher and separate account evidence |

A content mismatch between the current Marketing skill and an earlier npm package can be genuine even if their version labels match. Check whether to ship the new content in a tested patch. Never move an old release tag to erase the difference. The GitHub Pages and ZIP checks verify delivery. Keep browser and extension behavior tests in the release checklist.
