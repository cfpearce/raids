use chrono::{DateTime, Datelike, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::error::AppError;

pub const KINDS: [&str; 4] = ["risk", "action", "issue", "dependency"];
/// Ordered worst first. The UI uses the same order to roll up a category's worst status.
pub const STATUSES: [&str; 4] = ["red", "amber", "green", "closed"];

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Project {
    pub id: Uuid,
    pub name: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Category {
    pub id: Uuid,
    pub project_id: Uuid,
    pub parent_id: Option<Uuid>,
    pub name: String,
    pub sort_order: i32,
}

#[derive(Debug, sqlx::FromRow)]
pub struct ItemRow {
    pub id: Uuid,
    pub project_id: Uuid,
    pub category_id: Option<Uuid>,
    pub kind: String,
    pub title: String,
    pub description: String,
    pub owner: String,
    pub status: String,
    pub due_date: Option<NaiveDate>,
    pub due_is_week: bool,
    pub jira_keys: String,
    pub version: i32,
    pub created_at: DateTime<Utc>,
    pub created_by: String,
    pub updated_at: DateTime<Utc>,
    pub updated_by: String,
}

#[derive(Debug, Serialize)]
pub struct Item {
    pub id: Uuid,
    pub project_id: Uuid,
    pub category_id: Option<Uuid>,
    pub kind: String,
    pub title: String,
    pub description: String,
    pub owner: String,
    pub status: String,
    pub due_date: Option<NaiveDate>,
    pub due_is_week: bool,
    pub jira_keys: Vec<String>,
    pub version: i32,
    pub created_at: DateTime<Utc>,
    pub created_by: String,
    pub updated_at: DateTime<Utc>,
    pub updated_by: String,
}

impl From<ItemRow> for Item {
    fn from(r: ItemRow) -> Self {
        Item {
            jira_keys: r
                .jira_keys
                .split(',')
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(String::from)
                .collect(),
            id: r.id,
            project_id: r.project_id,
            category_id: r.category_id,
            kind: r.kind,
            title: r.title,
            description: r.description,
            owner: r.owner,
            status: r.status,
            due_date: r.due_date,
            due_is_week: r.due_is_week,
            version: r.version,
            created_at: r.created_at,
            created_by: r.created_by,
            updated_at: r.updated_at,
            updated_by: r.updated_by,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct Tree {
    pub project: Project,
    pub categories: Vec<Category>,
    pub items: Vec<Item>,
}

#[derive(Debug, Deserialize)]
pub struct NameInput {
    pub name: String,
}

#[derive(Debug, Deserialize)]
pub struct CategoryInput {
    pub name: String,
    pub parent_id: Option<Uuid>,
    #[serde(default)]
    pub sort_order: i32,
}

#[derive(Debug, Deserialize)]
pub struct ItemInput {
    pub category_id: Option<Uuid>,
    pub kind: String,
    pub title: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub owner: String,
    pub status: String,
    pub due_date: Option<NaiveDate>,
    #[serde(default)]
    pub due_is_week: bool,
    #[serde(default)]
    pub jira_keys: Vec<String>,
    /// Required on update: the version the user started editing from.
    pub version: Option<i32>,
}

pub struct ValidItem {
    pub category_id: Option<Uuid>,
    pub kind: String,
    pub title: String,
    pub description: String,
    pub owner: String,
    pub status: String,
    pub due_date: Option<NaiveDate>,
    pub due_is_week: bool,
    pub jira_keys: String,
}

pub fn clean_name(name: &str) -> Result<String, AppError> {
    let n = name.trim();
    if n.is_empty() || n.len() > 200 {
        return Err(AppError::BadRequest("name must be 1-200 characters".into()));
    }
    Ok(n.to_string())
}

fn is_jira_key(k: &str) -> bool {
    let Some((proj, num)) = k.split_once('-') else {
        return false;
    };
    let mut chars = proj.chars();
    chars.next().is_some_and(|c| c.is_ascii_uppercase())
        && chars.all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '_')
        && !num.is_empty()
        && num.chars().all(|c| c.is_ascii_digit())
}

impl ItemInput {
    pub fn validate(self) -> Result<ValidItem, AppError> {
        let kind = self.kind.trim().to_lowercase();
        if !KINDS.contains(&kind.as_str()) {
            return Err(AppError::BadRequest(format!(
                "kind must be one of {KINDS:?}"
            )));
        }
        let status = self.status.trim().to_lowercase();
        if !STATUSES.contains(&status.as_str()) {
            return Err(AppError::BadRequest(format!(
                "status must be one of {STATUSES:?}"
            )));
        }
        let title = self.title.trim().to_string();
        if title.is_empty() || title.len() > 300 {
            return Err(AppError::BadRequest(
                "title must be 1-300 characters".into(),
            ));
        }
        if self.description.len() > 20_000 {
            return Err(AppError::BadRequest("description is too long".into()));
        }

        let mut keys: Vec<String> = Vec::new();
        for k in self
            .jira_keys
            .iter()
            .map(|k| k.trim().to_uppercase())
            .filter(|k| !k.is_empty())
        {
            if !is_jira_key(&k) {
                return Err(AppError::BadRequest(format!(
                    "'{k}' is not a Jira key like ABC-123"
                )));
            }
            if !keys.contains(&k) {
                keys.push(k);
            }
        }

        // A due week is stored as the Monday of that week.
        let due_date = match (self.due_date, self.due_is_week) {
            (Some(d), true) => {
                Some(d - chrono::Days::new(d.weekday().num_days_from_monday() as u64))
            }
            (d, _) => d,
        };

        Ok(ValidItem {
            category_id: self.category_id,
            kind,
            status,
            title,
            description: self.description,
            owner: self.owner.trim().to_string(),
            due_is_week: self.due_is_week && due_date.is_some(),
            due_date,
            jira_keys: keys.join(","),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn jira_keys() {
        assert!(is_jira_key("ABC-123"));
        assert!(is_jira_key("A2-1"));
        assert!(!is_jira_key("abc-1"));
        assert!(!is_jira_key("ABC-"));
        assert!(!is_jira_key("ABC123"));
        assert!(!is_jira_key("1AB-2"));
    }

    #[test]
    fn week_snaps_to_monday() {
        let input = ItemInput {
            category_id: None,
            kind: "Risk".into(),
            title: "t".into(),
            description: String::new(),
            owner: String::new(),
            status: "Amber".into(),
            due_date: NaiveDate::from_ymd_opt(2026, 12, 3), // Thursday
            due_is_week: true,
            jira_keys: vec!["abc-1".into(), "ABC-1".into(), " ".into()],
            version: None,
        };
        let v = input.validate().unwrap();
        assert_eq!(v.due_date, NaiveDate::from_ymd_opt(2026, 11, 30));
        assert_eq!(v.kind, "risk");
        assert_eq!(v.jira_keys, "ABC-1");
    }
}
