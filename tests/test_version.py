import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'scripts'))
from version import check


class VersionRules(unittest.TestCase):
    def test_allowed(self):
        for branch, new in [
            ('develop', '1.3.0'), ('develop', '2.0.0'),
            ('hot-fix', '1.2.4'), ('hot-fix/crash', '1.2.4'),
        ]:
            with self.subTest(branch=branch, new=new):
                check(branch, '1.2.3', new)

    def test_rejected(self):
        for branch, new in [
            ('develop', '1.2.3'), ('develop', '1.2.4'), ('develop', '1.3.1'), ('develop', '1.4.0'),
            ('develop', '2.1.0'), ('develop', '1.1.0'),
            ('hot-fix', '1.2.3'), ('hot-fix', '1.2.5'), ('hot-fix', '1.3.0'), ('hot-fix', '2.0.0'),
            ('feature/x', '1.3.0'), ('hot-fixes', '1.2.4'), ('hot-fix/', '1.2.4'), ('main', '1.3.0'),
            ('develop', '1.3'), ('develop', 'v1.3.0'), ('develop', '1.03.0'), ('develop', '1.3.0.0'),
        ]:
            with self.subTest(branch=branch, new=new), self.assertRaises(ValueError):
                check(branch, '1.2.3', new)


if __name__ == '__main__':
    unittest.main()
