//! End-to-end tests of the HTTP API against a real Postgres, with locally signed tokens.
//!
//!   TEST_DATABASE_URL=postgres://postgres@localhost:5432/raid_test cargo test
//!
//! The database needs db/schema.sql loaded (without the word ASYNC). Tests are skipped when
//! TEST_DATABASE_URL isn't set. Each test makes its own project, so they don't clash.

use std::sync::Arc;

use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use http_body_util::BodyExt;
use jsonwebtoken::{DecodingKey, EncodingKey, Header, encode};
use serde_json::{Value, json};
use tower::ServiceExt;

use crate::{AppState, auth::Verifier, build_app, db::Db};

const TENANT: &str = "test-tenant";
const CLIENT: &str = "test-client";
const KID: &str = "test-kid";

struct Harness {
    app: axum::Router,
    token: String,
}

fn harness(origin_secret: Option<&str>) -> Option<Harness> {
    let url = std::env::var("TEST_DATABASE_URL").ok()?;
    let verifier = Verifier::for_tests(
        TENANT,
        CLIENT,
        KID,
        DecodingKey::from_rsa_pem(include_bytes!("test_key.pub.pem")).unwrap(),
    );
    let state = Arc::new(AppState {
        db: Db::from_url(&url),
        verifier,
        origin_secret: origin_secret.map(String::from),
    });
    Some(Harness {
        app: build_app(state),
        token: token(CLIENT, 3600),
    })
}

fn token(aud: &str, expires_in: i64) -> String {
    let now = chrono::Utc::now().timestamp();
    let mut header = Header::new(jsonwebtoken::Algorithm::RS256);
    header.kid = Some(KID.into());
    encode(
        &header,
        &json!({
            "aud": aud,
            "iss": format!("https://login.microsoftonline.com/{TENANT}/v2.0"),
            "iat": now, "nbf": now, "exp": now + expires_in,
            "oid": "user-1", "name": "Test User", "preferred_username": "test@example.com",
        }),
        &EncodingKey::from_rsa_pem(include_bytes!("test_key.pem")).unwrap(),
    )
    .unwrap()
}

impl Harness {
    async fn call(&self, method: &str, path: &str, body: Option<Value>) -> (StatusCode, Value) {
        self.call_with(method, path, body, Some(&self.token), &[])
            .await
    }

    async fn call_with(
        &self,
        method: &str,
        path: &str,
        body: Option<Value>,
        token: Option<&str>,
        headers: &[(&str, &str)],
    ) -> (StatusCode, Value) {
        let mut req = Request::builder().method(method).uri(path);
        if let Some(t) = token {
            req = req.header("authorization", format!("Bearer {t}"));
        }
        for (k, v) in headers {
            req = req.header(*k, *v);
        }
        let req = match body {
            Some(b) => req
                .header("content-type", "application/json")
                .body(Body::from(b.to_string())),
            None => req.body(Body::empty()),
        }
        .unwrap();
        let res = self.app.clone().oneshot(req).await.unwrap();
        let status = res.status();
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        (
            status,
            serde_json::from_slice(&bytes).unwrap_or(Value::Null),
        )
    }
}

macro_rules! harness_or_skip {
    ($secret:expr) => {
        match harness($secret) {
            Some(h) => h,
            None => {
                eprintln!("TEST_DATABASE_URL not set, skipping");
                return;
            }
        }
    };
}

#[tokio::test]
async fn auth_is_required_and_checked() {
    let h = harness_or_skip!(None);
    assert_eq!(
        h.call_with("GET", "/api/projects", None, None, &[]).await.0,
        StatusCode::UNAUTHORIZED
    );
    let wrong_aud = token("someone-else", 3600);
    assert_eq!(
        h.call_with("GET", "/api/projects", None, Some(&wrong_aud), &[])
            .await
            .0,
        StatusCode::UNAUTHORIZED
    );
    let expired = token(CLIENT, -3600);
    assert_eq!(
        h.call_with("GET", "/api/projects", None, Some(&expired), &[])
            .await
            .0,
        StatusCode::UNAUTHORIZED
    );

    let (s, me) = h.call("GET", "/api/me", None).await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(me["name"], "Test User");
}

#[tokio::test]
async fn origin_secret_is_enforced() {
    let h = harness_or_skip!(Some("s3cret"));
    let t = h.token.clone();
    assert_eq!(
        h.call_with("GET", "/api/me", None, Some(&t), &[]).await.0,
        StatusCode::FORBIDDEN
    );
    let ok = h
        .call_with(
            "GET",
            "/api/me",
            None,
            Some(&t),
            &[("x-origin-verify", "s3cret")],
        )
        .await;
    assert_eq!(ok.0, StatusCode::OK);
}

