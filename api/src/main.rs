mod auth;
mod db;
mod error;
mod models;
mod routes;
#[cfg(test)]
mod tests;

use std::sync::Arc;

use axum::{
    extract::{Request, State},
    middleware::{self, Next},
    response::{IntoResponse, Response},
};

pub struct AppState {
    pub db: db::Db,
    pub verifier: auth::Verifier,
    /// CloudFront adds this header on the way to the Lambda URL. Requests without it came
    /// straight to the function URL and are refused. Unset locally.
    pub origin_secret: Option<String>,
}

async fn require_cloudfront(State(s): State<Arc<AppState>>, req: Request, next: Next) -> Response {
    if let Some(secret) = &s.origin_secret {
        let ok = req
            .headers()
            .get("x-origin-verify")
            .and_then(|v| v.to_str().ok())
            .is_some_and(|v| v == secret);
        if !ok {
            return axum::http::StatusCode::FORBIDDEN.into_response();
        }
    }
    next.run(req).await
}

pub fn build_app(state: Arc<AppState>) -> axum::Router {
    routes::router()
        .layer(middleware::from_fn_with_state(
            state.clone(),
            require_cloudfront,
        ))
        .layer(tower_http::trace::TraceLayer::new_for_http())
        .with_state(state)
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()),
        )
        .without_time() // CloudWatch adds timestamps
        .with_ansi(false)
        .init();

    let state = Arc::new(AppState {
        db: db::Db::from_env().await?,
        verifier: auth::Verifier::from_env()?,
        origin_secret: std::env::var("ORIGIN_SECRET")
            .ok()
            .filter(|s| !s.is_empty()),
    });

    let app = build_app(state);

    if std::env::var("AWS_LAMBDA_FUNCTION_NAME").is_ok() {
        lambda_http::run(app).await
    } else {
        // Local development: cargo run, then point the Vite dev proxy at this port.
        let addr = std::env::var("LISTEN").unwrap_or_else(|_| "127.0.0.1:3000".into());
        tracing::info!("listening on http://{addr}");
        let listener = tokio::net::TcpListener::bind(&addr).await?;
        axum::serve(listener, app).await?;
        Ok(())
    }
}
