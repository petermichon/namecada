//! Stream events shared by the NDJSON dev server and the Tauri bridge.
//!
//! Both transports send the same three events in order: `manifest`, one
//! `result` per source, then `done`. Keeping the shapes here stops the two
//! clients from drifting apart.

use std::collections::HashSet;

use serde::Serialize;

use crate::engine::ProviderResult;
use crate::manifest::{Manifest, Source};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ManifestEvent<'a> {
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub label: &'a str,
    pub sources: Vec<SourceEvent<'a>>,
    /// defaults is the curated set a reset returns to, so the client can apply
    /// it without waiting for a scan.
    pub defaults: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceEvent<'a> {
    pub id: &'a str,
    pub platform_name: &'a str,
    pub url: String,
    pub paid: bool,
    pub checked: bool,
    /// selected marks a source the current preset covers; the others are
    /// checked-capable but outside this scan.
    pub selected: bool,
    /// note is the reason a deferred source is not checked, if one is recorded.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note: Option<&'a str>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ResultEvent<'a> {
    #[serde(rename = "type")]
    pub kind: &'static str,
    #[serde(flatten)]
    pub result: &'a ProviderResult,
}

/// PendingEvent closes a response while the scan is still running: the caller
/// re-requests the same scan from `cursor`. The scan itself is a job and keeps
/// going whether or not anyone is listening.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingEvent {
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub scan: String,
    pub cursor: usize,
}

impl PendingEvent {
    pub fn new(scan: impl Into<String>, cursor: usize) -> Self {
        Self {
            kind: "pending",
            scan: scan.into(),
            cursor,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct DoneEvent {
    #[serde(rename = "type")]
    pub kind: &'static str,
}

impl<'a> ManifestEvent<'a> {
    pub fn new(label: &'a str, sources: Vec<SourceEvent<'a>>, defaults: Vec<String>) -> Self {
        Self {
            kind: "manifest",
            label,
            sources,
            defaults,
        }
    }
}

impl<'a> SourceEvent<'a> {
    fn new(source: &'a Source, checked: bool, selected: bool, label: &str) -> Self {
        Self {
            id: &source.id,
            platform_name: &source.platform_name,
            url: source.url_template.replace("%s", label),
            paid: source.paid,
            checked,
            selected,
            note: source.note.as_deref(),
        }
    }
}

impl<'a> ResultEvent<'a> {
    pub fn new(result: &'a ProviderResult) -> Self {
        Self {
            kind: "result",
            result,
        }
    }
}

impl Default for DoneEvent {
    fn default() -> Self {
        Self { kind: "done" }
    }
}

/// source_events lists the whole registry, marking the ids that have a
/// provider and the ones the current preset selects. `checked` is derived and
/// `selected` comes from the preset, so neither is stored on the row.
pub fn source_events<'a>(
    manifest: &'a Manifest,
    checked: &HashSet<String>,
    selected: &HashSet<String>,
    label: &'a str,
) -> Vec<SourceEvent<'a>> {
    manifest
        .sources
        .iter()
        .map(|source| {
            SourceEvent::new(
                source,
                checked.contains(&source.id),
                selected.contains(&source.id),
                label,
            )
        })
        .collect()
}