#[tokio::test]
async fn full_workflow() {
    let h = harness_or_skip!(None);

    // project
    let (s, p) = h
        .call(
            "POST",
            "/api/projects",
            Some(json!({ "name": "  Test project  " })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    assert_eq!(p["name"], "Test project");
    let pid = p["id"].as_str().unwrap().to_string();

    // nested categories
    let (_, top) = h
        .call(
            "POST",
            &format!("/api/projects/{pid}/categories"),
            Some(json!({ "name": "Delivery" })),
        )
        .await;
    let top_id = top["id"].as_str().unwrap().to_string();
    let (s, sub) = h
        .call(
            "POST",
            &format!("/api/projects/{pid}/categories"),
            Some(json!({ "name": "Testing", "parent_id": top_id })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    let sub_id = sub["id"].as_str().unwrap().to_string();

    // can't move a category inside its own child
    let (s, _) = h
        .call(
            "PATCH",
            &format!("/api/categories/{top_id}"),
            Some(json!({ "name": "Delivery", "parent_id": sub_id })),
        )
        .await;
    assert_eq!(s, StatusCode::BAD_REQUEST);

    // item with a week due date and Jira keys
    let item = json!({
        "category_id": sub_id, "kind": "risk", "title": "UAT late", "status": "amber",
        "due_date": "2026-12-03", "due_is_week": true, "jira_keys": ["mrg-1", "MRG-2", "MRG-1"]
    });
    let (s, it) = h
        .call("POST", &format!("/api/projects/{pid}/items"), Some(item))
        .await;
    assert_eq!(s, StatusCode::CREATED, "{it}");
    assert_eq!(it["due_date"], "2026-11-30");
    assert_eq!(it["jira_keys"], json!(["MRG-1", "MRG-2"]));
    assert_eq!(it["created_by"], "Test User");
    let iid = it["id"].as_str().unwrap().to_string();

    // bad input is rejected
    let (s, e) = h
        .call(
            "POST",
            &format!("/api/projects/{pid}/items"),
            Some(json!({ "kind": "risk", "title": "x", "status": "purple" })),
        )
        .await;
    assert_eq!(s, StatusCode::BAD_REQUEST);
    assert!(e["error"].as_str().unwrap().contains("status"));
    let (s, _) = h
        .call(
            "POST",
            &format!("/api/projects/{pid}/items"),
            Some(json!({ "kind": "risk", "title": "x", "status": "red", "jira_keys": ["nope"] })),
        )
        .await;
    assert_eq!(s, StatusCode::BAD_REQUEST);

    // optimistic locking: first save wins, a stale save gets 409
    let edit = |version: i64, title: &str| json!({ "category_id": sub_id, "kind": "risk", "title": title, "status": "red", "version": version });
    let (s, it2) = h
        .call(
            "PUT",
            &format!("/api/items/{iid}"),
            Some(edit(1, "UAT very late")),
        )
        .await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(it2["version"], 2);
    let (s, _) = h
        .call("PUT", &format!("/api/items/{iid}"), Some(edit(1, "stale")))
        .await;
    assert_eq!(s, StatusCode::CONFLICT);

    // tree returns everything
    let (s, tree) = h
        .call("GET", &format!("/api/projects/{pid}/tree"), None)
        .await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(tree["categories"].as_array().unwrap().len(), 2);
    assert_eq!(tree["items"][0]["title"], "UAT very late");

    // can't delete a non-empty category or project
    assert_eq!(
        h.call("DELETE", &format!("/api/categories/{sub_id}"), None)
            .await
            .0,
        StatusCode::CONFLICT
    );
    assert_eq!(
        h.call("DELETE", &format!("/api/projects/{pid}"), None)
            .await
            .0,
        StatusCode::CONFLICT
    );

    // clean up in order
    assert_eq!(
        h.call("DELETE", &format!("/api/items/{iid}"), None).await.0,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        h.call("DELETE", &format!("/api/categories/{sub_id}"), None)
            .await
            .0,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        h.call("DELETE", &format!("/api/categories/{top_id}"), None)
            .await
            .0,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        h.call("DELETE", &format!("/api/projects/{pid}"), None)
            .await
            .0,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        h.call("DELETE", &format!("/api/projects/{pid}"), None)
            .await
            .0,
        StatusCode::NOT_FOUND
    );
}
