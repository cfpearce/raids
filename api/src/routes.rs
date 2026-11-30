use std::{collections::HashMap, sync::Arc};

use axum::{
    Json, Router,
    extract::{Path, State},
    http::StatusCode,
    routing::{get, patch, post, put},
};
use sqlx::PgPool;
use uuid::Uuid;

use crate::{
    AppState,
    auth::User,
    error::{AppError, AppResult},
    models::*,
    retry_occ,
};

type St = State<Arc<AppState>>;

// A macro rather than a const so the SQL stays a compile-time &'static str (sqlx 0.9 rejects
// runtime-built strings to keep injection out).
macro_rules! item_cols {
    () => {
        "id, project_id, category_id, kind, title, description, owner, status, \
         due_date, due_is_week, jira_keys, version, created_at, created_by, updated_at, updated_by"
    };
}

pub fn router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/api/health", get(|| async { "ok" }))
        .route("/api/me", get(me))
        .route("/api/projects", get(list_projects).post(create_project))
        .route(
            "/api/projects/{id}",
            patch(rename_project).delete(delete_project),
        )
        .route("/api/projects/{id}/tree", get(tree))
        .route("/api/projects/{id}/categories", post(create_category))
        .route(
            "/api/categories/{id}",
            patch(update_category).delete(delete_category),
        )
        .route("/api/projects/{id}/items", post(create_item))
        .route("/api/items/{id}", put(update_item).delete(delete_item))
}

async fn me(user: User) -> Json<User> {
    Json(user)
}

// ---------- projects ----------

async fn list_projects(State(s): St, _u: User) -> AppResult<Json<Vec<Project>>> {
    let pool = s.db.pool().await?;
    let rows =
        sqlx::query_as::<_, Project>("SELECT id, name, created_at FROM projects ORDER BY name")
            .fetch_all(&pool)
            .await?;
    Ok(Json(rows))
}

async fn create_project(
    State(s): St,
    _u: User,
    Json(input): Json<NameInput>,
) -> AppResult<(StatusCode, Json<Project>)> {
    let name = clean_name(&input.name)?;
    let pool = s.db.pool().await?;
    let p = sqlx::query_as::<_, Project>(
        "INSERT INTO projects (id, name) VALUES ($1, $2) RETURNING id, name, created_at",
    )
    .bind(Uuid::new_v4())
    .bind(name)
    .fetch_one(&pool)
    .await?;
    Ok((StatusCode::CREATED, Json(p)))
}

async fn rename_project(
    State(s): St,
    _u: User,
    Path(id): Path<Uuid>,
    Json(input): Json<NameInput>,
) -> AppResult<Json<Project>> {
    let name = clean_name(&input.name)?;
    let pool = s.db.pool().await?;
    let p = retry_occ!(
        sqlx::query_as::<_, Project>(
            "UPDATE projects SET name = $2 WHERE id = $1 RETURNING id, name, created_at"
        )
        .bind(id)
        .bind(&name)
        .fetch_optional(&pool)
        .await
    )?;
    p.map(Json).ok_or(AppError::NotFound)
}

async fn delete_project(State(s): St, _u: User, Path(id): Path<Uuid>) -> AppResult<StatusCode> {
    let pool = s.db.pool().await?;
    let used: (bool,) = sqlx::query_as(
        "SELECT EXISTS(SELECT 1 FROM categories WHERE project_id = $1) \
             OR EXISTS(SELECT 1 FROM items WHERE project_id = $1)",
    )
    .bind(id)
    .fetch_one(&pool)
    .await?;
    if used.0 {
        return Err(AppError::Conflict(
            "project still has categories or items".into(),
        ));
    }
    let done = sqlx::query("DELETE FROM projects WHERE id = $1")
        .bind(id)
        .execute(&pool)
        .await?;
    if done.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}

