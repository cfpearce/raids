//! Validates Entra ID (Azure AD) v2 access tokens sent by the React app as `Authorization: Bearer`.
//! Signing keys come from the tenant's JWKS endpoint and are cached for the life of the Lambda.

use std::{
    collections::HashMap,
    sync::Arc,
    time::{Duration, Instant},
};

use axum::{extract::FromRequestParts, http::request::Parts};
use jsonwebtoken::{Algorithm, DecodingKey, Validation, decode, decode_header, jwk::JwkSet};
use serde::{Deserialize, Serialize};
use tokio::sync::RwLock;

use crate::{AppState, error::AppError};

const MIN_REFRESH_GAP: Duration = Duration::from_secs(5 * 60);

pub struct Verifier {
    jwks_url: String,
    validation: Validation,
    http: reqwest::Client,
    keys: RwLock<(HashMap<String, DecodingKey>, Option<Instant>)>,
}

#[derive(Debug, Deserialize)]
struct Claims {
    oid: String,
    name: Option<String>,
    preferred_username: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct User {
    pub id: String,
    pub name: String,
    pub email: Option<String>,
}

impl Verifier {
    pub fn from_env() -> Result<Self, String> {
        let tenant = std::env::var("ENTRA_TENANT_ID").map_err(|_| "ENTRA_TENANT_ID not set")?;
        let client_id =
            std::env::var("ENTRA_API_CLIENT_ID").map_err(|_| "ENTRA_API_CLIENT_ID not set")?;
        Self::new(&tenant, &client_id)
    }

    pub fn new(tenant: &str, client_id: &str) -> Result<Self, String> {
        let mut validation = Validation::new(Algorithm::RS256);
        // v2 tokens carry the bare client id as `aud`; accept the api:// form too.
        validation.set_audience(&[client_id.to_string(), format!("api://{client_id}")]);
        validation.set_issuer(&[format!("https://login.microsoftonline.com/{tenant}/v2.0")]);
        validation.leeway = 60;

        Ok(Verifier {
            jwks_url: format!("https://login.microsoftonline.com/{tenant}/discovery/v2.0/keys"),
            validation,
            http: reqwest::Client::builder()
                .timeout(Duration::from_secs(5))
                .build()
                .map_err(|e| e.to_string())?,
            keys: RwLock::new((HashMap::new(), None)),
        })
    }

    /// Test-only: a verifier with one pre-loaded key, so tests never call Entra.
    #[cfg(test)]
    pub fn for_tests(tenant: &str, client_id: &str, kid: &str, key: DecodingKey) -> Self {
        let v = Self::new(tenant, client_id).unwrap();
        v.keys.try_write().unwrap().0.insert(kid.to_string(), key);
        v.keys.try_write().unwrap().1 = Some(Instant::now());
        v
    }

    async fn key_for(&self, kid: &str) -> Result<DecodingKey, AppError> {
        if let Some(k) = self.keys.read().await.0.get(kid) {
            return Ok(k.clone());
        }
        // Unknown kid: Entra rotates keys, so refetch, but not more than every few minutes.
        let mut guard = self.keys.write().await;
        if let Some(k) = guard.0.get(kid) {
            return Ok(k.clone());
        }
        if guard.1.is_some_and(|t| t.elapsed() < MIN_REFRESH_GAP) {
            return Err(AppError::Unauthorized);
        }
        let set: JwkSet = self
            .http
            .get(&self.jwks_url)
            .send()
            .await
            .map_err(AppError::internal)?
            .json()
            .await
            .map_err(AppError::internal)?;
        guard.0 = set
            .keys
            .iter()
            .filter_map(|jwk| {
                let kid = jwk.common.key_id.clone()?;
                DecodingKey::from_jwk(jwk).ok().map(|k| (kid, k))
            })
            .collect();
        guard.1 = Some(Instant::now());
        guard.0.get(kid).cloned().ok_or(AppError::Unauthorized)
    }

    pub async fn verify(&self, token: &str) -> Result<User, AppError> {
        let header = decode_header(token).map_err(|_| AppError::Unauthorized)?;
        let kid = header.kid.ok_or(AppError::Unauthorized)?;
        let key = self.key_for(&kid).await?;
        let data = decode::<Claims>(token, &key, &self.validation).map_err(|e| {
            tracing::info!(error = %e, "token rejected");
            AppError::Unauthorized
        })?;
        let c = data.claims;
        Ok(User {
            name: c
                .name
                .clone()
                .or_else(|| c.preferred_username.clone())
                .unwrap_or_else(|| c.oid.clone()),
            email: c.preferred_username,
            id: c.oid,
        })
    }
}

impl FromRequestParts<Arc<AppState>> for User {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &Arc<AppState>,
    ) -> Result<Self, Self::Rejection> {
        let token = parts
            .headers
            .get(axum::http::header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
            .ok_or(AppError::Unauthorized)?;
        state.verifier.verify(token).await
    }
}
