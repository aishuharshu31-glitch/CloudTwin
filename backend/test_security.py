"""Cognito JWT verification and route protection tests using local RSA test keys."""
from __future__ import annotations

import os
import time
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app.main import app
from app.database.connection import init_db
from app.security import auth


class FakeJwksClient:
    def __init__(self, public_key):
        self.public_key = public_key

    def get_signing_key_from_jwt(self, token):
        return SimpleNamespace(key=self.public_key)


class CognitoAuthTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cls.public_key = cls.private_key.public_key()
        init_db()
        cls.client = TestClient(app)

    def claims(self, **overrides):
        now = int(time.time())
        values = {
            "iss": "https://cognito-idp.ap-south-1.amazonaws.com/ap-south-1_testpool",
            "sub": "local-test-subject",
            "token_use": "access",
            "client_id": "local-test-client",
            "iat": now,
            "exp": now + 300,
            "scope": "openid email",
        }
        values.update(overrides)
        return values

    def token(self, **claims):
        return jwt.encode(self.claims(**claims), self.private_key, algorithm="RS256", headers={"kid": "test-key"})

    def config(self, auth_mode="cognito"):
        return patch.dict(os.environ, {
            "APP_ENV": "local",
            "CLOUDTWIN_AUTH_MODE": auth_mode,
            "AWS_REGION": "ap-south-1",
            "COGNITO_USER_POOL_ID": "ap-south-1_testpool",
            "COGNITO_APP_CLIENT_ID": "local-test-client",
        }, clear=False)

    def test_valid_access_token_claims(self):
        with self.config(), patch.object(auth, "_jwks_client", return_value=FakeJwksClient(self.public_key)):
            claims = auth.validate_cognito_access_token(self.token())
        self.assertEqual(claims["sub"], "local-test-subject")

    def test_rejects_wrong_token_type_client_and_expired_token(self):
        with self.config(), patch.object(auth, "_jwks_client", return_value=FakeJwksClient(self.public_key)):
            for values in (
                {"token_use": "id"},
                {"client_id": "another-client"},
                {"exp": int(time.time()) - 60},
            ):
                with self.subTest(values=values), self.assertRaises(auth.HTTPException) as caught:
                    auth.validate_cognito_access_token(self.token(**values))
                self.assertEqual(caught.exception.status_code, 401)

    def test_rejects_non_rs256_token(self):
        token = jwt.encode(self.claims(), "unsafe-test-only", algorithm="HS256", headers={"kid": "test-key"})
        with self.config(), self.assertRaises(auth.HTTPException) as caught:
            auth.validate_cognito_access_token(token)
        self.assertEqual(caught.exception.status_code, 401)

    def test_application_routes_require_token_but_health_is_public(self):
        with self.config():
            unauthorized = self.client.get("/api/dashboard")
            self.assertEqual(unauthorized.status_code, 401)
            health = self.client.get("/api/health")
            self.assertEqual(health.status_code, 200)
            token = self.token()
            with patch.object(auth, "_jwks_client", return_value=FakeJwksClient(self.public_key)):
                authorized = self.client.get("/api/dashboard", headers={"Authorization": f"Bearer {token}"})
            self.assertEqual(authorized.status_code, 200)

    def test_api_history_is_scoped_to_verified_subject(self):
        payload = {
            "profile": "normal",
            "virtual_users": 20,
            "request_rate": 1.0,
            "server_instances": 2,
            "duration_seconds": 10,
            "save_to_history": True,
        }
        with self.config(), patch.object(auth, "_jwks_client", return_value=FakeJwksClient(self.public_key)):
            user_a = self.token(sub="user-a")
            user_b = self.token(sub="user-b")
            created = self.client.post(
                "/api/simulation/run", json=payload, headers={"Authorization": f"Bearer {user_a}"}
            )
            self.assertEqual(created.status_code, 200)
            record_id = created.json()["id"]
            user_a_detail = self.client.get(
                f"/api/history/simulation/{record_id}", headers={"Authorization": f"Bearer {user_a}"}
            )
            user_b_detail = self.client.get(
                f"/api/history/simulation/{record_id}", headers={"Authorization": f"Bearer {user_b}"}
            )
            user_b_history = self.client.get("/api/history", headers={"Authorization": f"Bearer {user_b}"})
        self.assertEqual(user_a_detail.status_code, 200)
        self.assertEqual(user_b_detail.status_code, 404)
        self.assertEqual(user_b_history.status_code, 200)
        self.assertEqual(user_b_history.json(), [])

    def test_local_mode_allows_existing_local_api_behavior(self):
        with self.config(auth_mode="disabled"):
            response = self.client.get("/api/dashboard")
        self.assertEqual(response.status_code, 200)

    def test_production_auth_configuration_fails_closed(self):
        with patch.dict(os.environ, {"APP_ENV": "production", "CLOUDTWIN_AUTH_MODE": "disabled"}, clear=False):
            with self.assertRaisesRegex(RuntimeError, "requires CLOUDTWIN_AUTH_MODE=cognito"):
                auth.validate_auth_runtime()

    def test_cors_allows_configured_local_origin_not_arbitrary_origin(self):
        allowed = self.client.options(
            "/api/dashboard",
            headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization"},
        )
        denied = self.client.options(
            "/api/dashboard",
            headers={"Origin": "https://untrusted.invalid", "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization"},
        )
        self.assertEqual(allowed.headers.get("access-control-allow-origin"), "http://localhost:5173")
        self.assertIsNone(denied.headers.get("access-control-allow-origin"))


if __name__ == "__main__":
    unittest.main()