/// Everything for one project in a single call. Projects are small, so the UI builds the tree
/// and the rolled-up stats itself. Three cheap queries per page load keeps DSQL usage tiny.
async fn tree(State(s): St, _u: User, Path(id): Path<Uuid>) -> AppResult<Json<Tree>> {
    let pool = s.db.pool().await?;
    let project =
        sqlx::query_as::<_, Project>("SELECT id, name, created_at FROM projects WHERE id = $1")
            .bind(id)
            .fetch_optional(&pool)
            .await?
            .ok_or(AppError::NotFound)?;
    let categories = sqlx::query_as::<_, Category>(
        "SELECT id, project_id, parent_id, name, sort_order FROM categories \
         WHERE project_id = $1 ORDER BY sort_order, name",
    )
    .bind(id)
    .fetch_all(&pool)
    .await?;
    let items = sqlx::query_as::<_, ItemRow>(concat!(
        "SELECT ",
        item_cols!(),
        " FROM items WHERE project_id = $1 ORDER BY due_date NULLS LAST, title"
    ))
    .bind(id)
    .fetch_all(&pool)
    .await?;
    Ok(Json(Tree {
        project,
        categories,
        items: items.into_iter().map(Item::from).collect(),
    }))
}

// ---------- categories ----------

async fn project_exists(pool: &PgPool, id: Uuid) -> AppResult<()> {
    let found: Option<(Uuid,)> = sqlx::query_as("SELECT id FROM projects WHERE id = $1")
        .bind(id)
        .fetch_optional(pool)
        .await?;
    found.map(|_| ()).ok_or(AppError::NotFound)
}

/// There are no foreign keys in DSQL, so the app checks that a category belongs to the project.
async fn check_category(
    pool: &PgPool,
    project_id: Uuid,
    category_id: Option<Uuid>,
) -> AppResult<()> {
    let Some(cid) = category_id else {
        return Ok(());
    };
    let found: Option<(Uuid,)> =
        sqlx::query_as("SELECT id FROM categories WHERE id = $1 AND project_id = $2")
            .bind(cid)
            .bind(project_id)
            .fetch_optional(pool)
            .await?;
    found
        .map(|_| ())
        .ok_or_else(|| AppError::BadRequest("category is not in this project".into()))
}

async fn create_category(
    State(s): St,
    _u: User,
    Path(project_id): Path<Uuid>,
    Json(input): Json<CategoryInput>,
) -> AppResult<(StatusCode, Json<Category>)> {
    let name = clean_name(&input.name)?;
    let pool = s.db.pool().await?;
    project_exists(&pool, project_id).await?;
    check_category(&pool, project_id, input.parent_id).await?;
    let c = sqlx::query_as::<_, Category>(
        "INSERT INTO categories (id, project_id, parent_id, name, sort_order) VALUES ($1, $2, $3, $4, $5) \
         RETURNING id, project_id, parent_id, name, sort_order",
    )
    .bind(Uuid::new_v4())
    .bind(project_id)
    .bind(input.parent_id)
    .bind(name)
    .bind(input.sort_order)
    .fetch_one(&pool)
    .await?;
    Ok((StatusCode::CREATED, Json(c)))
}

/// Rename and/or move a category. Moving is refused if it would put a category inside itself.
async fn update_category(
    State(s): St,
    _u: User,
    Path(id): Path<Uuid>,
    Json(input): Json<CategoryInput>,
) -> AppResult<Json<Category>> {
    let name = clean_name(&input.name)?;
    let pool = s.db.pool().await?;
    let current = sqlx::query_as::<_, Category>(
        "SELECT id, project_id, parent_id, name, sort_order FROM categories WHERE id = $1",
    )
    .bind(id)
    .fetch_optional(&pool)
    .await?
    .ok_or(AppError::NotFound)?;

    if let Some(new_parent) = input.parent_id {
        let all: Vec<(Uuid, Option<Uuid>)> =
            sqlx::query_as("SELECT id, parent_id FROM categories WHERE project_id = $1")
                .bind(current.project_id)
                .fetch_all(&pool)
                .await?;
        let parents: HashMap<Uuid, Option<Uuid>> = all.into_iter().collect();
        if !parents.contains_key(&new_parent) {
            return Err(AppError::BadRequest(
                "category is not in this project".into(),
            ));
        }
        let mut cursor = Some(new_parent);
        while let Some(c) = cursor {
            if c == id {
                return Err(AppError::BadRequest(
                    "a category cannot be moved inside itself".into(),
                ));
            }
            cursor = parents.get(&c).copied().flatten();
        }
    }

    let c = retry_occ!(
        sqlx::query_as::<_, Category>(
            "UPDATE categories SET name = $2, parent_id = $3, sort_order = $4 WHERE id = $1 \
             RETURNING id, project_id, parent_id, name, sort_order",
        )
        .bind(id)
        .bind(&name)
        .bind(input.parent_id)
        .bind(input.sort_order)
        .fetch_optional(&pool)
        .await
    )?;
    c.map(Json).ok_or(AppError::NotFound)
}

