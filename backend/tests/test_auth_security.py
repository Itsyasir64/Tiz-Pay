import ipaddress
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from app import auth


class RateLimiterTests(unittest.TestCase):
    def test_expired_buckets_are_removed_before_capacity_rejection(self):
        limiter = auth.InMemoryRateLimiter(max_entries=1)
        with patch("app.auth.time.monotonic", side_effect=[100, 100, 161]):
            self.assertFalse(limiter.is_limited("old", 1, 60))
            self.assertTrue(limiter.is_limited("new", 1, 60))
            self.assertFalse(limiter.is_limited("new", 1, 60))


class ClientAddressTests(unittest.TestCase):
    def test_untrusted_forwarded_header_is_ignored(self):
        request = SimpleNamespace(
            client=SimpleNamespace(host="203.0.113.8"),
            headers={"x-forwarded-for": "198.51.100.10"},
        )
        with patch.object(auth, "TRUSTED_PROXY_NETWORKS", ()):
            self.assertEqual(auth._client_key(request), "203.0.113.8")

    def test_trusted_proxy_chain_uses_nearest_untrusted_address(self):
        request = SimpleNamespace(
            client=SimpleNamespace(host="10.0.0.2"),
            headers={"x-forwarded-for": "198.51.100.10, 203.0.113.8"},
        )
        with patch.object(
            auth,
            "TRUSTED_PROXY_NETWORKS",
            (ipaddress.ip_network("10.0.0.0/8"),),
        ):
            self.assertEqual(auth._client_key(request), "203.0.113.8")


if __name__ == "__main__":
    unittest.main()
