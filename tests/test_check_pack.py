import io
import json
import unittest
from zipfile import ZipFile

from tools.check_pack import check_pack


class OrganizerPackTests(unittest.TestCase):
    def setUp(self):
        self.stations = [
            {"id": f"demo-{i}", "order": i, "title": f"محطة {i}",
             "opens_at": "2027-04-01T08:00", "closes_at": "2027-04-02T18:00"}
            for i in range(1, 12)
        ]
        self.journey = {"meta": {"timezone": "Asia/Riyadh"}, "stations": self.stations}
        self.graduates = [
            {"graduate_id": "demo-a", "student_id": "shared", "college_code": "A"},
            {"graduate_id": "demo-b", "student_id": "shared", "college_code": "B"},
        ]

    def archive(self, extra_station_file=False):
        stream = io.BytesIO()
        with ZipFile(stream, "w") as archive:
            prefix = "مثال/البيانات/"
            archive.writestr(prefix + "stations.json", json.dumps(self.journey))
            archive.writestr(prefix + "mock_graduates.json", json.dumps(self.graduates))
            if extra_station_file:
                archive.writestr("old/stations.json", "[]")
        stream.seek(0)
        return stream

    def test_nested_archive_shared_student_id_and_overlapping_windows(self):
        self.stations.reverse()
        self.assertEqual(check_pack(self.archive()), (11, 2, 2, 1))

    def test_duplicate_graduate_id(self):
        self.graduates[1]["graduate_id"] = self.graduates[0]["graduate_id"]
        with self.assertRaisesRegex(ValueError, "duplicate graduate_id"):
            check_pack(self.archive())

    def test_repeated_station_order(self):
        self.stations[0]["order"] = 2
        with self.assertRaisesRegex(ValueError, "orders"):
            check_pack(self.archive())

    def test_inverted_window(self):
        self.stations[0]["closes_at"] = "2027-03-31T17:00"
        with self.assertRaisesRegex(ValueError, "closes before"):
            check_pack(self.archive())

    def test_wrong_timezone(self):
        self.journey["meta"]["timezone"] = "UTC"
        with self.assertRaisesRegex(ValueError, "Asia/Riyadh"):
            check_pack(self.archive())

    def test_ambiguous_archive(self):
        with self.assertRaisesRegex(ValueError, "found 2"):
            check_pack(self.archive(extra_station_file=True))