async fn delete_category(State(s): St, _u: User, Path(id): Path<Uuid>) -> AppResult<StatusCode> {
    let pool = s.db.pool().await?;
    let used: (bool,) = sqlx::query_as(
        "SELECT EXISTS(SELECT 1 FROM categories WHERE parent_id = $1) \
             OR EXISTS(SELECT 1 FROM items WHERE category_id = $1)",
    )
    .bind(id)
    .fetch_one(&pool)
    .await?;
    if used.0 {
        return Err(AppError::Conflict(
            "move or delete what's inside this category first".into(),
        ));
    }
    let done = sqlx::query("DELETE FROM categories WHERE id = $1")
        .bind(id)
        .execute(&pool)
        .await?;
    if done.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}

// ---------- items ----------

async fn create_item(
    State(s): St,
    user: User,
    Path(project_id): Path<Uuid>,
    Json(input): Json<ItemInput>,
) -> AppResult<(StatusCode, Json<Item>)> {
    let v = input.validate()?;
    let pool = s.db.pool().await?;
    project_exists(&pool, project_id).await?;
    check_category(&pool, project_id, v.category_id).await?;
    let row = sqlx::query_as::<_, ItemRow>(concat!(
        "INSERT INTO items (id, project_id, category_id, kind, title, description, owner, status, \
             due_date, due_is_week, jira_keys, version, created_by, updated_by) \
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 1, $12, $12) RETURNING ",
        item_cols!()
    ))
    .bind(Uuid::new_v4())
    .bind(project_id)
    .bind(v.category_id)
    .bind(&v.kind)
    .bind(&v.title)
    .bind(&v.description)
    .bind(&v.owner)
    .bind(&v.status)
    .bind(v.due_date)
    .bind(v.due_is_week)
    .bind(&v.jira_keys)
    .bind(&user.name)
    .fetch_one(&pool)
    .await?;
    Ok((StatusCode::CREATED, Json(row.into())))
}

/// Full replace with an optimistic lock: the update only lands if nobody else saved since the
/// user opened the form. Otherwise 409, and the UI asks them to reload.
async fn update_item(
    State(s): St,
    user: User,
    Path(id): Path<Uuid>,
    Json(input): Json<ItemInput>,
) -> AppResult<Json<Item>> {
    let expected = input
        .version
        .ok_or_else(|| AppError::BadRequest("version is required".into()))?;
    let v = input.validate()?;
    let pool = s.db.pool().await?;

    let project_id: (Uuid,) = sqlx::query_as("SELECT project_id FROM items WHERE id = $1")
        .bind(id)
        .fetch_optional(&pool)
        .await?
        .ok_or(AppError::NotFound)?;
    check_category(&pool, project_id.0, v.category_id).await?;

    let row = retry_occ!(
        sqlx::query_as::<_, ItemRow>(concat!(
            "UPDATE items SET category_id = $3, kind = $4, title = $5, description = $6, owner = $7, \
                 status = $8, due_date = $9, due_is_week = $10, jira_keys = $11, \
                 version = version + 1, updated_at = now(), updated_by = $12 \
             WHERE id = $1 AND version = $2 RETURNING ",
            item_cols!()
        ))
        .bind(id)
        .bind(expected)
        .bind(v.category_id)
        .bind(&v.kind)
        .bind(&v.title)
        .bind(&v.description)
        .bind(&v.owner)
        .bind(&v.status)
        .bind(v.due_date)
        .bind(v.due_is_week)
        .bind(&v.jira_keys)
        .bind(&user.name)
        .fetch_optional(&pool)
        .await
    )?;
    row.map(|r| Json(r.into())).ok_or_else(|| {
        AppError::Conflict("someone else changed this item, reload and try again".into())
    })
}

async fn delete_item(State(s): St, _u: User, Path(id): Path<Uuid>) -> AppResult<StatusCode> {
    let pool = s.db.pool().await?;
    let done = sqlx::query("DELETE FROM items WHERE id = $1")
        .bind(id)
        .execute(&pool)
        .await?;
    if done.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}
