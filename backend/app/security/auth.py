"""Optional local mode and Cognito access-token validation.

Production uses Cognito User Pool access JWTs (RS256) validated against the pool's
JWKS, issuer and app client. No AWS SDK credentials are used for this validation.
"""
from __future__ import annotations

import os
from functools import lru_cache
from typing import Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient, PyJWKClientConnectionError, PyJWKClientError


bearer_scheme = HTTPBearer(auto_error=False)


class AuthenticationUnavailable(RuntimeError):
    """The trusted JWKS could not be obtained; the API must fail closed."""


def authentication_mode() -> str:
    return os.getenv("CLOUDTWIN_AUTH_MODE", "disabled").strip().lower()


def cognito_issuer() -> str:
    region = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION")
    pool_id = os.getenv("COGNITO_USER_POOL_ID")
    if not region or not pool_id:
        raise RuntimeError("Cognito JWT validation requires AWS_REGION and COGNITO_USER_POOL_ID")
    if not pool_id.startswith(f"{region}_"):
        raise RuntimeError("COGNITO_USER_POOL_ID does not match AWS_REGION")
    return f"https://cognito-idp.{region}.amazonaws.com/{pool_id}"


@lru_cache(maxsize=8)
def _jwks_client(issuer: str) -> PyJWKClient:
    return PyJWKClient(f"{issuer}/.well-known/jwks.json", cache_keys=True, timeout=3)


def validate_cognito_access_token(token: str) -> dict[str, Any]:
    """Validate a Cognito User Pool access token and return its verified claims."""
    issuer = cognito_issuer()
    client_id = os.getenv("COGNITO_APP_CLIENT_ID")
    if not client_id:
        raise RuntimeError("COGNITO_APP_CLIENT_ID is required when Cognito auth is enabled")

    try:
        header = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid bearer token") from exc
    if header.get("alg") != "RS256" or not header.get("kid"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unsupported token signing key")

    try:
        signing_key = _jwks_client(issuer).get_signing_key_from_jwt(token).key
    except PyJWKClientConnectionError as exc:
        raise AuthenticationUnavailable("Cognito signing keys are temporarily unavailable") from exc
    except PyJWKClientError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unknown token signing key") from exc

    try:
        claims = jwt.decode(
            token,
            signing_key,
            algorithms=["RS256"],
            issuer=issuer,
            options={
                "verify_aud": False,  # Cognito access tokens use client_id rather than aud.
                "require": ["exp", "iat", "iss", "sub", "token_use", "client_id"],
            },
            leeway=30,
        )
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired bearer token") from exc

    if claims.get("token_use") != "access" or claims.get("client_id") != client_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token is not an access token for this app")
    return claims


def require_authenticated_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, Any] | None:
    """Allow unauthenticated requests only in explicit non-production local mode."""
    mode = authentication_mode()
    if mode == "disabled":
        if os.getenv("APP_ENV", "local").strip().lower() in {"production", "prod"} or os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
            raise HTTPException(status_code=503, detail="Authentication is required in production")
        return None
    if mode != "cognito":
        raise HTTPException(status_code=503, detail="Authentication configuration is invalid")
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Bearer access token required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        return validate_cognito_access_token(credentials.credentials)
    except AuthenticationUnavailable as exc:
        raise HTTPException(status_code=503, detail="Authentication keys are unavailable; retry later") from exc


def validate_auth_runtime() -> None:
    """Fail startup when production auth is missing or incorrectly configured."""
    production = (
        os.getenv("APP_ENV", "local").strip().lower() in {"production", "prod"}
        or bool(os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
    )
    mode = authentication_mode()
    if mode not in {"disabled", "cognito"}:
        raise RuntimeError("CLOUDTWIN_AUTH_MODE must be 'disabled' or 'cognito'")
    if production and mode != "cognito":
        raise RuntimeError("Production requires CLOUDTWIN_AUTH_MODE=cognito")
    if mode == "cognito":
        cognito_issuer()
        if not os.getenv("COGNITO_APP_CLIENT_ID"):
            raise RuntimeError("COGNITO_APP_CLIENT_ID is required when Cognito auth is enabled")
    origins = [value.strip() for value in os.getenv("CORS_ORIGINS", "").split(",") if value.strip()]
    if production and (not origins or "*" in origins or any(not origin.startswith("https://") for origin in origins)):
        raise RuntimeError("Production CORS_ORIGINS must contain explicit HTTPS origins and no wildcard")
