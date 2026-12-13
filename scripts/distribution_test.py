"""Offline regression cases. No publisher account or network required."""
import base64
import hashlib
import io
import json
import tarfile
import unittest
import zipfile
from datetime import date
from unittest.mock import patch

import distribution as d


class DistributionTests(unittest.TestCase):
    def setUp(self):
        self.chat = dict(target='1.0.0', observed='1.0.0', reviewedOn='2026-12-13',
                         status='published', tested=True, listing='https://chatgpt.com/plugins/flawgate')
        self.rows = [{'id': key, 'status': 'PASS'} for key in d.REQUIRED]

    def chat_result(self, **changes):
        record = {**self.chat, **changes}
        return d.plugin_result(record, date(2026, 12, 13), lambda _: b'<title>FlawGate</title>')[0]

    def test_requires_every_channel_exactly_once(self):
        self.assertEqual(d.verdict(self.rows), 'COMPLETE')
        for rows in ([], self.rows[:-1], self.rows + self.rows[:1], self.rows[:-1] + self.rows[:1]):
            self.assertEqual(d.verdict(rows), 'INCOMPLETE')

    def test_pending_unknown_or_mismatch_blocks_every_channel(self):
        for key in d.REQUIRED:
            for state in ['UNKNOWN', 'PENDING', 'MISMATCH', '']:
                rows = [dict(r, status=state) if r['id'] == key else r for r in self.rows]
                self.assertEqual(d.verdict(rows), 'INCOMPLETE')

    def test_dashboard_and_hosted_backend_cannot_approve_a_plugin(self):
        self.assertEqual(self.chat_result(status='in_review'), 'PENDING')
        self.assertEqual(self.chat_result(tested=False), 'UNKNOWN')
        self.assertEqual(self.chat_result(observed='0.9.0'), 'MISMATCH')
        self.assertEqual(self.chat_result(listing='https://platform.openai.com/plugins'), 'UNKNOWN')
        self.assertEqual(self.chat_result(), 'PASS')

    def test_stale_or_future_reviews_require_a_fresh_check(self):
        for day in ['2026-11-29', '2026-12-14']:
            self.assertEqual(self.chat_result(reviewedOn=day), 'UNKNOWN')

    def test_does_not_count_hidden_plugin_metadata(self):
        result = d.plugin_result(self.chat, date(2026,12,13), lambda _: b'<script>FlawGate</script>Sign in')
        self.assertEqual(result[0], 'UNKNOWN')

    def test_chrome_public_beats_pending_version(self):
        listing = 'FlawGate <h2>Details</h2>Version <span>2.0.3</span> Updated December'
        record = dict(pending='5.0.0.2', reviewedOn='2026-12-13')
        self.assertEqual(d.store_result(listing, '5.0.0.2', record)[0], 'MISMATCH')
        self.assertEqual(d.store_result(listing, '2.0.3', record)[0], 'PASS')
        self.assertEqual(d.store_result('<script>' + listing + '</script>', '2.0.3', record)[0], 'UNKNOWN')

    def test_chrome_zip_is_its_own_check(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as archive:
            archive.writestr('manifest.json', '{"name":"FlawGate","version":"5.0.0.2"}')
            for path in ('panel.bundle.js','background.js','panel.html','panel.css'):
                archive.writestr(path, 'fixture')
        blob = buf.getvalue()
        self.assertEqual(d.verify_zip(blob,blob,'5.0.0.2')[0], 'PASS')
        self.assertEqual(d.verify_zip(blob,blob,'5.0.0.1')[0], 'MISMATCH')
        self.assertEqual(d.verify_zip(blob,blob + b'!', '5.0.0.2')[0], 'MISMATCH')

    def test_compare_published_skill_contents_not_only_labels(self):
        self.assertEqual(d.same_files({'x': b'v5\r\n'}, lambda _: b'v5\n', ['x']), [])
        self.assertEqual(d.same_files({'x': b'v5\nold'}, lambda _: b'v5\nnew', ['x','y']), ['x','y'])

    def test_archive_integrity_before_reading_files(self):
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf,mode='w:gz') as tar:
            item = tarfile.TarInfo('package/package.json')
            item.size = 2
            tar.addfile(item,io.BytesIO(b'{}'))
        blob = buf.getvalue()
        digest = 'sha512-' + base64.b64encode(hashlib.sha512(blob).digest()).decode()
        self.assertEqual(d.package_files(blob,digest), {'package.json': b'{}'})
        with self.assertRaises(ValueError):
            d.package_files(blob + b'!',digest)

    def test_bad_math_even_with_a_correct_engine_label(self):
        def fetch(url, body):
            data = {'engineVersion': d.VERSION, 'ok': True,
                    'evaluation': {'metrics': {'annual_unused_seat_waste': 10}}}
            response = {'initialize': {'serverInfo': {'version': d.VERSION}},
                        'tools/list': {'tools': [{'name':'preflight'}, {'name':'grade_draft'}]},
                        'tools/call': {'structuredContent':data, 'content':[{'text':'ok'}]}}
            return json.dumps({'result':response[body['method']]})
        self.assertEqual(d.probe_tools(fetch)[0], 'MISMATCH')

    def test_failed_fetch_keeps_independent_results_and_does_not_leak_body(self):
        def offline(*args):
            raise TimeoutError('do not record request contents')
        with patch.object(d, 'git', return_value=b'fixture'):
            report = d.audit('v0.0.0-invalid', offline)
        self.assertCountEqual([r['id'] for r in report['channels']],d.REQUIRED)
        self.assertEqual(report['status'], 'INCOMPLETE')
        self.assertEqual(report['channels'][0]['status'], 'MISMATCH')
        self.assertNotIn('do not record',json.dumps(report))
        self.assertIn('UNKNOWN', d.markdown(report))

    def test_stale_page_or_unavailable_page_never_passes(self):
        with patch.object(d, 'read', return_value=b'updated'):
            self.assertEqual(d.compare_site(['a'],lambda _: b'old')[0], 'MISMATCH')
            self.assertEqual(d.compare_site(['a'],lambda _: b'updated')[0], 'PASS')
            self.assertEqual(d.compare_site(['a'],lambda _: 1/0)[0], 'UNKNOWN')


if __name__ == '__main__':
    unittest.main()
