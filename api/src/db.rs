//! Connection handling for Aurora DSQL.
//!
//! DSQL authenticates with short-lived IAM tokens instead of a password. A token is only
//! checked when a connection opens, so we build a small pool with a fresh token and replace
//! the whole pool before the token can expire. Lambda reuses the pool across warm invocations.
//!
//! For local development against plain Postgres, set DATABASE_URL and IAM is skipped.

use std::time::{Duration, Instant};

use aws_sdk_dsql::auth_token::{AuthTokenGenerator, Config as TokenConfig};
use sqlx::postgres::{PgConnectOptions, PgPool, PgPoolOptions, PgSslMode};
use tokio::sync::RwLock;

use crate::error::{AppError, AppResult};

const TOKEN_LIFETIME: Duration = Duration::from_secs(60 * 60);
const POOL_REFRESH_AFTER: Duration = Duration::from_secs(40 * 60);

enum Source {
    Dsql {
        endpoint: String,
        region: String,
        db_user: String,
        sdk: Box<aws_config::SdkConfig>,
    },
    Url(String),
}

pub struct Db {
    source: Source,
    pool: RwLock<Option<(PgPool, Instant)>>,
}

impl Db {
    #[cfg(test)]
    pub fn from_url(url: &str) -> Self {
        Db {
            source: Source::Url(url.to_string()),
            pool: RwLock::new(None),
        }
    }

    pub async fn from_env() -> anyhow_like::Result<Self> {
        let source = if let Ok(url) = std::env::var("DATABASE_URL") {
            Source::Url(url)
        } else {
            let sdk = aws_config::load_from_env().await;
            let region = std::env::var("AWS_REGION")
                .or_else(|_| sdk.region().map(|r| r.to_string()).ok_or(()))
                .map_err(|_| "AWS_REGION not set")?;
            Source::Dsql {
                endpoint: std::env::var("DSQL_ENDPOINT").map_err(|_| "DSQL_ENDPOINT not set")?,
                db_user: std::env::var("DSQL_DB_USER").unwrap_or_else(|_| "raid_app".into()),
                region,
                sdk: Box::new(sdk),
            }
        };
        Ok(Db {
            source,
            pool: RwLock::new(None),
        })
    }

    /// Returns a pool whose connections were opened with a still-valid token.
    pub async fn pool(&self) -> AppResult<PgPool> {
        if let Some((pool, built)) = self.pool.read().await.as_ref()
            && built.elapsed() < POOL_REFRESH_AFTER
        {
            return Ok(pool.clone());
        }
        let mut guard = self.pool.write().await;
        if let Some((pool, built)) = guard.as_ref()
            && built.elapsed() < POOL_REFRESH_AFTER
        {
            return Ok(pool.clone());
        }
        let fresh = self.build_pool().await?;
        if let Some((old, _)) = guard.replace((fresh.clone(), Instant::now())) {
            tokio::spawn(async move { old.close().await });
        }
        Ok(fresh)
    }

    async fn build_pool(&self) -> AppResult<PgPool> {
        let options = PgPoolOptions::new()
            .max_connections(2)
            .acquire_timeout(Duration::from_secs(10))
            .max_lifetime(POOL_REFRESH_AFTER + Duration::from_secs(5 * 60));

        match &self.source {
            Source::Url(url) => Ok(options.connect(url).await?),
            Source::Dsql {
                endpoint,
                region,
                db_user,
                sdk,
            } => {
                let generator = AuthTokenGenerator::new(
                    TokenConfig::builder()
                        .hostname(endpoint.clone())
                        .region(aws_config::Region::new(region.clone()))
                        .expires_in(TOKEN_LIFETIME.as_secs())
                        .build()
                        .map_err(AppError::internal)?,
                );
                let token = if db_user == "admin" {
                    generator.db_connect_admin_auth_token(sdk).await
                } else {
                    generator.db_connect_auth_token(sdk).await
                }
                .map_err(AppError::internal)?;

                let connect = PgConnectOptions::new()
                    .host(endpoint)
                    .port(5432)
                    .database("postgres")
                    .username(db_user)
                    .password(token.as_str())
                    .ssl_mode(PgSslMode::Require);
                Ok(options.connect_with(connect).await?)
            }
        }
    }
}

/// Tiny stand-in so startup errors can be plain strings without pulling in anyhow.
pub mod anyhow_like {
    pub type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;
}

/// DSQL uses optimistic concurrency: a transaction that clashes with another fails with
/// SQLSTATE 40001 and should simply be retried.
pub fn is_retryable(e: &sqlx::Error) -> bool {
    matches!(e, sqlx::Error::Database(db) if db.code().as_deref() == Some("40001"))
}

#[macro_export]
macro_rules! retry_occ {
    ($body:expr) => {{
        let mut attempt = 0;
        loop {
            match $body {
                Err(e) if attempt < 3 && $crate::db::is_retryable(&e) => {
                    attempt += 1;
                    tokio::time::sleep(std::time::Duration::from_millis(20 * attempt)).await;
                }
                other => break other,
            }
        }
    }};
}
